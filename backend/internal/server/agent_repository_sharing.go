package server

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"koinote/backend/internal/httpx"
)

const publicRepositoryPageSize = 12

type agentRepositoryPublication struct {
	Indexable           bool   `json:"indexable"`
	OriginalDescription string `json:"originalDescription,omitempty"`
	agentWorkspaceView
	agentRepositoryEngagement
	License     string `json:"license"`
	URL         string `json:"url"`
	ManifestURL string `json:"manifestUrl"`
	// Identifies a publication, including republications at the same revision.
	PublicationID string `json:"publicationId"`
	// Explains why this saved copy cannot follow GitHub, even on a manual recheck.
	SyncDisabledReason string `json:"syncDisabledReason,omitempty"`
}

type agentRepositorySource struct {
	WorkspaceID *int64 `json:"workspaceId"`
	Revision    int64  `json:"revision"`
	Name        string `json:"name"`
	License     string `json:"license"`
}

// Sharing changes require an interactive user session, never an Agent token.
// Revocation remains available even after membership or sync has been disabled.
func (a *App) agentRepositorySharing(w http.ResponseWriter, r *http.Request) {
	a.agentRepositorySharingForScope(w, r, false)
}

func (a *App) agentSystemRepositorySharing(w http.ResponseWriter, r *http.Request) {
	a.agentRepositorySharingForScope(w, r, true)
}

