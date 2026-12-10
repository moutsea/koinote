package server

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"

	"koinote/backend/internal/httpx"
)

const (
	shareAccessLink     = "link"     // 知道链接即可访问
	shareAccessPassword = "password" // 需要口令

	// shareAccessPublicLegacy 是删掉的第三档。它与 link 行为完全相同：
	// 后端从未有分支读它，而它声称的「允许被索引」也不存在 ——
	// setShareResponseHeaders 给所有分享页无条件加了 noindex。
	// 一个不改变任何行为的选项只会让用户误以为自己做了安全决策。
	// 保留常量仅用于把存量行归一成 link。
	shareAccessPublicLegacy = "public"

	sharePasswordMinRunes = 6
	sharePasswordMaxBytes = 256
	sharePasswordBodyMax  = 4 << 10 // 4 KiB，口令请求体不该更大

	// 两层限流：单 IP 挡广撒网，单链接挡集中爆破同一份文档
	sharePasswordIPAttempts   = 20
	sharePasswordLinkAttempts = 10
	sharePasswordWindow       = 15 * time.Minute
)

// setShareResponseHeaders 分享响应一律不进共享缓存。
// 口令档的正文尤其不能被 CDN 缓存后无口令直出。
func setShareResponseHeaders(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Vary", "Cookie")
	// 分享页一律不进搜索引擎，由用户自己传播
	w.Header().Set("X-Robots-Tag", "noindex, nofollow")
}

// normalizeShareAccess 把库里读出的档位归一成当前支持的取值。
// 存量的 public、空值、以及任何非预期取值都按最保守的 link 处理。
//
// 只用在读取路径。写入路径故意不用它：这里对未知值兜底成 link 是安全的
// （真正的访问控制在 share_password_hash），但写入时兜底会把拼错的档位
// 静默咽下去，那属于把错误藏起来。
func normalizeShareAccess(raw string) string {
	if strings.TrimSpace(raw) == shareAccessPassword {
		return shareAccessPassword
	}
	return shareAccessLink
}

// shouldRotateShareToken 判断这次改动是否在「放宽权限」。
//
// 收紧权限（link → 口令）可以复用 token：老链接只会变得更严，
// 拿着它的人从能读变成要输口令，安全性只增不减。
//
// 放宽权限（口令 → link）必须换 token。否则同一个 URL 会从「要口令」
// 变成「谁拿到都能预览」—— 之前被口令挡住的人瞬间获得访问权，
// 而用户以为自己只是改了个设置。换 token 让老链接立刻失效，
// 用户必须重新分享，这个动作本身就是知情确认。
func shouldRotateShareToken(existingToken string, hadPassword, willHavePassword bool) bool {
	if strings.TrimSpace(existingToken) == "" {
		return false // 还没分享过，谈不上轮换
	}
	return hadPassword && !willHavePassword
}

func sharePasswordProblem(password string) string {
	trimmed := strings.TrimSpace(password)
	if utf8.RuneCountInString(trimmed) < sharePasswordMinRunes {
		return fmt.Sprintf("Share password must be at least %d characters", sharePasswordMinRunes)
	}
	if len(trimmed) > sharePasswordMaxBytes {
		return fmt.Sprintf("Share password must be at most %d bytes", sharePasswordMaxBytes)
	}
	return ""
}

// ---------- 创建 / 更新分享 ----------

