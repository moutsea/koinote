package server

import (
	"context"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Reviewed in a code PR. Content APIs cannot modify these approvals. Every
// publication, including a republication at the same revision, needs review.
type agentRepositoryIndexingApproval struct {
	Enabled             bool
	WorkspaceID         int64
	Revision            int64
	PublicationID       string
	OriginalDescription string
	License             string
	LicensePath         string
	LicenseSHA256       string
}

// Production starts with no approved repositories.
var agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{}

// Called inside the public snapshot's repeatable-read transaction. Only saved
// scan/compatibility evidence is read; this never downloads or scans content.
func agentRepositoryIndexingDescription(ctx context.Context, q agentWorkspaceQuerier, publication *agentRepositoryPublication) (string, error) {
	var approval *agentRepositoryIndexingApproval
	for i := range agentRepositoryIndexingApprovals {
		candidate := &agentRepositoryIndexingApprovals[i]
		if candidate.WorkspaceID == publication.WorkspaceID {
			// Ambiguous approvals fail closed, including a disabled duplicate.
			if approval != nil {
				return "", nil
			}
			approval = candidate
		}
	}
	if approval == nil || !approval.Enabled || approval.Revision != publication.Revision ||
		approval.PublicationID != publication.PublicationID || approval.License == "" || approval.License != publication.License {
		return "", nil
	}
	description := strings.TrimSpace(approval.OriginalDescription)
	compact := strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) {
			return -1
		}
		return r
	}, description)
	if !utf8.ValidString(description) || utf8.RuneCountInString(compact) < 300 || agentWorkspaceSensitiveContent([]byte(description+"\n"+publication.Name+"\n"+publication.Description)) {
		return "", nil
	}
	licenseMatched := false
	for _, file := range publication.Files {
		if agentRepositorySensitivePath(file.Path) || agentWorkspaceSensitiveContent([]byte(file.Path)) {
			return "", nil
		}
		if file.Path == approval.LicensePath && file.SHA256 == approval.LicenseSHA256 && len(file.SHA256) == 64 {
			licenseMatched = true
		}
	}
	if !licenseMatched {
		return "", nil
	}
	var eligible bool
	err := q.QueryRow(ctx, `SELECT COALESCE(p.koi_installable AND `+agentRepositoryKoiCacheCurrentSQL("p")+`,false)
 AND NOT EXISTS (
 SELECT 1 FROM agent_repository_publication_files f
 LEFT JOIN agent_workspace_blobs b ON b.workspace_id=f.workspace_id AND b.sha256=f.sha256
 WHERE f.workspace_id=p.workspace_id
 AND (b.content_scan_policy IS DISTINCT FROM $2 OR b.content_scan_sensitive IS DISTINCT FROM false))
 FROM agent_repository_publications p WHERE p.workspace_id=$1`, publication.WorkspaceID, agentWorkspaceSensitivePolicyID()).Scan(&eligible)
	if err != nil || !eligible {
		return "", err
	}
	return description, nil
}