func (a *App) agentRepositorySharingForScope(w http.ResponseWriter, r *http.Request, system bool) {
	w.Header().Set("Cache-Control", "no-store")
	authorize := a.requireUser
	if system {
		authorize = a.requireAdmin
	}
	user, ok := authorize(w, r)
	if !ok {
		return
	}
	var ownerID *int
	if !system {
		ownerID = &user.ID
	}
	id, ok := agentWorkspaceIDFromRequest(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodGet {
		var currentRevision int64
		err := a.db.QueryRow(r.Context(), `SELECT revision FROM agent_workspaces WHERE id=$1 AND user_id IS NOT DISTINCT FROM $2::integer AND deleted_at IS NULL`, id, ownerID).Scan(&currentRevision)
		if errors.Is(err, pgx.ErrNoRows) {
			writeAgentWorkspaceError(w, errAgentWorkspaceNotFound)
			return
		}
		if err != nil {
			writeAgentWorkspaceError(w, err)
			return
		}
		publication, err := a.loadPublicAgentRepository(r.Context(), id, nil)
		if err != nil && !errors.Is(err, errAgentWorkspaceNotFound) {
			writeAgentWorkspaceError(w, err)
			return
		}
		var source agentRepositorySource
		err = a.db.QueryRow(r.Context(), `SELECT source_workspace_id, source_revision, source_name, source_license FROM agent_repository_forks WHERE workspace_id=$1`, id).Scan(&source.WorkspaceID, &source.Revision, &source.Name, &source.License)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			writeAgentWorkspaceError(w, err)
			return
		}
		var sourceValue *agentRepositorySource
		if err == nil {
			sourceValue = &source
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"publication": publication, "source": sourceValue, "currentRevision": currentRevision})
		return
	}
	if r.Method == http.MethodPut && !system {
		if user.MembershipTier != membershipTierLifetime {
			a.recordFeatureGateAsync(user, featureGateRoutes[r.Pattern])
			httpx.ErrorCode(w, http.StatusForbidden, "membership_required", "Lifetime membership is required")
			return
		}
		if !a.requireAgentWorkspaceEnabled(w, r, user.ID) {
			return
		}
	}
	if !a.rateLimit().allow("agent-workspace-write:"+strconv.Itoa(user.ID), agentWorkspaceWriteLimit, time.Minute) {
		tooManyAttempts(w)
		return
	}
	var input struct {
		ExpectedRevision *int64  `json:"expectedRevision"`
		License          string  `json:"license"`
		Category         *string `json:"category"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if json.NewDecoder(r.Body).Decode(&input) != nil || input.ExpectedRevision == nil || *input.ExpectedRevision < 0 {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "expectedRevision is required")
		return
	}
	if input.Category != nil && !agentRepositoryCategoryAllowed(*input.Category) {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid repository category")
		return
	}
	err := a.setAgentRepositoryPublicationForOwner(r.Context(), ownerID, user.ID, id, *input.ExpectedRevision, input.License, r.Method == http.MethodDelete, input.Category)
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}

func agentRepositoryLicenseAllowed(value string) bool {
	switch value {
	case "UNLICENSED", "MIT", "Apache-2.0", "ISC", "BSD-3-Clause", "GPL-3.0-only", "CC0-1.0", "CC-BY-4.0":
		return true
	}
	return false
}

// Content scanning cannot be overridden for publication, even for files that
// the owner previously chose to keep in their private repository.
func agentRepositorySensitivePath(value string) bool {
	base := strings.ToLower(path.Base(value))
	return base == ".env" || strings.HasPrefix(base, ".env.") || base == ".credentials.yaml" || base == "credentials.json" || base == "auth.json" || base == "id_rsa" || base == "id_ed25519" || strings.HasSuffix(base, ".p12") || strings.HasSuffix(base, ".pfx") || strings.HasSuffix(base, ".key")
}

func (a *App) setAgentRepositoryPublication(ctx context.Context, userID int, id, revision int64, license string, revoke bool) error {
	return a.setAgentRepositoryPublicationForOwner(ctx, &userID, userID, id, revision, license, revoke, nil)
}

func (a *App) setAgentRepositoryPublicationForOwner(ctx context.Context, ownerID *int, actorID int, id, revision int64, license string, revoke bool, category *string) error {
	var scans agentRepositoryContentScans
	var err error
	if !revoke {
		scans, err = a.checkAgentRepositoryPublicationForOwner(ctx, ownerID, id, revision)
		if err != nil {
			return err
		}
	}
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, agentRepositoryOwnerLock(ownerID)); err != nil {
		return err
	}
	var current int64
	var name, description string
	var githubSource *agentGitHubSource
	err = tx.QueryRow(ctx, `SELECT revision, name, description, github_source FROM agent_workspaces WHERE id=$1 AND user_id IS NOT DISTINCT FROM $2::integer AND deleted_at IS NULL FOR UPDATE`, id, ownerID).Scan(&current, &name, &description, &githubSource)
	if errors.Is(err, pgx.ErrNoRows) {
		return errAgentWorkspaceNotFound
	}
	if err != nil {
		return err
	}
	if current != revision {
		return errAgentWorkspaceConflict
	}
	if revoke {
		_, err = tx.Exec(ctx, `DELETE FROM agent_repository_publications WHERE workspace_id=$1`, id)
	} else {
		if !agentRepositoryLicenseAllowed(license) && (githubSource == nil || githubSource.License != license) {
			return errAgentGitHubLicense
		}
		if category != nil {
			if !agentRepositoryCategoryAllowed(*category) {
				return errors.New("invalid repository category")
			}
			if _, err = tx.Exec(ctx, `UPDATE agent_workspaces SET hub_category=$2 WHERE id=$1`, id, *category); err != nil {
				return err
			}
		}
		// Recording a baseline makes this safe for repositories created by older clients.
		if _, err = tx.Exec(ctx, `SELECT record_agent_workspace_commit($1, 'baseline')`, id); err != nil {
			return err
		}
		// Legacy rows may not have had blobs when scanned. Cache their verified
		// results now that baseline recording has created the content-addressed rows.
		if err = scans.save(ctx, tx, id); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO agent_repository_publications (workspace_id, revision, name, description, license, github_source)
 VALUES ($1,$2,$3,$4,$5,(SELECT github_source - 'private' FROM agent_workspaces WHERE id=$1)) ON CONFLICT(workspace_id) DO UPDATE SET revision=EXCLUDED.revision, name=EXCLUDED.name, description=EXCLUDED.description, license=EXCLUDED.license, github_source=EXCLUDED.github_source, published_at=now()`, id, revision, name, description, license)
		if err != nil {
			return err
		}
		err = replaceAgentRepositoryPublicationFiles(ctx, tx, id, nil, 0)
	}
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `SELECT prune_agent_workspace_history($1,100000000)`, id); err != nil {
		return err
	}
	action := "publish"
	if revoke {
		action = "unpublish"
	}
	if err = recordAgentRepositorySystemEvent(ctx, tx, ownerID, actorID, id, action, revision); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func replaceAgentRepositoryPublicationFiles(ctx context.Context, tx pgx.Tx, id int64, koiInstallable *bool, reviewRevision int64) error {
	if _, err := tx.Exec(ctx, `DELETE FROM agent_repository_publication_files WHERE workspace_id=$1`, id); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `INSERT INTO agent_repository_publication_files (workspace_id,file_id,path,mime_type,sha256,size_bytes)
 SELECT workspace_id,id,path,mime_type,sha256,size_bytes FROM agent_workspace_files WHERE workspace_id=$1`, id)
	if err != nil {
		return err
	}
	// File replacement and its compatibility result/invalidation commit together.
	_, err = tx.Exec(ctx, `UPDATE agent_repository_publications SET koi_installable=$2,
 koi_installability_curation_revision=$3,
 koi_installability_evidence=NULL,
 koi_installability_attempted_at=NULL,
 koi_installability_checked_at=CASE WHEN $2::boolean IS NULL THEN NULL ELSE now() END,
 koi_installability_xid=CASE WHEN $2::boolean IS NULL THEN NULL ELSE pg_current_xact_id() END WHERE workspace_id=$1`, id, koiInstallable, reviewRevision)
	return err
}

