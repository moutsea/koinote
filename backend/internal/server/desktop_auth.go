package server

import (
	"context"
	"crypto/hmac"
	cryptorand "crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"koinote/backend/internal/httpx"
	"koinote/backend/internal/model"
)

const (
	desktopClientID             = "koinote-desktop"
	desktopLocalClientID        = "koinote-desktop-local"
	desktopRedirectURI          = "koinote://auth"
	desktopLocalRedirectURI     = "koinote-local://auth"
	desktopAuthorizationCodeTTL = 5 * time.Minute
	desktopAccessTokenTTL       = 15 * time.Minute
	desktopAccessRotationGrace  = time.Minute
	desktopRefreshTokenTTL      = 30 * 24 * time.Hour
	desktopAuthorizationPrefix  = "knt_app_code_"
	desktopAccessTokenPrefix    = "knt_app_at_"
	desktopRefreshTokenPrefix   = "knt_app_rt_"
)

func desktopClientAllowed(clientID string) bool {
	return clientID == desktopClientID || clientID == desktopLocalClientID
}

func desktopRedirectURIForClient(clientID string) string {
	if clientID == desktopLocalClientID {
		return desktopLocalRedirectURI
	}
	return desktopRedirectURI
}

var pkceValuePattern = regexp.MustCompile(`^[A-Za-z0-9_-]{43,128}$`)

type desktopTokenResponse struct {
	AccessToken      string     `json:"accessToken"`
	RefreshToken     string     `json:"refreshToken"`
	TokenType        string     `json:"tokenType"`
	ExpiresInSeconds int        `json:"expiresInSeconds"`
	User             model.User `json:"user"`
}

func (a *App) desktopAuthorize(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		ClientID      string `json:"clientId"`
		CodeChallenge string `json:"codeChallenge"`
		State         string `json:"state"`
	}
	if !decodeAuthBody(w, r, &body) {
		return
	}
	body.ClientID = strings.TrimSpace(body.ClientID)
	body.CodeChallenge = strings.TrimSpace(body.CodeChallenge)
	body.State = strings.TrimSpace(body.State)
	if !desktopClientAllowed(body.ClientID) || !pkceValuePattern.MatchString(body.CodeChallenge) ||
		body.State == "" || len(body.State) > 512 {
		httpx.ErrorCode(w, http.StatusBadRequest, "desktop_authorization_invalid", "Invalid desktop authorization request")
		return
	}
	if !a.rateLimit().allow("desktop-authorize:"+strconv.Itoa(user.ID), 12, time.Minute) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "rate_limited", "Too many authorization attempts")
		return
	}
	code, err := randomPrefixedToken(desktopAuthorizationPrefix, 32)
	if err != nil {
		log.Printf("desktop authorization code: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error")
		return
	}
	codeHash := sha256.Sum256([]byte(code))
	if _, err := a.db.Exec(r.Context(), `
		WITH expired AS (
			DELETE FROM desktop_authorization_codes WHERE expires_at <= now()
		)
		INSERT INTO desktop_authorization_codes (code_hash, user_id, code_challenge, expires_at)
		VALUES ($1, $2, $3, now() + $4::interval)
	`, codeHash[:], user.ID, body.CodeChallenge, durationInterval(desktopAuthorizationCodeTTL)); err != nil {
		log.Printf("desktop authorization insert: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error")
		return
	}
	callback, _ := url.Parse(desktopRedirectURIForClient(body.ClientID))
	query := callback.Query()
	query.Set("code", code)
	query.Set("state", body.State)
	callback.RawQuery = query.Encode()
	httpx.JSON(w, http.StatusOK, map[string]string{"redirectUri": callback.String()})
}

