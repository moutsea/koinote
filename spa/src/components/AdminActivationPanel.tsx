import type { BrowserGrowthAction } from "../browserGrowthActions";
import { browserGrowthActionText } from "../i18n/browserGrowthActions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  getActivationStats,
  type ActivationDays,
  type ActivationEvent,
  type ActivationModule,
  type ActivationStats,
} from "../activationStats";
import { interpolate, useI18n } from "../i18n";
import { activationText } from "../i18n/activationStats";
import { PaperCard } from "./Ink";

const eventGroups: { module: ActivationModule; events: ActivationEvent[] }[] = [
  { module: "mcp", events: ["mcp_token_created", "mcp_first_read", "mcp_first_write"] },
  { module: "legacy", events: ["mcp_connected"] },
  { module: "assistant", events: ["assistant_first_task", "assistant_first_change_applied"] },
  { module: "hub", events: ["hub_first_clone", "hub_first_fork"] },
  { module: "config", events: ["config_first_snapshot", "config_first_agent_sync"] },
];

export function AdminActivationPanel() {
  const { locale } = useI18n();
  const text = activationText[locale];
  const [days, setDays] = useState<ActivationDays>(28);
  const query = useQuery({
    queryKey: ["admin-activation", days],
    queryFn: ({ signal }) => getActivationStats(days, signal),
    staleTime: 30_000,
    retry: false,
  });

  return (
    <section aria-labelledby="admin-activation-title" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="admin-activation-title" className="kn-heading-cn text-base font-semibold" style={{ color: "var(--ink-strong)" }}>
          {text.title}
        </h2>
        <div role="group" aria-label={text.window} className="flex flex-wrap gap-2">
          {([7, 28, 90] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={days === value}
              onClick={() => setDays(value)}
              className="rounded-full border px-3 py-1.5 text-xs font-medium"
              style={{
                borderColor: "var(--ink-line)",
                background: days === value ? "var(--ink-wash-strong)" : "transparent",
                color: "var(--ink-strong)",
              }}
            >
              {interpolate(text.days, { days: value })}
            </button>
          ))}
          <button
            type="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className="rounded-full border px-3 py-1.5 text-xs disabled:opacity-50"
            style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
          >
            {text.refresh}
          </button>
        </div>
      </div>
      <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.firstHint}</p>
      {query.isError ? (
        <PaperCard className="mt-4 p-5">
          <p role="alert" className="text-sm">{text.error}</p>
          <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="mt-3 underline disabled:opacity-50">
            {text.retry}
          </button>
        </PaperCard>
      ) : !query.data ? (
        <p role="status" className="mt-4 text-sm">{text.loading}</p>
      ) : (
        <ActivationDetails stats={query.data} />
      )}
    </section>
  );
}

function ActivationDetails({ stats }: { stats: ActivationStats }) {
  const { locale } = useI18n();
  const text = activationText[locale];
  const date = (value: string) => new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
  }).format(new Date(value));
  const tracking = stats.trackingStartedAt;
  const browser = browserGrowthActionText[locale];
  return (
    <div className="mt-4 space-y-4">
      <p className="text-xs" style={{ color: "var(--ink-mid)" }}>
        {interpolate(text.range, { from: date(stats.from), asOf: date(stats.asOf) })}
      </p>
      <Counts items={[{ label: text.activatedUsers, value: stats.activatedUsers }]} />
      <p className="text-xs" style={{ color: "var(--ink-mid)" }}>{text.activationCoverage}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {eventGroups.map((group) => (
          <PaperCard key={group.module} className="p-5">
            <h3 className="text-sm font-semibold">{text.modules[group.module]}</h3>
            <CollectionCoverage startedAt={tracking[group.module]} from={stats.from} />
            <Counts items={group.events.map((event) => ({
              label: text.events[event],
              value: tracking[group.module] ? stats.events[event] : null,
            }))} />
          </PaperCard>
        ))}
      </div>
      <p className="text-xs" style={{ color: "var(--ink-mid)" }}>{text.collectionHint}</p>
      {stats.browserActions && (
        <PaperCard className="p-5">
          <h3 className="text-sm font-semibold">{browser.title}</h3>
          <CollectionCoverage startedAt={stats.browserTrackingStartedAt ?? null} from={stats.from} />
          <p className="mt-2 text-xs leading-6" style={{ color: "var(--ink-mid)" }}>{browser.hint}</p>
          <Counts items={Object.entries(browser.actions).map(([action, label]) => ({
            label,
            value: stats.browserTrackingStartedAt ? stats.browserActions?.[action as BrowserGrowthAction] ?? 0 : null,
          }))} />
        </PaperCard>
      )}
      <PaperCard className="p-5">
        <h3 className="text-sm font-semibold">{text.cohort}</h3>
        <p className="mt-2 text-sm">{interpolate(text.denominator, { count: stats.cohort.registered.toLocaleString(locale) })}</p>
        <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.cohortHint}</p>
        <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.activationCoverage}</p>
        <Counts items={Object.entries(text.stages).map(([stage, label]) => ({
          label, value: stats.cohort[stage as keyof typeof stats.cohort],
        }))} />
      </PaperCard>
      <div className="grid gap-4 md:grid-cols-2">
        <PaperCard className="p-5">
          <h3 className="text-sm font-semibold">{text.gates}</h3>
          <CollectionCoverage startedAt={tracking.gates} from={stats.from} />
          <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.gateHint}</p>
          <Counts items={[
            { label: text.uniqueUsers, value: tracking.gates ? stats.featureUsers : null },
            ...Object.entries(text.features).map(([feature, label]) => ({
              label, value: tracking.gates ? stats.features[feature as keyof typeof stats.features] : null,
            })),
          ]} />
          <p className="mt-3 text-xs" style={{ color: "var(--ink-mid)" }}>{text.xHint}</p>
        </PaperCard>
        <PaperCard className="p-5">
          <h3 className="text-sm font-semibold">{text.clients}</h3>
          <CollectionCoverage startedAt={tracking.mcp} from={stats.from} />
          <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.clientHint}</p>
          <Counts items={[
            { label: "Codex", value: stats.clients.codex },
            { label: "Claude Code", value: stats.clients["claude-code"] },
            { label: "OpenCode", value: stats.clients.opencode },
            { label: "OpenClaw", value: stats.clients.openclaw },
            { label: text.other, value: stats.clients.other },
          ]} />
        </PaperCard>
      </div>
    </div>
  );
}

function CollectionCoverage({ startedAt, from }: { startedAt: string | null; from: string }) {
  const { locale } = useI18n();
  const text = activationText[locale];
  if (!startedAt) {
    return <p className="mt-2 text-xs" style={{ color: "var(--ink-mid)" }}>{text.notStarted}</p>;
  }
  const formatted = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
  }).format(new Date(startedAt));
  return (
    <div className="mt-2 space-y-1 text-xs" style={{ color: "var(--ink-mid)" }}>
      <p>{interpolate(text.started, { time: `${formatted} UTC` })}</p>
      {new Date(startedAt).getTime() > new Date(from).getTime() && <p>{text.incomplete}</p>}
    </div>
  );
}

function Counts({ items }: { items: { label: string; value: number | null }[] }) {
  const { locale } = useI18n();
  return (
    <dl className="mt-4 space-y-3 text-sm">
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <dt style={{ color: "var(--ink-mid)" }}>{label}</dt>
          <dd className="font-medium" style={{ color: "var(--ink-strong)" }}>
            {value === null ? activationText[locale].notStarted : value.toLocaleString(locale)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