func (a *App) allowPublicRepositoryRead(w http.ResponseWriter, r *http.Request) bool {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if a.rateLimit().allow("public-agent-repository:"+a.publicRepositoryRequestIP(r), 600, time.Minute) {
		return true
	}
	w.Header().Set("Retry-After", "60")
	tooManyAttempts(w)
	return false
}

func (a *App) loadPublicAgentRepository(ctx context.Context, id int64, revision *int64) (*agentRepositoryPublication, error) {
	return a.loadPublicAgentRepositoryForViewer(ctx, id, revision, nil)
}

func (a *App) loadPublicAgentRepositoryForViewer(ctx context.Context, id int64, revision *int64, viewer *int) (*agentRepositoryPublication, error) {
	tx, err := a.db.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var result agentRepositoryPublication
	var published time.Time
	err = tx.QueryRow(ctx, `SELECT p.workspace_id,p.name,p.description,p.revision,p.published_at,p.license,p.github_source,w.is_system,w.hub_category FROM agent_repository_publications p JOIN agent_workspaces w ON w.id=p.workspace_id WHERE p.workspace_id=$1 AND w.deleted_at IS NULL AND ($2::bigint IS NULL OR p.revision=$2)`, id, revision).Scan(&result.WorkspaceID, &result.Name, &result.Description, &result.Revision, &published, &result.License, &result.GitHubSource, &result.SystemManaged, &result.Category)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errAgentWorkspaceNotFound
	}
	if err != nil {
		return nil, err
	}
	before, err := a.loadAgentRepositorySyncSnapshot(ctx, tx, id)
	if err != nil {
		return nil, err
	}
	result.SyncDisabledReason, err = agentRepositoryRefreshSkipReason(ctx, tx, before, false)
	if err != nil {
		return nil, err
	}
	result.agentRepositoryEngagement, err = loadAgentRepositoryEngagement(ctx, tx, id, viewer)
	if err != nil {
		return nil, err
	}
	result.UpdatedAt = published.UTC().Format(time.RFC3339)
	result.PublicationID = published.UTC().Format(time.RFC3339Nano)
	result.URL = strings.TrimRight(a.cfg.AppURL, "/") + "/repositories/" + strconv.FormatInt(id, 10)
	result.ManifestURL = strings.TrimRight(a.cfg.AppURL, "/") + "/api/agent/repositories/" + strconv.FormatInt(id, 10) + "?revision=" + strconv.FormatInt(result.Revision, 10) + "&publication=" + url.QueryEscape(result.PublicationID)
	result.Files = []agentWorkspaceFileView{}
	rows, err := tx.Query(ctx, `SELECT file_id,path,mime_type,size_bytes,sha256 FROM agent_repository_publication_files WHERE workspace_id=$1 ORDER BY path`, id)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var file agentWorkspaceFileView
		if err = rows.Scan(&file.FileID, &file.Path, &file.MimeType, &file.SizeBytes, &file.SHA256); err != nil {
			rows.Close()
			return nil, err
		}
		result.Files = append(result.Files, file)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}
	result.OriginalDescription, err = agentRepositoryIndexingDescription(ctx, tx, &result)
	if err != nil {
		return nil, err
	}
	result.Indexable = result.OriginalDescription != ""
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &result, nil
}

func publicRepositoryRevision(w http.ResponseWriter, r *http.Request, required bool) (*int64, bool) {
	raw := r.URL.Query().Get("revision")
	if raw == "" && !required {
		return nil, true
	}
	value, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || value < 0 {
		httpx.ErrorCode(w, 400, "bad_request", "revision is required")
		return nil, false
	}
	return &value, true
}