func (a *App) desktopToken(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Pragma", "no-cache")
	if !a.rateLimit().allow("desktop-token:"+requestIP(r), 30, time.Minute) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "rate_limited", "Too many token requests")
		return
	}
	var body struct {
		GrantType        string `json:"grantType"`
		ClientID         string `json:"clientId"`
		Code             string `json:"code"`
		CodeVerifier     string `json:"codeVerifier"`
		RefreshToken     string `json:"refreshToken"`
		RefreshRequestID string `json:"refreshRequestId"`
	}
	if !decodeAuthBody(w, r, &body) {
		return
	}
	if !desktopClientAllowed(strings.TrimSpace(body.ClientID)) {
		desktopTokenError(w)
		return
	}

	var response desktopTokenResponse
	var err error
	switch strings.TrimSpace(body.GrantType) {
	case "authorization_code":
		response, err = a.exchangeDesktopAuthorizationCode(r.Context(), strings.TrimSpace(body.Code), strings.TrimSpace(body.CodeVerifier))
	case "refresh_token":
		response, err = a.rotateDesktopRefreshToken(r.Context(), strings.TrimSpace(body.RefreshToken), strings.TrimSpace(body.RefreshRequestID))
	default:
		desktopTokenError(w)
		return
	}
	if errors.Is(err, errDesktopTokenInvalid) {
		desktopTokenError(w)
		return
	}
	if err != nil {
		log.Printf("desktop token exchange: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error")
		return
	}
	httpx.JSON(w, http.StatusOK, response)
}

