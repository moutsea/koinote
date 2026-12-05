package server

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func TestAgentRepositoryIndexing(t *testing.T) {
	ctx := context.Background()
	app, owner, workspace, objects := koiHubSourceTestApp(t, true, map[string]string{
		"writing/SKILL.md": "# Polish an article", "LICENSE": "MIT License",
	})
	id := workspace.WorkspaceID
	base := fmt.Sprintf("/api/agent/repositories/%d", id)
	published, err := app.loadPublicAgentRepository(ctx, id, nil)
	if err != nil {
		t.Fatal(err)
	}
	previous := agentRepositoryIndexingApprovals
	agentRepositoryIndexingApprovals = nil
	t.Cleanup(func() { agentRepositoryIndexingApprovals = previous })
	approved := agentRepositoryIndexingApproval{Enabled: true, WorkspaceID: id, Revision: published.Revision,
		PublicationID: published.PublicationID, License: "MIT", LicensePath: "LICENSE", LicenseSHA256: koiDigest([]byte("MIT License")),
		OriginalDescription: strings.Repeat("用途是帮助作者检查文章结构与措辞。示例为提交一段草稿并要求保留事实及引用，再逐项确认建议。限制为只提供写作提示，不替代作者核对来源，也不执行本地程序。", 6)}
	privateDraft := true
	check := func(t *testing.T, eligible bool, status int) {
		t.Helper()
		reads := objects.reads
		response := callRepositoryAPI(t, app, nil, http.MethodGet, base, "", status)
		if status == 200 {
			var detail struct {
				Repository agentRepositoryPublication `json:"repository"`
			}
			decodeJSONResponse(t, response, &detail)
			if detail.Repository.Indexable != eligible || (detail.Repository.OriginalDescription != "") != eligible {
				t.Fatalf("detail eligibility: %+v", detail.Repository)
			}
			if eligible && detail.Repository.OriginalDescription != approved.OriginalDescription {
				t.Fatal("original description differs from the reviewed text")
			}
			if privateDraft && strings.Contains(response.Body.String(), "private-draft-marker") {
				t.Fatal("private draft leaked")
			}
		}
		feed := callRepositoryAPI(t, app, nil, http.MethodGet, "/api/agent/repositories/sitemap?indexable=true", "", 200)
		var sitemap struct {
			Repositories []agentRepositorySitemapEntry `json:"repositories"`
		}
		decodeJSONResponse(t, feed, &sitemap)
		expectedEntries := 0
		if eligible {
			expectedEntries = 1
		}
		if len(sitemap.Repositories) != expectedEntries {
			t.Fatalf("sitemap eligibility differs: %s", feed.Body.String())
		}
		if eligible && (sitemap.Repositories[0].WorkspaceID != id || !sitemap.Repositories[0].Indexable) {
			t.Fatal("sitemap lacks explicit approval")
		}
		if objects.reads != reads {
			t.Fatal("eligibility queries downloaded external content")
		}
	}
	t.Run("empty", func(t *testing.T) { check(t, false, 200) })
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
	t.Run("pending_compatibility", func(t *testing.T) { check(t, false, 200) })
	if _, err = app.backfillAgentRepositoryKoiInstallability(ctx, 8); err != nil {
		t.Fatal(err)
	}
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
	t.Run("eligible", func(t *testing.T) { check(t, true, 200) })
	t.Run("legacy_feed", func(t *testing.T) {
		feed := callRepositoryAPI(t, app, nil, http.MethodGet, "/api/agent/repositories/sitemap", "", 200)
		if strings.Contains(feed.Body.String(), "indexable") || !strings.Contains(feed.Body.String(), fmt.Sprintf(`"workspaceId":%d`, id)) {
			t.Fatalf("legacy feed contract changed: %s", feed.Body.String())
		}
	})
	t.Run("unicode_boundary", func(t *testing.T) {
		original := approved.OriginalDescription
		approved.OriginalDescription = strings.TrimSpace(strings.Repeat("文\u3000\n\t\u00a0", 300))
		agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
		check(t, true, 200)
		approved.OriginalDescription = original
	})
	for _, tc := range []struct {
		name   string
		change func(*agentRepositoryIndexingApproval)
	}{
		{"disabled", func(a *agentRepositoryIndexingApproval) { a.Enabled = false }},
		{"unregistered", func(a *agentRepositoryIndexingApproval) { a.WorkspaceID++ }},
		{"revision", func(a *agentRepositoryIndexingApproval) { a.Revision++ }},
		{"publication", func(a *agentRepositoryIndexingApproval) { a.PublicationID += "0" }},
		{"short_unicode_text", func(a *agentRepositoryIndexingApproval) {
			a.OriginalDescription = strings.Repeat("文\u3000\n\t\u00a0", 299)
		}},
		{"license_missing", func(a *agentRepositoryIndexingApproval) { a.License = "" }},
		{"license_mismatch", func(a *agentRepositoryIndexingApproval) { a.License = "ISC" }},
		{"file_missing", func(a *agentRepositoryIndexingApproval) { a.LicensePath = "private-LICENSE" }},
		{"digest_mismatch", func(a *agentRepositoryIndexingApproval) { a.LicenseSHA256 = strings.Repeat("0", 64) }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			value := approved
			tc.change(&value)
			agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{value}
			check(t, false, 200)
		})
	}
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved, approved}
	t.Run("duplicate", func(t *testing.T) { check(t, false, 200) })
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
	exec := func(t *testing.T, sql string, args ...any) {
		t.Helper()
		if _, err := app.db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	var evidence []byte
	var curation int64
	if err = app.db.QueryRow(ctx, `SELECT koi_installability_evidence,koi_installability_curation_revision FROM agent_repository_publications WHERE workspace_id=$1`, id).Scan(&evidence, &curation); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ name, sql, restore string }{
		{"scan_missing", `UPDATE agent_workspace_blobs SET content_scan_sensitive=NULL,content_scan_policy=NULL WHERE workspace_id=$1`, `UPDATE agent_workspace_blobs SET content_scan_sensitive=false WHERE workspace_id=$1`},
		{"scan_old_policy", `UPDATE agent_workspace_blobs SET content_scan_policy=repeat('0',64) WHERE workspace_id=$1`, ""},
		{"scan_sensitive", `UPDATE agent_workspace_blobs SET content_scan_sensitive=true WHERE workspace_id=$1`, `UPDATE agent_workspace_blobs SET content_scan_sensitive=false WHERE workspace_id=$1`},
		{"compatibility_unknown", `UPDATE agent_repository_publications SET koi_installable=NULL WHERE workspace_id=$1`, ""},
		{"compatibility_false", `UPDATE agent_repository_publications SET koi_installable=false WHERE workspace_id=$1`, ""},
		{"compatibility_stale_curation", `UPDATE agent_repository_publications SET koi_installability_curation_revision=-1 WHERE workspace_id=$1`, ""},
		{"compatibility_stale_rules", `UPDATE agent_repository_publications SET koi_installability_evidence='{}' WHERE workspace_id=$1`, ""},
		{"published_license_changed", `UPDATE agent_repository_publications SET license='ISC' WHERE workspace_id=$1`, `UPDATE agent_repository_publications SET license='MIT' WHERE workspace_id=$1`},
		{"public_license_removed", `UPDATE agent_repository_publication_files SET path='LICENSE.old' WHERE workspace_id=$1 AND path='LICENSE'`, `UPDATE agent_repository_publication_files SET path='LICENSE' WHERE workspace_id=$1 AND path='LICENSE.old'`},
		{"sensitive_public_path", `UPDATE agent_repository_publication_files SET path='.env' WHERE workspace_id=$1 AND path='writing/SKILL.md'`, `UPDATE agent_repository_publication_files SET path='writing/SKILL.md' WHERE workspace_id=$1 AND path='.env'`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			exec(t, tc.sql, id)
			defer func() {
				exec(t, `UPDATE agent_workspace_blobs SET content_scan_policy=$2,content_scan_sensitive=false WHERE workspace_id=$1`, id, agentWorkspaceSensitivePolicyID())
				if tc.restore != "" {
					exec(t, tc.restore, id)
				}
				exec(t, `UPDATE agent_repository_publications SET koi_installable=true,koi_installability_evidence=$2,koi_installability_curation_revision=$3 WHERE workspace_id=$1`, id, evidence, curation)
			}()
			check(t, false, 200)
		})
	}
	// Editing a private license and a private secret cannot change public evidence.
	workspace, err = app.patchAgentWorkspace(ctx, owner, id, workspace.Revision, []agentWorkspaceFile{
		repositoryTestFile("LICENSE", "private-draft-marker"), repositoryTestFile("private.md", "private-draft-marker"),
	}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Run("private_draft", func(t *testing.T) { check(t, true, 200) })
	// Ordinary publishing cannot approve a new snapshot, even with forged fields.
	var authID string
	if err = app.db.QueryRow(ctx, `SELECT auth_user_id FROM users WHERE id=$1`, owner).Scan(&authID); err != nil {
		t.Fatal(err)
	}
	exec(t, `INSERT INTO agent_workspace_settings(user_id,enabled) VALUES($1,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true`, owner)
	sharing := fmt.Sprintf("/api/agent/workspaces/%d/sharing", id)
	forged := fmt.Sprintf(`{"expectedRevision":%d,"license":"MIT","indexable":true,"enabled":true,"originalDescription":%q}`, workspace.Revision, approved.OriginalDescription)
	callRepositoryAPI(t, app, nil, http.MethodPut, sharing, forged, 401)
	free := seedMCPUser(t, app.db, app, membershipTierFree)
	callRepositoryAPI(t, app, mcpSessionCookie(app, free.AuthUserID), http.MethodPut, sharing, forged, 403)
	other := seedMCPUser(t, app.db, app, membershipTierLifetime)
	exec(t, `INSERT INTO agent_workspace_settings(user_id,enabled) VALUES($1,true)`, other.ID)
	callRepositoryAPI(t, app, mcpSessionCookie(app, other.AuthUserID), http.MethodPut, sharing, forged, 404)
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	secret := createMCPTokenForTest(t, server, mcpSessionCookie(app, authID), "Indexing writer", "agent_write")
	req := httptest.NewRequest(http.MethodPut, sharing, strings.NewReader(forged))
	req.Header.Set("Authorization", "Bearer "+secret.Secret)
	res := httptest.NewRecorder()
	app.Routes().ServeHTTP(res, req)
	if res.Code != 401 {
		t.Fatalf("agent approval injection: %d", res.Code)
	}
	privateDraft = false
	callRepositoryAPI(t, app, mcpSessionCookie(app, authID), http.MethodPut, sharing, forged, 200)
	if !reflect.DeepEqual(agentRepositoryIndexingApprovals, []agentRepositoryIndexingApproval{approved}) {
		t.Fatal("content API changed approvals")
	}
	t.Run("new_public_revision", func(t *testing.T) { check(t, false, 200) })
	// Refresh approval in the fixture, then republish exactly the same revision.
	published, err = app.loadPublicAgentRepository(ctx, id, nil)
	if err != nil {
		t.Fatal(err)
	}
	approved.Revision, approved.PublicationID = published.Revision, published.PublicationID
	approved.LicenseSHA256 = koiDigest([]byte("private-draft-marker"))
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
	if _, err = app.backfillAgentRepositoryKoiInstallability(ctx, 8); err != nil {
		t.Fatal(err)
	}
	t.Run("review_new_snapshot", func(t *testing.T) { check(t, true, 200) })
	if err = app.setAgentRepositoryPublication(ctx, owner, id, workspace.Revision, "MIT", false); err != nil {
		t.Fatal(err)
	}
	if _, err = app.backfillAgentRepositoryKoiInstallability(ctx, 8); err != nil {
		t.Fatal(err)
	}
	t.Run("same_revision_republication", func(t *testing.T) { check(t, false, 200) })
	if err = app.setAgentRepositoryPublication(ctx, owner, id, workspace.Revision, "", true); err != nil {
		t.Fatal(err)
	}
	t.Run("withdrawn", func(t *testing.T) { check(t, false, 404) })
	if err = app.setAgentRepositoryPublication(ctx, owner, id, workspace.Revision, "MIT", false); err != nil {
		t.Fatal(err)
	}
	if _, err = app.backfillAgentRepositoryKoiInstallability(ctx, 8); err != nil {
		t.Fatal(err)
	}
	t.Run("republished_after_withdrawal", func(t *testing.T) { check(t, false, 200) })
	published, err = app.loadPublicAgentRepository(ctx, id, nil)
	if err != nil {
		t.Fatal(err)
	}
	approved.PublicationID = published.PublicationID
	agentRepositoryIndexingApprovals = []agentRepositoryIndexingApproval{approved}
	t.Run("approved_before_delete", func(t *testing.T) { check(t, true, 200) })
	exec(t, `UPDATE agent_workspaces SET deleted_at=now() WHERE id=$1`, id)
	t.Run("deleted", func(t *testing.T) { check(t, false, 404) })
}
