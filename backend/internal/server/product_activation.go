package server

import (
	"context"
	"log"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	milestoneMCPTokenCreated             productMilestone = "mcp_token_created"
	milestoneMCPFirstRead                productMilestone = "mcp_first_read"
	milestoneMCPFirstWrite               productMilestone = "mcp_first_write"
	milestoneAssistantFirstTask          productMilestone = "assistant_first_task"
	milestoneAssistantFirstChangeApplied productMilestone = "assistant_first_change_applied"
	milestoneHubFirstClone               productMilestone = "hub_first_clone"
	milestoneHubFirstFork                productMilestone = "hub_first_fork"
	milestoneConfigFirstSnapshot         productMilestone = "config_first_snapshot"
	milestoneConfigFirstAgentSync        productMilestone = "config_first_agent_sync"
)

// Empty entries explicitly exclude billing, external publishing and account metadata.
// A registration coverage test requires a decision when a tool is added.
var mcpActivationTools = map[string]productMilestone{
	"list_documents":                   milestoneMCPFirstRead,
	"search_documents":                 milestoneMCPFirstRead,
	"get_document":                     milestoneMCPFirstRead,
	"list_document_versions":           milestoneMCPFirstRead,
	"get_document_version":             milestoneMCPFirstRead,
	"list_trashed_documents":           milestoneMCPFirstRead,
	"get_document_history_settings":    milestoneMCPFirstRead,
	"list_folders":                     milestoneMCPFirstRead,
	"get_wechat_geo_summary":           milestoneMCPFirstRead,
	"list_document_themes":             milestoneMCPFirstRead,
	"get_document_outline":             milestoneMCPFirstRead,
	"get_document_context":             milestoneMCPFirstRead,
	"compare_document_versions":        milestoneMCPFirstRead,
	"find_text_in_document":            milestoneMCPFirstRead,
	"create_document":                  milestoneMCPFirstWrite,
	"append_to_document":               milestoneMCPFirstWrite,
	"update_document":                  milestoneMCPFirstWrite,
	"restore_document_version":         milestoneMCPFirstWrite,
	"trash_document":                   milestoneMCPFirstWrite,
	"restore_trashed_document":         milestoneMCPFirstWrite,
	"update_document_history_settings": milestoneMCPFirstWrite,
	"create_folder":                    milestoneMCPFirstWrite,
	"rename_folder":                    milestoneMCPFirstWrite,
	"move_folder":                      milestoneMCPFirstWrite,
	"move_document":                    milestoneMCPFirstWrite,
	"batch_move_documents":             milestoneMCPFirstWrite,
	"delete_folder":                    milestoneMCPFirstWrite,
	"update_document_metadata":         milestoneMCPFirstWrite,
	"apply_text_patch":                 milestoneMCPFirstWrite,
	"generate_wechat_geo_summary":      milestoneMCPFirstWrite,
	"update_wechat_geo_summary":        milestoneMCPFirstWrite,
	"list_agent_workspaces":            milestoneMCPFirstRead,
	"get_agent_workspace":              milestoneMCPFirstRead,
	"read_agent_workspace_file":        milestoneMCPFirstRead,
	"get_agent_workspace_prompt":       milestoneMCPFirstRead,
	"get_agent_workspace_storage":      milestoneMCPFirstRead,
	"list_agent_workspace_commits":     milestoneMCPFirstRead,
	"get_agent_workspace_commit":       milestoneMCPFirstRead,
	"read_agent_workspace_commit_file": milestoneMCPFirstRead,
	"create_agent_workspace":           milestoneMCPFirstWrite,
	"manage_agent_workspace":           milestoneMCPFirstWrite,
	"update_agent_workspace":           milestoneMCPFirstWrite,
	"restore_agent_workspace_commit":   milestoneMCPFirstWrite,
	"list_wechat_accounts":             "",
	"get_agent_credits":                "",
	"sync_document_to_feishu":          "",
	"push_wechat_draft":                "",
}

func normalizeMCPClient(name string) string {
	switch strings.ToLower(strings.TrimSpace(name)) {
	case "codex", "codex-mcp-client":
		return "codex"
	case "claude-code":
		return "claude-code"
	case "opencode":
		return "opencode"
	case "openclaw":
		return "openclaw"
	default:
		return "other"
	}
}

// Initialization has already passed HTTP authentication, Origin and rate limits.
// Persist before replying so the next stateless request can use the category.
func (a *App) mcpClientTracking(principal mcpPrincipal) mcp.Middleware {
	return func(next mcp.MethodHandler) mcp.MethodHandler {
		return func(ctx context.Context, method string, req mcp.Request) (mcp.Result, error) {
			result, err := next(ctx, method, req)
			if method == "initialize" && err == nil {
				params, ok := req.GetParams().(*mcp.InitializeParams)
				if ok && params != nil && params.ClientInfo != nil {
					a.recordMCPClient(principal, normalizeMCPClient(params.ClientInfo.Name))
				}
			}
			return result, err
		}
	}
}

func (a *App) recordMCPClient(principal mcpPrincipal, client string) {
	if a.db == nil || principal.User.ID <= 0 || principal.TokenID <= 0 || client == "other" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_, err := a.db.Exec(ctx, `
		UPDATE mcp_tokens SET client = $3
		WHERE id = $1 AND user_id = $2 AND client = 'other'
	`, principal.TokenID, principal.User.ID, client)
	if err != nil {
		log.Printf("product activation client: write_failed")
	}
}

// Reuse the old INSERT without its raw-error logger, which could expose DB details.
func (a *App) recordActivationMilestone(ctx context.Context, userID int, event productMilestone) {
	if a.db == nil || userID <= 0 {
		return
	}
	if err := a.insertProductMilestone(ctx, userID, event); err != nil {
		log.Printf("product activation %s: write_failed", event)
	}
}

func (a *App) recordActivationMilestoneAsync(userID int, event productMilestone) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		a.recordActivationMilestone(ctx, userID, event)
	}()
}

func (a *App) recordMCPSuccessAsync(userID int, tokenID int64, toolName string) {
	if a.db == nil || userID <= 0 {
		return
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		a.recordActivationMilestone(ctx, userID, milestoneMCPConnected)
		if event := mcpActivationTools[toolName]; event != "" {
			a.recordActivationMilestone(ctx, userID, event)
		}
		// Old writers leave client NULL. Only enrich an unknown category, never the
		// first occurrence time or an already identified client. Keep auth independent
		// of this optional lookup so analytics failures cannot invalidate a token.
		_, err := a.db.Exec(ctx, `
			UPDATE product_milestones m SET client = source.client
			FROM (SELECT COALESCE((SELECT client FROM mcp_tokens
				WHERE id = $2 AND user_id = $1), 'other') AS client) source
			WHERE m.user_id = $1 AND m.event_name = 'mcp_connected'
			  AND (m.client IS NULL OR (m.client = 'other' AND source.client <> 'other'))
		`, userID, tokenID)
		if err != nil {
			log.Printf("product activation mcp_connected client: write_failed")
		}
	}()
}
