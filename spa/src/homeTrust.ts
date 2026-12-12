import type { Locale, Messages } from "./i18n/types";
import { HTML_LANG } from "./seoMeta";

export const HOME_STATS_PATH = "/api/public/home-stats";
export const HOME_STATS_DATA_ID = "koinote-home-stats";
export const HOME_MCP_AGENTS = ["Codex", "Claude Code", "OpenCode", "OpenClaw", "WorkBuddy"] as const;

const HOME_COUNT_KEYS = ["verifiedUsers", "documents"] as const;
export type HomeStats = Partial<Record<(typeof HOME_COUNT_KEYS)[number], number>>;

export function parseHomeStats(value: unknown): HomeStats {
  const stats: HomeStats = {};
  if (!value || typeof value !== "object") return stats;
  const input = value as Record<string, unknown>;
  for (const key of HOME_COUNT_KEYS) {
    const count = input[key];
    if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) {
      stats[key] = count;
    }
  }
  return stats;
}

export function homeCountItems(stats: HomeStats, labels: Messages["home"]["counts"], locale: Locale) {
  const format = new Intl.NumberFormat(HTML_LANG[locale]);
  return HOME_COUNT_KEYS.flatMap((key) => {
    const count = stats[key];
    return count === undefined ? [] : [{ key, value: format.format(count), label: labels[key] }];
  });
}