// shareCreate 开启或更新分享。
//
// 重复调用默认复用同一 token，这样已发出的链接不会因为改权限就失效。
// 唯一例外是放宽权限（口令 → 无口令），此时必须换新 token，
// 详见 shouldRotateShareToken。
func (a *App) shareCreate(w http.ResponseWriter, r *http.Request) {
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	docID := strings.TrimSpace(r.PathValue("docId"))
	if docID == "" {
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
		return
	}

	var body struct {
		Access    string `json:"access"`
		Password  string `json:"password"`
		AllowCopy *bool  `json:"allowCopy"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil && !errors.Is(err, io.EOF) {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid request")
		return
	}

	access := strings.ToLower(strings.TrimSpace(body.Access))
	if access == "" {
		access = shareAccessLink
	}
	// 老页面（未刷新的标签页）可能还在发 public。它与 link 行为相同，
	// 按 link 收下而不是报错 —— 拒绝会让用户看到一个无法理解的失败。
	if access == shareAccessPublicLegacy {
		access = shareAccessLink
	}
	if access != shareAccessLink && access != shareAccessPassword {
		httpx.ErrorCode(w, http.StatusBadRequest, "share_access_invalid", "Invalid share access level")
		return
	}

	passwordHash := sql.NullString{}
	if access == shareAccessPassword && strings.TrimSpace(body.Password) != "" {
		if problem := sharePasswordProblem(body.Password); problem != "" {
			httpx.ErrorCode(w, http.StatusBadRequest, "share_password_too_short", problem)
			return
		}
		hashed, err := bcrypt.GenerateFromPassword(
			[]byte(strings.TrimSpace(body.Password)), bcryptCost)
		if err != nil {
			log.Printf("share password hash: %v", err)
			httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
			return
		}
		passwordHash = sql.NullString{String: string(hashed), Valid: true}
	}

	// Hold the row across the authorization lookup and update so concurrent
	// access and copy changes always use the most recent committed share.
	tx, err := a.db.Begin(r.Context())
	if err != nil {
		log.Printf("share begin: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	defer tx.Rollback(r.Context())

	var existing sql.NullString
	var existingHash sql.NullString
	var viewCount int64
	var allowCopy bool
	err = tx.QueryRow(r.Context(), `
		SELECT share_token, share_password_hash, share_view_count, share_allow_copy
		FROM documents WHERE doc_id = $1 AND user_id = $2 AND trashed_at IS NULL
		FOR UPDATE
	`, docID, user.ID).Scan(&existing, &existingHash, &viewCount, &allowCopy)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
		return
	}
	if err != nil {
		log.Printf("share lookup: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}

	token := strings.TrimSpace(existing.String)
	hadPassword := existingHash.Valid && strings.TrimSpace(existingHash.String) != ""
	if access == shareAccessPassword && !passwordHash.Valid {
		if token == "" || !hadPassword {
			httpx.ErrorCode(w, http.StatusBadRequest, "share_password_too_short", sharePasswordProblem(body.Password))
			return
		}
		passwordHash = existingHash
	}
	if token == "" {
		allowCopy = false
	}
	if body.AllowCopy != nil {
		allowCopy = *body.AllowCopy
	}
	rotated := shouldRotateShareToken(token, hadPassword, passwordHash.Valid)

	if token == "" || rotated {
		generated, genErr := randomHex(16) // 32 位十六进制，不可枚举
		if genErr != nil {
			log.Printf("share token: %v", genErr)
			httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
			return
		}
		token = generated
	}

	var hashArg any
	if passwordHash.Valid {
		hashArg = passwordHash.String
	}

	updated, err := tx.Exec(r.Context(), `
		UPDATE documents
		SET share_token = $3, share_access = $4, share_password_hash = $5,
		    shared_at = COALESCE(shared_at, now()), share_allow_copy = $6
		WHERE doc_id = $1 AND user_id = $2 AND trashed_at IS NULL
	`, docID, user.ID, token, access, hashArg, allowCopy)
	if err != nil {
		log.Printf("share create: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}

	if updated.RowsAffected() == 0 {
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		log.Printf("share commit: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	a.recordProductMilestone(r.Context(), user.ID, milestoneFirstShare, productMilestoneDetails{Detail: access})

	httpx.JSON(w, http.StatusOK, map[string]any{
		"share": map[string]any{
			"token":            token,
			"access":           access,
			"requiresPassword": passwordHash.Valid,
			"viewCount":        viewCount,
			"allowCopy":        allowCopy,
			// 轮换必须回传：用户可能已经把老链接发给别人了，
			// 界面得告诉他老链接已失效，需要重新分享。
			"tokenRotated": rotated,
		},
	})
}

// ---------- 撤销分享 ----------

// shareRevoke 清空 token。再次开启会生成新 token，老链接永久失效。
func (a *App) shareRevoke(w http.ResponseWriter, r *http.Request) {
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	docID := strings.TrimSpace(r.PathValue("docId"))
	if docID == "" {
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
		return
	}

	tag, err := a.db.Exec(r.Context(), `
		UPDATE documents
		SET share_token = NULL, share_access = NULL,
		    share_password_hash = NULL, shared_at = NULL, share_allow_copy = false
		WHERE doc_id = $1 AND user_id = $2 AND trashed_at IS NULL
	`, docID, user.ID)
	if err != nil {
		log.Printf("share revoke: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
		return
	}

	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}

// ---------- 公开读取 ----------

type sharedDocument struct {
	ID           int
	Title        string
	Theme        string
	Content      string
	Access       string
	PasswordHash sql.NullString
	UpdatedAt    *time.Time
	OwnerName    sql.NullString
	ViewCount    int64
	AllowCopy    bool
}

func (a *App) sharedDocumentByToken(ctx context.Context, token string) (sharedDocument, error) {
	var doc sharedDocument
	var access sql.NullString
	err := a.db.QueryRow(ctx, `
		SELECT d.id, d.title, d.theme, d.content, d.share_access, d.share_password_hash,
		       d.updated_at, COALESCE(u.nickname, u.username), d.share_view_count, d.share_allow_copy
		FROM documents d
		JOIN users u ON u.id = d.user_id
		WHERE d.share_token = $1 AND d.trashed_at IS NULL
		LIMIT 1
	`, token).Scan(
		&doc.ID, &doc.Title, &doc.Theme, &doc.Content, &access, &doc.PasswordHash,
		&doc.UpdatedAt, &doc.OwnerName, &doc.ViewCount, &doc.AllowCopy,
	)
	doc.Access = normalizeShareAccess(access.String)
	return doc, err
}

// shareGet 对所有持有 token 的访问者开放；未登录时只返回前半篇。
func (a *App) shareGet(w http.ResponseWriter, r *http.Request) {
	r, finish, allowed := a.beginShareRead(w, r)
	if !allowed {
		return
	}
	defer finish()
	token := r.PathValue("token")

	doc, err := a.sharedDocumentByToken(r.Context(), token)
	if errors.Is(err, pgx.ErrNoRows) {
		// 已撤销与从未存在返回同一个响应，不泄露链接曾经有效
		httpx.ErrorCode(w, http.StatusNotFound, "share_not_found", "Share link not found")
		return
	}
	if err != nil {
		log.Printf("share get: %v", err)
		writeShareReadError(w, err)
		return
	}

	// 口令档：只回一个标志位，正文一个字都不给
	if doc.PasswordHash.Valid && strings.TrimSpace(doc.PasswordHash.String) != "" {
		httpx.JSON(w, http.StatusOK, map[string]any{"requiresPassword": true})
		return
	}
	if r.Method != http.MethodHead {
		doc.ViewCount = a.incrementShareView(r.Context(), doc.ID, doc.ViewCount)
	}

	writeSharedDocument(w, doc, !a.authenticatedShareViewer(r))
}

// shareCopyPermission rechecks current consent without returning document content
// or changing the viewer's access to protected shares.
func (a *App) shareCopyPermission(w http.ResponseWriter, r *http.Request) {
	r, finish, allowed := a.beginShareRead(w, r)
	if !allowed {
		return
	}
	defer finish()
	if !a.authenticatedShareViewer(r) {
		httpx.ErrorCode(w, http.StatusUnauthorized, "unauthorized", "Sign in to copy")
		return
	}
	var allowCopy bool
	err := a.db.QueryRow(r.Context(), `
		SELECT share_allow_copy FROM documents
		WHERE share_token = $1 AND trashed_at IS NULL
	`, r.PathValue("token")).Scan(&allowCopy)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		writeShareReadError(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"allowCopy": allowCopy})
}

// shareVerify 校验口令后返回正文。两层限流防爆破。
func (a *App) shareVerify(w http.ResponseWriter, r *http.Request) {
	r, finish, allowed := a.beginShareRead(w, r)
	if !allowed {
		return
	}
	defer finish()
	token := r.PathValue("token")

	limiter := a.rateLimit()
	if !limiter.allow("share-pw:ip:"+requestIP(r), sharePasswordIPAttempts, sharePasswordWindow) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many attempts, please try again later")
		return
	}
	// 链接维度的 key 用 token 的哈希，避免明文 token 进内存表
	linkKey := fmt.Sprintf("share-pw:link:%x", sha256.Sum256([]byte(token)))
	if !limiter.allow(linkKey, sharePasswordLinkAttempts, sharePasswordWindow) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many attempts, please try again later")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, sharePasswordBodyMax)
	var body struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			httpx.ErrorCode(w, http.StatusRequestEntityTooLarge, "bad_request", "Request body is too large")
			return
		}
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid request")
		return
	}

	doc, err := a.sharedDocumentByToken(r.Context(), token)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.ErrorCode(w, http.StatusNotFound, "share_not_found", "Share link not found")
		return
	}
	if err != nil {
		log.Printf("share verify: %v", err)
		writeShareReadError(w, err)
		return
	}

	if doc.PasswordHash.Valid && strings.TrimSpace(doc.PasswordHash.String) != "" {
		if bcrypt.CompareHashAndPassword(
			[]byte(doc.PasswordHash.String), []byte(body.Password)) != nil {
			httpx.ErrorCode(w, http.StatusUnauthorized, "share_password_invalid", "Incorrect password")
			return
		}
		// 验对了就清掉该链接的失败计数，免得正常用户被之前的尝试连坐
		limiter.reset(linkKey)
	}
	doc.ViewCount = a.incrementShareView(r.Context(), doc.ID, doc.ViewCount)

	writeSharedDocument(w, doc, !a.authenticatedShareViewer(r))
}

// 分享页允许匿名访问，因此不能用 requireUser 写 401。已失效的会话视为匿名，
// 版本校验与普通受保护接口保持一致，避免改密或登出后的旧 Cookie 读到全文。
func (a *App) authenticatedShareViewer(r *http.Request) bool {
	if a.hasInternalToken(r) {
		if id := strings.TrimSpace(r.Header.Get("X-Auth-User-Id")); id != "" {
			_, err := a.getUserByAuthUserID(r.Context(), id)
			return err == nil
		}
	}
	if token := bearerToken(r); token != "" {
		_, ok, err := a.desktopUserFromBearer(r.Context(), token)
		return err == nil && ok
	}
	payload, ok := a.sessionPayloadFromCookie(r)
	if !ok {
		return false
	}
	user, err := a.getUserByAuthUserID(r.Context(), payload.AuthUserID)
	if err != nil {
		return false
	}
	version := payload.SessionVersion
	if version == 0 {
		version = 1
	}
	return version == user.SessionVersion
}

func (a *App) incrementShareView(ctx context.Context, documentID int, fallback int64) int64 {
	// Counting is best effort. Never queue a public read behind an editor's row lock
	// or consume a pool connection for seconds just to update an analytics counter.
	ctx, cancel := context.WithTimeout(ctx, 100*time.Millisecond)
	defer cancel()
	var count int64
	if err := a.db.QueryRow(ctx, `
		UPDATE documents
		SET share_view_count = share_view_count + 1
		WHERE id = (
			SELECT id FROM documents
			WHERE id = $1 AND share_token IS NOT NULL AND trashed_at IS NULL
			FOR UPDATE SKIP LOCKED
		)
		RETURNING share_view_count
	`, documentID).Scan(&count); err != nil {
		if !errors.Is(err, pgx.ErrNoRows) && !errors.Is(err, context.DeadlineExceeded) && !errors.Is(err, context.Canceled) {
			log.Printf("share view count: %v", err)
		}
		return fallback
	}
	return count
}

// writeSharedDocument 只输出公开视图需要的字段。
// 内部 id、user_id、doc_id、share_token 一律不外泄。
func writeSharedDocument(w http.ResponseWriter, doc sharedDocument, preview bool) {
	content := doc.Content
	if preview {
		content = sharePreview(content)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"document": map[string]any{
			"title": doc.Title,
			// 分享页要和编辑区排版一致，主题得跟着出去
			"theme":     doc.Theme,
			"content":   content,
			"isPreview": preview,
			"allowCopy": doc.AllowCopy,
			"updatedAt": doc.UpdatedAt,
			"ownerName": strings.TrimSpace(doc.OwnerName.String),
			"viewCount": doc.ViewCount,
		},
	})
}

var markdownDecorationPattern = regexp.MustCompile(`(?m)(!?)\[([^\]]*)\]\([^)]*\)|^\s{0,3}#{1,6}\s*|[*_~` + "`" + `>|-]+`)