func (a *App) publicAgentRepositoryGet(w http.ResponseWriter, r *http.Request) {
	if !a.allowPublicRepositoryRead(w, r) {
		return
	}
	id, ok := agentWorkspaceIDFromRequest(w, r)
	if !ok {
		return
	}
	revision, ok := publicRepositoryRevision(w, r, false)
	if !ok {
		return
	}
	viewer, err := a.publicRepositoryViewerID(r)
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return
	}
	repository, err := a.loadPublicAgentRepositoryForViewer(r.Context(), id, revision, viewer)
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return
	}
	if expected := r.URL.Query().Get("publication"); expected != "" && expected != repository.PublicationID {
		writeAgentWorkspaceError(w, errAgentWorkspaceConflict)
		return
	}
	httpx.JSON(w, 200, map[string]any{"repository": a.publicRepositoryForClient(r, repository)})
}

func (a *App) publicAgentRepositoryFileGet(w http.ResponseWriter, r *http.Request) {
	if !a.allowPublicRepositoryRead(w, r) {
		return
	}
	id, ok := agentWorkspaceIDFromRequest(w, r)
	if !ok {
		return
	}
	revision, ok := publicRepositoryRevision(w, r, true)
	if !ok {
		return
	}
	fileID, err := strconv.ParseInt(r.PathValue("fileId"), 10, 64)
	if err != nil || fileID <= 0 {
		writeAgentWorkspaceError(w, errAgentWorkspaceFileNotFound)
		return
	}
	// The compatibility README is generated from the same live publication as
	// its manifest. Check revision and publication before returning any content.
	if fileID == 1 {
		repository, err := a.loadPublicAgentRepository(r.Context(), id, revision)
		if err != nil {
			writeAgentWorkspaceError(w, err)
			return
		}
		if guide := a.repositoryLinkGuide(repository); guide != nil {
			if expected := r.URL.Query().Get("publication"); expected != "" && expected != repository.PublicationID {
				writeAgentWorkspaceError(w, errAgentWorkspaceConflict)
				return
			}
			httpx.JSON(w, 200, map[string]any{"file": guide})
			return
		}
	}
	var file agentWorkspaceFileContentView
	var content []byte
	var objectKey *string
	var published time.Time
	err = a.db.QueryRow(r.Context(), `SELECT f.file_id,f.path,f.mime_type,f.size_bytes,f.sha256,b.content,b.r2_object_key,p.published_at
 FROM agent_repository_publications p JOIN agent_workspaces w ON w.id=p.workspace_id
 JOIN agent_repository_publication_files f ON f.workspace_id=p.workspace_id JOIN agent_workspace_blobs b ON b.workspace_id=f.workspace_id AND b.sha256=f.sha256
 WHERE p.workspace_id=$1 AND p.revision=$2 AND f.file_id=$3 AND w.deleted_at IS NULL`, id, revision, fileID).Scan(&file.FileID, &file.Path, &file.MimeType, &file.SizeBytes, &file.SHA256, &content, &objectKey, &published)
	if errors.Is(err, pgx.ErrNoRows) {
		writeAgentWorkspaceError(w, errAgentWorkspaceNotFound)
		return
	}
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return
	}
	if expected := r.URL.Query().Get("publication"); expected != "" && expected != published.UTC().Format(time.RFC3339Nano) {
		writeAgentWorkspaceError(w, errAgentWorkspaceConflict)
		return
	}
	content, err = a.readAgentRepositoryContent(r.Context(), content, objectKey, file.SHA256, file.SizeBytes, 0, agentWorkspaceMaxFileBytes)
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return
	}
	file.ContentBase64 = base64.StdEncoding.EncodeToString(content)
	httpx.JSON(w, 200, map[string]any{"file": file})
}