func (a *App) desktopRevoke(w http.ResponseWriter, r *http.Request) {
	token := bearerToken(r)
	if !strings.HasPrefix(token, desktopAccessTokenPrefix) {
		httpx.ErrorCode(w, http.StatusUnauthorized, "unauthorized", "Not logged in")
		return
	}
	err := a.revokeDesktopSession(r.Context(), token)
	if errors.Is(err, errDesktopTokenInvalid) {
		httpx.ErrorCode(w, http.StatusUnauthorized, "unauthorized", "Not logged in")
		return
	}
	if err != nil {
		log.Printf("desktop revoke: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}

var errDesktopTokenInvalid = errors.New("desktop token invalid")

func (a *App) exchangeDesktopAuthorizationCode(ctx context.Context, code, verifier string) (desktopTokenResponse, error) {
	if !strings.HasPrefix(code, desktopAuthorizationPrefix) || !pkceValuePattern.MatchString(verifier) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	verifierHash := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(verifierHash[:])
	codeHash := sha256.Sum256([]byte(code))

	tx, err := a.db.Begin(ctx)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	defer tx.Rollback(ctx)
	var userID int
	var storedChallenge string
	err = tx.QueryRow(ctx, `
		DELETE FROM desktop_authorization_codes
		WHERE code_hash = $1 AND expires_at > now()
		RETURNING user_id, code_challenge
	`, codeHash[:]).Scan(&userID, &storedChallenge)
	if errors.Is(err, pgx.ErrNoRows) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	if err != nil {
		return desktopTokenResponse{}, err
	}
	if !constantTimeStringEqual(storedChallenge, challenge) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	response, err := a.issueDesktopTokenPair(ctx, tx, userID, "")
	if err != nil {
		return desktopTokenResponse{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return desktopTokenResponse{}, err
	}
	return response, nil
}

// Recovery is opt-in for new clients. A retry must present both the old refresh
// token and the same independently random secret saved before the first request.
func (a *App) rotateDesktopRefreshToken(ctx context.Context, refreshToken, requestID string) (desktopTokenResponse, error) {
	if !strings.HasPrefix(refreshToken, desktopRefreshTokenPrefix) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	if requestID != "" {
		decoded, err := base64.RawURLEncoding.DecodeString(requestID)
		if err != nil || len(decoded) != 32 || base64.RawURLEncoding.EncodeToString(decoded) != requestID {
			return desktopTokenResponse{}, errDesktopTokenInvalid
		}
	}
	hash := sha256.Sum256([]byte(refreshToken))
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	defer tx.Rollback(ctx)
	var familyID string
	err = tx.QueryRow(ctx, `SELECT family_id FROM desktop_refresh_tokens WHERE token_hash = $1`, hash[:]).Scan(&familyID)
	if errors.Is(err, pgx.ErrNoRows) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	if err != nil {
		return desktopTokenResponse{}, err
	}
	// Serialize parent recovery, successor rotation, and explicit logout together.
	if err = lockDesktopTokenFamily(ctx, tx, familyID); err != nil {
		return desktopTokenResponse{}, err
	}
	var tokenID int64
	var userID int
	var revoked, expired, sessionInvalid bool
	var storedRequestHash, successorHash []byte
	err = tx.QueryRow(ctx, `
		SELECT token.id, token.user_id, token.revoked_at IS NOT NULL,
		       token.expires_at <= now(), token.session_version <> u.session_version,
		       token.refresh_request_hash, token.recovery_refresh_hash
		FROM desktop_refresh_tokens token JOIN users u ON u.id = token.user_id
		WHERE token.token_hash = $1 FOR UPDATE OF token FOR SHARE OF u
	`, hash[:]).Scan(&tokenID, &userID, &revoked, &expired, &sessionInvalid, &storedRequestHash, &successorHash)
	if errors.Is(err, pgx.ErrNoRows) {
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	if err != nil {
		return desktopTokenResponse{}, err
	}
	requestHash := sha256.Sum256([]byte(requestID))
	if revoked && !expired && !sessionInvalid && requestID != "" && hmac.Equal(storedRequestHash, requestHash[:]) {
		successor := desktopRecoveryRefreshToken(refreshToken, requestID)
		derivedHash := sha256.Sum256([]byte(successor))
		if !hmac.Equal(successorHash, derivedHash[:]) {
			return desktopTokenResponse{}, errDesktopTokenInvalid
		}
		var successorID int64
		err = tx.QueryRow(ctx, `SELECT id FROM desktop_refresh_tokens
			WHERE token_hash = $1 AND family_id = $2 AND user_id = $3
			AND revoked_at IS NULL AND expires_at > now()
			AND session_version = (SELECT session_version FROM users WHERE id = $3)
			FOR UPDATE`, successorHash, familyID, userID).Scan(&successorID)
		// Never resurrect a successor revoked by logout, password changes or rotation.
		if errors.Is(err, pgx.ErrNoRows) {
			return desktopTokenResponse{}, errDesktopTokenInvalid
		}
		if err != nil {
			return desktopTokenResponse{}, err
		}
		response, err := a.issueDesktopAccessToken(ctx, tx, userID, successorID, successor)
		if err != nil {
			return desktopTokenResponse{}, err
		}
		if err = tx.Commit(ctx); err != nil {
			return desktopTokenResponse{}, err
		}
		return response, nil
	}
	if revoked || expired || sessionInvalid {
		if err := revokeDesktopTokenFamily(ctx, tx, familyID); err != nil {
			return desktopTokenResponse{}, err
		}
		if err := tx.Commit(ctx); err != nil {
			return desktopTokenResponse{}, err
		}
		return desktopTokenResponse{}, errDesktopTokenInvalid
	}
	var nextRefresh string
	if requestID != "" {
		nextRefresh = desktopRecoveryRefreshToken(refreshToken, requestID)
		nextHash := sha256.Sum256([]byte(nextRefresh))
		_, err = tx.Exec(ctx, `UPDATE desktop_refresh_tokens SET refresh_request_hash = $2, recovery_refresh_hash = $3 WHERE id = $1`, tokenID, requestHash[:], nextHash[:])
		if err != nil {
			return desktopTokenResponse{}, err
		}
	}
	if _, err = tx.Exec(ctx, `UPDATE desktop_refresh_tokens SET revoked_at = now(), last_used_at = now() WHERE id = $1`, tokenID); err != nil {
		return desktopTokenResponse{}, err
	}
	// Allow requests already in flight to finish, but cap old access credentials
	// to one minute. LEAST must never extend a token that expires sooner, and
	// idempotent recovery above must never reset this grace period.
	if _, err = tx.Exec(ctx, `UPDATE desktop_access_tokens
		SET expires_at = LEAST(expires_at, now() + $2::interval)
		WHERE refresh_token_id = $1 AND revoked_at IS NULL`, tokenID, durationInterval(desktopAccessRotationGrace)); err != nil {
		return desktopTokenResponse{}, err
	}
	response, err := a.issueDesktopTokenPairWithRefresh(ctx, tx, userID, familyID, nextRefresh)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return desktopTokenResponse{}, err
	}
	return response, nil
}

func desktopRecoveryRefreshToken(parent, requestID string) string {
	mac := hmac.New(sha256.New, []byte(parent))
	mac.Write([]byte("koinote-desktop-refresh-recovery-v1\x00" + requestID))
	return desktopRefreshTokenPrefix + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func lockDesktopTokenFamily(ctx context.Context, tx desktopTokenTx, familyID string) error {
	_, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('desktop-token-family'), hashtext($1))`, familyID)
	return err
}

func (a *App) revokeDesktopSession(ctx context.Context, token string) error {
	hash := sha256.Sum256([]byte(token))
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var familyID string
	err = tx.QueryRow(ctx, `SELECT r.family_id FROM desktop_access_tokens a
		JOIN desktop_refresh_tokens r ON r.id = a.refresh_token_id
		WHERE a.token_hash = $1 AND a.revoked_at IS NULL AND a.expires_at > now()`, hash[:]).Scan(&familyID)
	if errors.Is(err, pgx.ErrNoRows) {
		return errDesktopTokenInvalid
	}
	if err != nil {
		return err
	}
	if err = lockDesktopTokenFamily(ctx, tx, familyID); err != nil {
		return err
	}
	if err = revokeDesktopTokenFamily(ctx, tx, familyID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

type desktopTokenTx interface {
	QueryRow(context.Context, string, ...any) pgx.Row
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
}

func revokeDesktopTokenFamily(ctx context.Context, tx desktopTokenTx, familyID string) error {
	if _, err := tx.Exec(ctx, `
		UPDATE desktop_refresh_tokens
		SET revoked_at = COALESCE(revoked_at, now())
		WHERE family_id = $1
	`, familyID); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		UPDATE desktop_access_tokens
		SET revoked_at = COALESCE(revoked_at, now())
		WHERE refresh_token_id IN (
			SELECT id FROM desktop_refresh_tokens WHERE family_id = $1
		)
	`, familyID)
	return err
}

func (a *App) issueDesktopTokenPair(ctx context.Context, tx desktopTokenTx, userID int, familyID string) (desktopTokenResponse, error) {
	return a.issueDesktopTokenPairWithRefresh(ctx, tx, userID, familyID, "")
}

func (a *App) issueDesktopTokenPairWithRefresh(ctx context.Context, tx desktopTokenTx, userID int, familyID, refreshToken string) (desktopTokenResponse, error) {
	if _, err := tx.Exec(ctx, `
		DELETE FROM desktop_refresh_tokens
		WHERE id IN (
			SELECT id FROM desktop_refresh_tokens
			WHERE expires_at <= now()
			ORDER BY expires_at
			LIMIT 500 FOR UPDATE SKIP LOCKED
		)
	`); err != nil {
		return desktopTokenResponse{}, err
	}
	if familyID == "" {
		var err error
		familyID, err = randomUUID()
		if err != nil {
			return desktopTokenResponse{}, err
		}
	}
	if refreshToken == "" {
		var err error
		refreshToken, err = randomPrefixedToken(desktopRefreshTokenPrefix, 32)
		if err != nil {
			return desktopTokenResponse{}, err
		}
	}
	tokenID, err := randomUUID()
	if err != nil {
		return desktopTokenResponse{}, err
	}
	refreshHash := sha256.Sum256([]byte(refreshToken))
	var refreshID int64
	err = tx.QueryRow(ctx, `
		INSERT INTO desktop_refresh_tokens (token_id, family_id, user_id, token_hash, session_version, expires_at)
		SELECT $2, $3, $1, $4, session_version, now() + $5::interval FROM users WHERE id = $1
		RETURNING id
	`, userID, tokenID, familyID, refreshHash[:], durationInterval(desktopRefreshTokenTTL)).Scan(&refreshID)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	return a.issueDesktopAccessToken(ctx, tx, userID, refreshID, refreshToken)
}

func (a *App) issueDesktopAccessToken(ctx context.Context, tx desktopTokenTx, userID int, refreshID int64, refreshToken string) (desktopTokenResponse, error) {
	accessToken, err := randomPrefixedToken(desktopAccessTokenPrefix, 32)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	accessHash := sha256.Sum256([]byte(accessToken))
	var authUserID string
	if err = tx.QueryRow(ctx, `SELECT auth_user_id FROM users WHERE id = $1`, userID).Scan(&authUserID); err != nil {
		return desktopTokenResponse{}, err
	}
	if err := tx.QueryRow(ctx, `
		INSERT INTO desktop_access_tokens (
			token_hash, refresh_token_id, user_id, session_version, expires_at
		)
		SELECT $1, $2, $3, session_version, now() + $4::interval FROM users WHERE id = $3
		RETURNING id
	`, accessHash[:], refreshID, userID, durationInterval(desktopAccessTokenTTL)).Scan(new(int64)); err != nil {
		return desktopTokenResponse{}, err
	}
	user, err := queryUserByAuthUserID(ctx, tx, authUserID)
	if err != nil {
		return desktopTokenResponse{}, err
	}
	return desktopTokenResponse{
		AccessToken: accessToken, RefreshToken: refreshToken, TokenType: "Bearer",
		ExpiresInSeconds: int(desktopAccessTokenTTL.Seconds()), User: user,
	}, nil
}

func (a *App) desktopUserFromBearer(ctx context.Context, token string) (model.User, bool, error) {
	if !strings.HasPrefix(token, desktopAccessTokenPrefix) {
		return model.User{}, false, nil
	}
	hash := sha256.Sum256([]byte(token))
	var authUserID string
	err := a.db.QueryRow(ctx, `
		UPDATE desktop_access_tokens token
		SET last_used_at = now()
		FROM users u
		WHERE token.token_hash = $1
		  AND token.user_id = u.id
		  AND token.revoked_at IS NULL
		  AND token.expires_at > now()
		  AND token.session_version = u.session_version
		RETURNING u.auth_user_id
	`, hash[:]).Scan(&authUserID)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.User{}, false, nil
	}
	if err != nil {
		return model.User{}, false, err
	}
	user, err := a.getUserByAuthUserID(ctx, authUserID)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.User{}, false, nil
	}
	if err != nil {
		return model.User{}, false, err
	}
	return user, true, nil
}

func bearerToken(r *http.Request) string {
	header := strings.TrimSpace(r.Header.Get("Authorization"))
	parts := strings.Fields(header)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return ""
	}
	return parts[1]
}

