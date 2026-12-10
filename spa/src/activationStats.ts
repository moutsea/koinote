import type { BrowserGrowthAction } from "./browserGrowthActions";
import { apiJson } from "./api";

export type ActivationDays = 7 | 28 | 90;
export type ActivationModule = "legacy" | "mcp" | "assistant" | "hub" | "config" | "gates";
export type ActivationEvent =
  | "mcp_token_created" | "mcp_connected" | "mcp_first_read" | "mcp_first_write"
  | "assistant_first_task" | "assistant_first_change_applied"
  | "hub_first_clone" | "hub_first_fork"
  | "config_first_snapshot" | "config_first_agent_sync";
export type ActivationFeature = "mcp" | "assistant" | "repo" | "config" | "wechat" | "x" | "feishu";
export type ActivationClient = "codex" | "claude-code" | "opencode" | "openclaw" | "other";
export type ActivationStage = "registered" | "firstDocument" | "activated" | "checkoutStarted" | "checkoutCompleted";

export type ActivationStats = {
  days: ActivationDays;
  from: string;
  asOf: string;
  trackingStartedAt: Record<ActivationModule, string | null>;
  events: Record<ActivationEvent, number>;
  features: Record<ActivationFeature, number>;
  featureUsers: number;
  activatedUsers: number;
  clients: Record<ActivationClient, number>;
  cohort: Record<ActivationStage, number>;
  browserActions?: Partial<Record<BrowserGrowthAction, number>>;
  browserTrackingStartedAt?: string | null;
  error?: "unavailable";
};

export async function getActivationStats(days: ActivationDays, signal?: AbortSignal): Promise<ActivationStats> {
  const result = await apiJson<{ activation: ActivationStats }>(`/api/admin/stats?activationDays=${days}`, { signal });
  if (!result.activation || result.activation.error) {
    throw new Error("Activation statistics unavailable");
  }
  return result.activation;
}
