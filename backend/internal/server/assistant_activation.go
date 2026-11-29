package server

import "slices"

// Only newly committed user approvals call this predicate. Replays and automatic
// execution must not turn a historical or automatic operation into a new fact.
func assistantOperationChanged(op agentOperation) bool {
	if op.Status != "applied" || op.Approval != "user" || op.Result == nil {
		return false
	}
	switch op.Input.Kind {
	case "create", "folder", "delete_folder", "trash":
		return true
	case "update":
		return op.Before != nil && (op.Before.Document.Title != op.Input.Title || op.Before.Document.Content != op.Input.Content)
	case "move":
		return op.Before != nil && (op.Before.FolderID != op.Result.FolderID ||
			(op.Before.SortOrder != nil && op.Result.SortOrder != nil && *op.Before.SortOrder != *op.Result.SortOrder))
	case "cover":
		if op.Before == nil || op.Input.Cover == nil {
			return false
		}
		before, next := op.Before.Document, op.Input.Cover
		return before.CoverMode != wechatCoverModeArticle || before.CoverRatio != next.Ratio || before.CoverImageSource != next.Source || before.CoverPrompt != ""
	case "wechat_geo":
		if op.Before == nil || op.Input.Geo == nil {
			return false
		}
		before, next := op.Before.Geo, op.Input.Geo
		return before == nil || before.Text != next.Text || before.Summary != next.Summary ||
			!slices.Equal(before.Topics, next.Topics) || !slices.Equal(before.Keywords, next.Keywords) || before.Enabled != next.Enabled
	default:
		return false
	}
}