func desktopRequestAllowed(r *http.Request) bool {
	path := r.URL.Path
	method := r.Method
	switch path {
	case "/api/auth/session":
		return method == http.MethodGet
	case "/api/account":
		return method == http.MethodDelete
	case "/api/media/settings":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/media/custom-platforms":
		return method == http.MethodPost
	case "/api/billing/status", "/api/invitations", "/api/storage/usage":
		return method == http.MethodGet
	case "/api/config-snapshots":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/billing/checkout", "/api/billing/checkout/confirm":
		return method == http.MethodPost
	case "/api/storage/retain-import-images", "/api/storage/release-images":
		return method == http.MethodPost
	case "/api/feedback":
		return method == http.MethodPost
	case "/api/admin/stats", "/api/admin/server-status", "/api/admin/feedback", "/api/admin/llm/settings":
		return method == http.MethodGet
	case "/api/admin/llm/settings/text", "/api/admin/llm/settings/image":
		return method == http.MethodPut
	case "/api/admin/announcements":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/admin/agent-repositories":
		return method == http.MethodGet
	case "/api/admin/agent-repositories/import/github":
		return method == http.MethodPost
	case "/api/announcements/unread":
		return method == http.MethodGet
	case "/api/mcp/tokens":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/mcp/activity":
		return method == http.MethodGet
	case "/api/agent/channels":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/agent/settings":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/agent/session-settings":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/koi/settings":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/koi/skills":
		return method == http.MethodGet
	case "/api/koi/skill-imports", "/api/koi/skill-migration/skip":
		return method == http.MethodPost
	case "/api/agent/sessions":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/agent/workspace/settings":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/agent/workspace/storage":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/agent/repositories":
		return method == http.MethodGet
	case "/api/agent/github-credential":
		return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
	case "/api/agent/workspaces/import/github":
		return method == http.MethodPost
	case "/api/agent/workspaces":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/agent/workspace":
		return method == http.MethodGet || method == http.MethodPut || method == http.MethodPatch
	case "/api/agent/workspace/prompt":
		return method == http.MethodGet
	case "/api/agent/credits":
		return method == http.MethodGet
	case "/api/agent/credits/checkout", "/api/agent/credits/checkout/confirm":
		return method == http.MethodPost
	case "/api/analytics/events", "/api/analytics/feature-gates":
		return method == http.MethodPost
	case "/api/settings/document-history":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/wechat/account":
		return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
	case "/api/zhihu/account":
		return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
	case "/api/x/account":
		return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
	case "/api/x/oauth2/start":
		return method == http.MethodGet
	case "/api/feishu/oauth/start":
		return method == http.MethodGet
	case "/api/feishu/account":
		return method == http.MethodGet || method == http.MethodDelete
	case "/api/x/oauth2/account":
		return method == http.MethodDelete
	case "/api/wechat/accounts":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/wechat/cover/generate":
		return method == http.MethodPost
	case "/api/editor/tabs":
		return method == http.MethodGet || method == http.MethodPut
	case "/api/document-organizations":
		return method == http.MethodPost
	case "/api/document-organizations/latest":
		return method == http.MethodGet
	case "/api/document-organizations/estimate":
		return method == http.MethodPost
	case "/api/folders":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/documents":
		return method == http.MethodGet || method == http.MethodPost
	case "/api/documents/search", "/api/documents/trash":
		return method == http.MethodGet
	case "/api/tree/move", "/api/tree/delete":
		return method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/koi/skills/"); found {
		parts := strings.Split(rest, "/")
		if !validUUID(parts[0]) {
			return false
		}
		if len(parts) == 1 {
			return method == http.MethodGet || method == http.MethodPatch || method == http.MethodDelete
		}
		if len(parts) == 2 && parts[1] == "check-update" {
			return method == http.MethodPost
		}
		if len(parts) == 3 && parts[1] == "files" {
			_, valid := koiParsePositiveID(parts[2])
			return valid && method == http.MethodGet
		}
		return false
	}
	if rest, found := strings.CutPrefix(path, "/api/koi/skill-imports/"); found {
		parts := strings.Split(rest, "/")
		if !validUUID(parts[0]) {
			return false
		}
		if len(parts) == 1 {
			return method == http.MethodGet || method == http.MethodDelete
		}
		return len(parts) == 2 && ((parts[1] == "files" && method == http.MethodPut) ||
			((parts[1] == "analyze" || parts[1] == "confirm") && method == http.MethodPost))
	}
	if rest, found := strings.CutPrefix(path, "/api/wechat/accounts/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodPut || method == http.MethodDelete
		}
		return len(parts) == 2 && parts[0] != "" && parts[1] == "default" && method == http.MethodPut
	}
	if rest, found := strings.CutPrefix(path, "/api/config-snapshots/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 2 && parts[0] != "" && parts[1] == "agent-sync" {
			return method == http.MethodPost || method == http.MethodDelete
		}
		return rest != "" && !strings.Contains(rest, "/") &&
			(method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete)
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/workspace/files/"); found {
		return rest != "" && !strings.Contains(rest, "/") && method == http.MethodGet
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/repositories/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodGet
		}
		if len(parts) != 2 || parts[0] == "" {
			return false
		}
		switch parts[1] {
		case "star":
			return method == http.MethodPut || method == http.MethodDelete
		case "fork", "clone":
			return method == http.MethodPost
		}
		return false
	}
	if rest, found := strings.CutPrefix(path, "/api/admin/agent-repositories/"); found {
		parts := strings.Split(rest, "/")
		return len(parts) == 2 && parts[0] != "" && parts[1] == "sharing" && (method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete)
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/workspaces/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 2 && parts[0] != "" && parts[1] == "sharing" {
			return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
		}
		if len(parts) >= 2 && parts[0] != "" && parts[1] == "commits" {
			if len(parts) == 2 {
				return method == http.MethodGet
			}
			if parts[2] == "" {
				return false
			}
			if len(parts) == 3 {
				return method == http.MethodGet
			}
			return len(parts) == 4 && ((parts[3] == "file" && method == http.MethodGet) || (parts[3] == "restore" && method == http.MethodPost))
		}
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodGet || method == http.MethodPut || method == http.MethodPatch || method == http.MethodDelete
		}
		return len(parts) == 2 && parts[0] != "" && parts[1] == "metadata" && method == http.MethodPut
	}
	if rest, found := strings.CutPrefix(path, "/api/folders/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodPut || method == http.MethodDelete
		}
		return len(parts) == 2 && parts[0] != "" &&
			((parts[1] == "parent" && method == http.MethodPut) ||
				(parts[1] == "empty" && method == http.MethodDelete))
	}
	if rest, found := strings.CutPrefix(path, "/api/mcp/tokens/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodPatch || method == http.MethodDelete
		}
		return len(parts) == 2 && parts[0] != "" && parts[1] == "reveal" && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/channels/"); found {
		return rest != "" && !strings.Contains(rest, "/") &&
			(method == http.MethodPut || method == http.MethodDelete)
	}
	if rest, found := strings.CutPrefix(path, "/api/media/custom-platforms/"); found {
		return rest != "" && !strings.Contains(rest, "/") && (method == http.MethodPut || method == http.MethodDelete)
	}
	if rest, found := strings.CutPrefix(path, "/api/document-organizations/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && validUUID(parts[0]) {
			return method == http.MethodGet
		}
		return len(parts) == 2 && validUUID(parts[0]) && (parts[1] == "apply" || parts[1] == "undo") && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/sessions/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && validUUID(parts[0]) {
			return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
		}
		return len(parts) == 2 && validUUID(parts[0]) && parts[1] == "tasks" && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/operations/"); found {
		parts := strings.Split(rest, "/")
		return len(parts) == 2 && validUUID(parts[0]) &&
			(parts[1] == "approve" || parts[1] == "reject" || parts[1] == "undo") && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/tasks/"); found {
		parts := strings.Split(rest, "/")
		return len(parts) == 3 && validUUID(parts[0]) && parts[1] == "operations" && (parts[2] == "approve" || parts[2] == "reject" || parts[2] == "undo") && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/artifacts/"); found {
		return validUUID(rest) && method == http.MethodGet
	}
	if path == "/api/writing-agent/config" {
		return method == http.MethodGet
	}
	if path == "/api/writing-agent/tasks" {
		return method == http.MethodGet || method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/writing-agent/tasks/"); found {
		parts := strings.Split(rest, "/")
		return (len(parts) == 1 && validUUID(parts[0]) && method == http.MethodGet) || (len(parts) == 2 && validUUID(parts[0]) && (parts[1] == "cancel" || parts[1] == "apply") && method == http.MethodPost)
	}
	if rest, found := strings.CutPrefix(path, "/api/agent/reviews/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodGet
		}
		if len(parts) == 2 && parts[0] != "" &&
			(parts[1] == "apply-all" || parts[1] == "dismiss") {
			return method == http.MethodPost
		}
		return len(parts) == 4 && parts[0] != "" && parts[1] == "suggestions" &&
			parts[2] != "" && (parts[3] == "apply" || parts[3] == "dismiss") &&
			method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/admin/announcements/"); found {
		return rest != "" && !strings.Contains(rest, "/") && method == http.MethodDelete
	}
	if rest, found := strings.CutPrefix(path, "/api/announcements/"); found {
		parts := strings.Split(rest, "/")
		return len(parts) == 2 && parts[0] != "" && parts[1] == "read" && method == http.MethodPost
	}
	if rest, found := strings.CutPrefix(path, "/api/documents/"); found {
		parts := strings.Split(rest, "/")
		if len(parts) == 1 && parts[0] != "" {
			return method == http.MethodGet || method == http.MethodPut || method == http.MethodDelete
		}
		if len(parts) == 2 && parts[0] != "" {
			switch parts[1] {
			case "koi-session":
				return method == http.MethodPost
			case "agent-reviews":
				return method == http.MethodGet || method == http.MethodPost
			case "folder":
				return method == http.MethodPut
			case "order":
				return method == http.MethodPut
			case "permanent":
				return method == http.MethodDelete
			case "restore":
				return method == http.MethodPost
			case "share":
				return method == http.MethodPost || method == http.MethodDelete
			case "versions":
				return method == http.MethodGet
			case "wechat-geo-summary":
				return method == http.MethodGet || method == http.MethodPut
			case "wechat-draft":
				return method == http.MethodPost
			case "feishu-sync":
				return method == http.MethodPost
			}
		}
		if len(parts) == 3 && parts[0] != "" && parts[1] == "zhihu" &&
			parts[2] == "publish" {
			return method == http.MethodPost
		}
		if len(parts) == 3 && parts[0] != "" && parts[1] == "agent-reviews" &&
			parts[2] == "estimate" {
			return method == http.MethodPost
		}
		if len(parts) == 3 && parts[0] != "" && parts[1] == "x" &&
			parts[2] == "publish" {
			return method == http.MethodPost
		}
		if len(parts) == 4 && parts[0] != "" && parts[1] == "media" &&
			parts[2] != "" && parts[3] == "publish" {
			return method == http.MethodPost
		}
		if len(parts) == 3 && parts[0] != "" && parts[1] == "wechat-geo-summary" &&
			parts[2] == "generate" {
			return method == http.MethodPost
		}
		if len(parts) == 3 && parts[0] != "" && parts[1] == "versions" && parts[2] != "" {
			return method == http.MethodGet
		}
		return len(parts) == 4 && parts[0] != "" && parts[1] == "versions" &&
			parts[2] != "" && parts[3] == "restore" && method == http.MethodPost
	}
	return false
}

func desktopTokenError(w http.ResponseWriter) {
	httpx.ErrorCode(w, http.StatusUnauthorized, "desktop_token_invalid", "Desktop authorization is invalid or expired")
}

func randomPrefixedToken(prefix string, byteCount int) (string, error) {
	raw := make([]byte, byteCount)
	if _, err := cryptorand.Read(raw); err != nil {
		return "", err
	}
	return prefix + hex.EncodeToString(raw), nil
}

func durationInterval(value time.Duration) string {
	return strconv.FormatInt(int64(value.Seconds()), 10) + " seconds"
}

func constantTimeStringEqual(left, right string) bool {
	return hmac.Equal([]byte(left), []byte(right))
}
