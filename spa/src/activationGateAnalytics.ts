import { apiJson } from "./api";

// X currently has no membership gate. The storage enum reserves it for later.
export type FeatureGate = "mcp" | "assistant" | "repo" | "config" | "wechat" | "feishu";

// Call only from a user action at an existing gate. Eligibility comes from the
// current component session. The server independently checks login and membership.
export function recordFeatureGateHit(feature: FeatureGate, eligible: boolean): void {
  if (!eligible) return;
  void apiJson<{ success: boolean }>("/api/analytics/feature-gates", {
    method: "POST",
    body: JSON.stringify({ feature }),
    keepalive: true,
  }).catch(() => {});
}
