package server

import (
	"context"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"strconv"
	"time"

	"koinote/backend/internal/httpx"
	"koinote/backend/internal/model"
)

// Only explicit actions belong here. Reads, polling, and the automatically
// opened article session are intentionally absent. ServeMux supplies Pattern.
var featureGateRoutes = map[string]string{
	"PUT /api/agent/github-credential":                                      "repo",
	"POST /api/mcp/tokens":                                                  "mcp",
	"PATCH /api/mcp/tokens/{tokenId}":                                       "mcp",
	"POST /api/mcp/tokens/{tokenId}/reveal":                                 "mcp",
	"DELETE /api/mcp/tokens/{tokenId}":                                      "mcp",
	"PUT /api/agent/session-settings":                                       "assistant",
	"POST /api/agent/sessions":                                              "assistant",
	"PUT /api/agent/sessions/{sessionId}":                                   "assistant",
	"DELETE /api/agent/sessions/{sessionId}":                                "assistant",
	"POST /api/agent/sessions/{sessionId}/tasks":                            "assistant",
	"POST /api/agent/operations/{operationId}/{action}":                     "assistant",
	"POST /api/agent/tasks/{taskId}/operations/{action}":                    "assistant",
	"POST /api/agent/publications/{publicationId}/{action}":                 "assistant",
	"POST /api/agent/reviews/{reviewId}/suggestions/{suggestionId}/apply":   "assistant",
	"POST /api/agent/reviews/{reviewId}/suggestions/{suggestionId}/dismiss": "assistant",
	"POST /api/agent/reviews/{reviewId}/apply-all":                          "assistant",
	"POST /api/agent/reviews/{reviewId}/dismiss":                            "assistant",
	"POST /api/writing-agent/tasks":                                         "assistant",
	"POST /api/writing-agent/tasks/{taskId}/cancel":                         "assistant",
	"POST /api/writing-agent/tasks/{taskId}/apply":                          "assistant",
	"POST /api/document-organizations/estimate":                             "assistant",
	"POST /api/document-organizations":                                      "assistant",
	"POST /api/agent/repositories/{workspaceId}/fork":                       "repo",
	"POST /api/agent/workspaces/import/github":                              "repo",
	"PUT /api/agent/workspace/settings":                                     "repo",
	"PUT /api/agent/workspace/storage":                                      "repo",
	"POST /api/agent/workspaces":                                            "repo",
	"PUT /api/agent/workspaces/{workspaceId}":                               "repo",
	"PATCH /api/agent/workspaces/{workspaceId}":                             "repo",
	"PUT /api/agent/workspaces/{workspaceId}/metadata":                      "repo",
	"DELETE /api/agent/workspaces/{workspaceId}":                            "repo",
	"POST /api/agent/workspaces/{workspaceId}/commits/{revision}/restore":   "repo",
	"PUT /api/agent/workspaces/{workspaceId}/sharing":                       "repo",
	"PUT /api/agent/workspace":                                              "repo",
	"PATCH /api/agent/workspace":                                            "repo",
	"PUT /api/wechat/account":                                               "wechat",
	"DELETE /api/wechat/account":                                            "wechat",
	"POST /api/wechat/accounts":                                             "wechat",
	"PUT /api/wechat/accounts/{accountId}":                                  "wechat",
	"DELETE /api/wechat/accounts/{accountId}":                               "wechat",
	"PUT /api/wechat/accounts/{accountId}/default":                          "wechat",
	"POST /api/wechat/cover/generate":                                       "wechat",
	"POST /api/documents/{docId}/wechat-draft":                              "wechat",
	"PUT /api/documents/{docId}/wechat-geo-summary":                         "wechat",
	"POST /api/documents/{docId}/wechat-geo-summary/generate":               "wechat",
	"GET /api/feishu/oauth/start":                                           "feishu", // Requested by the Connect click, never a query/poll.
	"POST /api/documents/{docId}/feishu-sync":                               "feishu",
}

func supportedFeatureGate(feature string) bool {
	switch feature {
	case "mcp", "assistant", "repo", "config", "wechat", "feishu":
		return true
	default:
		// x remains a valid storage enum, but has no membership gate today.
		return false
	}
}

func (a *App) featureGateEvent(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !a.validMCPOrigin(r) {
		httpx.ErrorCode(w, http.StatusForbidden, "forbidden_origin", "Forbidden origin")
		return
	}
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	if !a.rateLimit().allow("feature-gate-api:"+strconv.Itoa(user.ID), 60, time.Minute) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many requests")
		return
	}
	var input struct {
		Feature string `json:"feature"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 256)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil || !supportedFeatureGate(input.Feature) {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Unsupported feature gate")
		return
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		httpx.ErrorCode(w, http.StatusBadRequest, "bad_request", "Invalid request")
		return
	}
	a.recordFeatureGateAsync(user, input.Feature)
	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}

// Use the existing bounded best-effort model outside the business transaction.
// Recheck current membership in the INSERT, including after asynchronous delay.
func (a *App) recordFeatureGateAsync(user model.User, feature string) {
	if a.db == nil || user.ID <= 0 || user.MembershipTier != membershipTierFree || !supportedFeatureGate(feature) {
		return
	}
	if feature == "feishu" && !a.cfg.FeishuDocsEnabled() {
		return
	}
	if !a.rateLimit().allowWithGlobal("feature-gate-write:"+strconv.Itoa(user.ID), 60, "feature-gate-write", 3000, time.Minute) {
		return
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		_, err := a.db.Exec(ctx, `
			INSERT INTO product_feature_gate_hits (user_id, feature)
			SELECT id, $2::text FROM users
			WHERE id = $1 AND membership_tier = 'free'
			  AND ($2 <> 'wechat' OR COALESCE((SELECT wechat_enabled
			      FROM media_platform_settings WHERE user_id = $1), true))
			ON CONFLICT (user_id, feature) DO NOTHING
		`, user.ID, feature)
		if err != nil {
			log.Printf("product activation feature_gate_hit: write_failed")
		}
	}()
}