func shareDescription(content string) string {
	plain := markdownDecorationPattern.ReplaceAllStringFunc(content, func(value string) string {
		match := markdownDecorationPattern.FindStringSubmatch(value)
		if len(match) >= 3 && match[1] == "" {
			return match[2]
		}
		return " "
	})
	plain = strings.Join(strings.Fields(plain), " ")
	runes := []rune(plain)
	if len(runes) > 160 {
		return string(runes[:160]) + "…"
	}
	return plain
}

// shareMeta 只给 Worker 注入 OpenGraph 使用。口令分享不暴露标题、摘要或封面；
// 普通链接分享的摘要和封面也只来自匿名可读的前半篇。
func (a *App) shareMeta(w http.ResponseWriter, r *http.Request) {
	r, finish, allowed := a.beginShareRead(w, r)
	if !allowed {
		return
	}
	defer finish()
	token := r.PathValue("token")
	doc, err := a.sharedDocumentByToken(r.Context(), token)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.ErrorCode(w, http.StatusNotFound, "share_not_found", "Share link not found")
		return
	}
	if err != nil {
		log.Printf("share meta: %v", err)
		writeShareReadError(w, err)
		return
	}
	if doc.PasswordHash.Valid && strings.TrimSpace(doc.PasswordHash.String) != "" {
		httpx.JSON(w, http.StatusOK, map[string]any{"protected": true})
		return
	}
	preview := sharePreview(doc.Content)
	imageKey := ""
	if match := imageKeyPattern.FindString(preview); isSafeImageKey(match) {
		imageKey = match
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"title":       doc.Title,
		"description": shareDescription(preview),
		"imageKey":    imageKey,
		"protected":   false,
	})
}