func (a *App) publicAgentRepositoryFork(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, ok := a.requireLifetimeMember(w, r)
	if !ok || !a.requireAgentWorkspaceEnabled(w, r, user.ID) {
		return
	}
	id, ok := agentWorkspaceIDFromRequest(w, r)
	if !ok {
		return
	}
	if !a.rateLimit().allow("agent-workspace-write:"+strconv.Itoa(user.ID), agentWorkspaceWriteLimit, time.Minute) {
		tooManyAttempts(w)
		return
	}
	var input struct {
		ExpectedRevision    *int64 `json:"expectedRevision"`
		ExpectedPublication string `json:"expectedPublication"`
		RequestID           string `json:"requestId"`
		Refresh             *bool  `json:"refresh"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if json.NewDecoder(r.Body).Decode(&input) != nil || input.ExpectedRevision == nil || *input.ExpectedRevision < 0 {
		httpx.ErrorCode(w, 400, "bad_request", "expectedRevision and requestId are required")
		return
	}
	if !validUUID(input.RequestID) {
		httpx.ErrorCode(w, 400, "bad_request", "Invalid requestId")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*githubRequestTimeout)
	defer cancel()
	// Resolve an acknowledged or uncertain retry before contacting GitHub. The
	// request ID identifies the original snapshot even after upstream advances.
	if a.writeCompletedAgentRepositoryFork(w, ctx, user.ID, id, *input.ExpectedRevision, input.RequestID) {
		return
	}
	repository, err := a.preparePublicAgentRepositoryAction(ctx, id, &user.ID, input.Refresh)
	// Another request with this ID can finish while the upstream request waits.
	// Its committed result wins over a newer publication or upstream failure.
	if a.writeCompletedAgentRepositoryFork(w, ctx, user.ID, id, *input.ExpectedRevision, input.RequestID) {
		return
	}
	if err != nil {
		writePublicAgentRepositorySyncError(w, err)
		return
	}
	if repository.Revision != *input.ExpectedRevision || (input.ExpectedPublication != "" && repository.PublicationID != input.ExpectedPublication) {
		writeAgentWorkspaceError(w, errAgentWorkspaceConflict)
		return
	}
	workspace, err := a.forkAgentRepositorySnapshot(ctx, user.ID, id, *input.ExpectedRevision, strings.TrimSpace(input.RequestID), repository.PublicationID)
	if err != nil {
		if a.writeCompletedAgentRepositoryFork(w, ctx, user.ID, id, *input.ExpectedRevision, input.RequestID) {
			return
		}
		writeAgentWorkspaceError(w, err)
		return
	}
	a.recordActivationMilestoneAsync(user.ID, milestoneHubFirstFork)
	httpx.JSON(w, 201, map[string]any{"workspace": workspace})
}

func completedAgentRepositoryFork(ctx context.Context, queries agentWorkspaceQuerier, userID int, id, revision int64, requestID string) (*agentWorkspaceView, error) {
	var existingID, existingRevision int64
	var sourceID *int64
	err := queries.QueryRow(ctx, `SELECT workspace_id,source_workspace_id,source_revision FROM agent_repository_forks WHERE user_id=$1 AND request_id=$2::uuid`, userID, requestID).Scan(&existingID, &sourceID, &existingRevision)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if sourceID == nil || *sourceID != id || existingRevision != revision {
		return nil, errAgentWorkspaceConflict
	}
	workspace, err := loadAgentWorkspaceForOwner(ctx, queries, &userID, existingID)
	return &workspace, err
}

func (a *App) writeCompletedAgentRepositoryFork(w http.ResponseWriter, ctx context.Context, userID int, id, revision int64, requestID string) bool {
	workspace, err := completedAgentRepositoryFork(ctx, a.db, userID, id, revision, requestID)
	if err != nil {
		writeAgentWorkspaceError(w, err)
		return true
	}
	if workspace == nil {
		return false
	}
	a.recordActivationMilestoneAsync(userID, milestoneHubFirstFork)
	httpx.JSON(w, http.StatusCreated, map[string]any{"workspace": workspace})
	return true
}

func (a *App) forkAgentRepository(ctx context.Context, userID int, id, revision int64, requestID string) (agentWorkspaceView, error) {
	return a.forkAgentRepositorySnapshot(ctx, userID, id, revision, requestID, "")
}

func (a *App) forkAgentRepositorySnapshot(ctx context.Context, userID int, id, revision int64, requestID, publicationID string) (agentWorkspaceView, error) {
	var empty agentWorkspaceView
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return empty, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, userID); err != nil {
		return empty, err
	}
	existing, err := completedAgentRepositoryFork(ctx, tx, userID, id, revision, requestID)
	if err != nil {
		return empty, err
	}
	if existing != nil {
		return *existing, nil
	}
	// Settings changes hold the same owner lock. Only a new Fork needs this
	// check: an attempt completed before the disable still replays its copy.
	var enabled bool
	err = tx.QueryRow(ctx, `SELECT enabled FROM agent_workspace_settings WHERE user_id=$1 FOR SHARE`, userID).Scan(&enabled)
	if errors.Is(err, pgx.ErrNoRows) || err == nil && !enabled {
		return empty, errAgentWorkspaceDisabled
	}
	if err != nil {
		return empty, err
	}
	// Lock the source workspace before its publication, matching publish/delete order.
	var sourceExists int64
	err = tx.QueryRow(ctx, `SELECT id FROM agent_workspaces WHERE id=$1 AND deleted_at IS NULL FOR SHARE`, id).Scan(&sourceExists)
	if errors.Is(err, pgx.ErrNoRows) {
		return empty, errAgentWorkspaceNotFound
	}
	if err != nil {
		return empty, err
	}
	var name, description, license string
	var githubSource *agentGitHubSource
	var publishedRevision int64
	var published time.Time
	err = tx.QueryRow(ctx, `SELECT p.name,p.description,p.license,p.revision,p.github_source,p.published_at FROM agent_repository_publications p JOIN agent_workspaces w ON w.id=p.workspace_id WHERE p.workspace_id=$1 AND w.deleted_at IS NULL FOR SHARE OF p`, id).Scan(&name, &description, &license, &publishedRevision, &githubSource, &published)
	if errors.Is(err, pgx.ErrNoRows) {
		return empty, errAgentWorkspaceNotFound
	}
	if err != nil {
		return empty, err
	}
	if githubSource != nil && githubSource.LinkOnly {
		return empty, errAgentGitHubRepositoryInvalid
	}
	if publishedRevision != revision || (publicationID != "" && publicationID != published.UTC().Format(time.RFC3339Nano)) {
		return empty, errAgentWorkspaceConflict
	}
	var previousBytes int64
	if err = checkAgentRepositoryCapacity(ctx, tx, userID); err != nil {
		return empty, err
	}
	if err = tx.QueryRow(ctx, `SELECT agent_workspace_storage_bytes($1)`, userID).Scan(&previousBytes); err != nil {
		return empty, err
	}
	var newID int64
	if err = tx.QueryRow(ctx, `INSERT INTO agent_workspaces(user_id,name,description,github_source) VALUES($1,$2,$3,$4) RETURNING id`, userID, name, description, githubSource).Scan(&newID); err != nil {
		return empty, err
	}
	// Fork references immutable R2 objects. Its own blob rows keep those objects
	// alive even after the source publication or source account is deleted.
	if _, err = tx.Exec(ctx, `INSERT INTO agent_workspace_blobs(workspace_id,sha256,content,size_bytes,r2_object_key,content_scan_policy,content_scan_sensitive)
 SELECT DISTINCT $1::bigint,b.sha256,b.content,b.size_bytes,b.r2_object_key,b.content_scan_policy,b.content_scan_sensitive
 FROM agent_repository_publication_files f JOIN agent_workspace_blobs b USING(workspace_id,sha256) WHERE f.workspace_id=$2`, newID, id); err != nil {
		return empty, err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO agent_workspace_files(workspace_id,path,content,mime_type,size_bytes,sha256)
 SELECT $1,f.path,b.content,f.mime_type,f.size_bytes,f.sha256 FROM agent_repository_publication_files f JOIN agent_workspace_blobs b USING(workspace_id,sha256) WHERE f.workspace_id=$2`, newID, id); err != nil {
		return empty, err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO agent_repository_forks(workspace_id,source_workspace_id,source_revision,source_name,source_license,user_id,request_id) VALUES($1,$2,$3,$4,$5,$6,$7::uuid)`, newID, id, revision, name, license, userID, requestID); err != nil {
		return empty, err
	}
	if _, err = tx.Exec(ctx, `SELECT record_agent_workspace_commit($1,'fork',NULL,$2)`, newID, fmt.Sprintf("Forked public repository %d at revision %d", id, revision)); err != nil {
		return empty, err
	}

	if err = checkAgentWorkspaceQuota(ctx, tx, userID, previousBytes); err != nil {
		return empty, err
	}
	workspace, err := loadAgentWorkspaceFrom(ctx, tx, userID, newID)
	if err != nil {
		return empty, err
	}
	if err = tx.Commit(ctx); err != nil {
		return empty, err
	}
	return workspace, nil
}
