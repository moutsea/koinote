import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { parseHTML } from "linkedom";

const bundle = new URL(`_admin_activation_${process.pid}.mjs`, import.meta.url);
await build({
  stdin: {
    contents: `export { AdminActivationPanel } from "./spa/src/components/AdminActivationPanel";
      export { I18nProvider } from "./spa/src/i18n";
      export { browserGrowthActionText } from "./spa/src/i18n/browserGrowthActions";
      export { activationText } from "./spa/src/i18n/activationStats";`,
    resolveDir: fileURLToPath(new URL("..", import.meta.url)),
    loader: "tsx",
  },
  bundle: true, format: "esm", platform: "node", packages: "external", jsx: "automatic",
  outfile: fileURLToPath(bundle), logLevel: "silent",
});

const { window } = parseHTML("<html><head></head><body></body></html>");
globalThis.window = window;
globalThis.document = window.document;
globalThis.Node = window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.localStorage = { getItem: () => null, setItem: () => {} };
window.requestAnimationFrame = (callback) => setTimeout(callback, 0);

const originalFetch = globalThis.fetch;
try {
  const [{ createElement: h, act }, { createRoot }, { QueryClient, QueryClientProvider }, { AdminActivationPanel, I18nProvider, activationText, browserGrowthActionText }] = await Promise.all([
    import("react"), import("react-dom/client"), import("@tanstack/react-query"), import(bundle.href),
  ]);
  const asOf = "2026-11-29T00:00:00Z";
  const oldStart = "2026-01-01T00:00:00Z";
  const recentStart = "2026-11-28T00:00:00Z";
  const makeStats = (days) => ({
    days,
    asOf,
    from: new Date(Date.parse(asOf) - days * 86400000).toISOString(),
    trackingStartedAt: { legacy: oldStart, mcp: recentStart, assistant: null, hub: null, config: oldStart, gates: oldStart },
    events: Object.fromEntries(Object.keys(activationText.en.events).map((key) => [key, key === "mcp_token_created" ? days : 0])),
    features: Object.fromEntries(Object.keys(activationText.en.features).map((key) => [key, 0])),
    featureUsers: 0,
    activatedUsers: 0,
    clients: { codex: 0, "claude-code": 0, opencode: 0, openclaw: 0, other: 2 },
    cohort: { registered: 0, firstDocument: 0, activated: 0, checkoutStarted: 0, checkoutCompleted: 0 },
    browserActions: { share_copy: 2, template_saved: 1 },
    browserTrackingStartedAt: recentStart,
  });
  const essentialLabels = {
    zh: ["首次发起 Clone", "首次签发同步授权", "首次可识别客户端"],
    en: ["First Clone initiated", "First sync authorization issued", "First identifiable client"],
    fr: ["Premier Clone lancé", "Première autorisation de synchronisation émise", "Premier client identifiable"],
    ja: ["初回 Clone 開始", "初回同期認可発行", "最初に識別できたクライアント"],
  };
  for (const locale of ["zh", "en", "fr", "ja"]) {
    window.location = { search: `?lang=${locale}` };
    const text = activationText[locale];
    const calls = [];
    let responseMode = "ok";
    let deferredResponse;
    let latestSignal;
    globalThis.fetch = async (path, init) => {
      assert.equal(init.credentials, "include");
      assert.ok(init.signal instanceof AbortSignal, "window changes pass through cancellation");
      latestSignal = init.signal;
      calls.push(path);
      const days = Number(new URL(path, "https://example.test").searchParams.get("activationDays"));
      const data = makeStats(days);
      if (responseMode === "delayed") {
        return new Promise((resolve) => { deferredResponse = () => resolve(new Response(JSON.stringify({ activation: data }))); });
      }
      if (responseMode === "http-error") return new Response('{"error":"server_error"}', { status: 503 });
      if (responseMode === "query-error") data.error = "unavailable";
      if (responseMode === "unstarted") {
        data.trackingStartedAt.mcp = null;
        data.trackingStartedAt.gates = null;
      }
      if (responseMode === "union") {
        data.featureUsers = 2;
        data.features.mcp = 2;
        data.features.assistant = 1;
        data.activatedUsers = 2;
        data.cohort = { registered: 3, firstDocument: 2, activated: 1, checkoutStarted: 2, checkoutCompleted: 2 };
      }
      return new Response(JSON.stringify({ activation: data }));
    };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const settle = async (check) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
        if (check()) return;
      }
      assert.fail(`UI did not settle (${locale}) ${host.textContent}`);
    };
    const click = async (label) => {
      const button = [...host.querySelectorAll("button")].find((item) => item.textContent === label);
      assert.ok(button, `missing button ${label}`);
      await act(async () => button.click());
    };
    const metric = (label) => [...host.querySelectorAll("dt")].find((item) => item.textContent === label)?.nextElementSibling?.textContent;
    try {
      await act(async () => { root.render(h(QueryClientProvider, { client }, h(I18nProvider, null, h(AdminActivationPanel)))); });
      await settle(() => host.textContent.includes(text.clients));
      assert.equal(calls[0], "/api/admin/stats?activationDays=28");
      assert.equal(host.querySelector('[aria-pressed="true"]').textContent, text.days.replace("{days}", "28"));
      assert.equal(metric(text.events.assistant_first_task), text.notStarted);
      assert.equal(metric(text.events.config_first_snapshot), "0");
      assert.equal(metric(text.features.x), "0");
      assert.equal(metric(text.other), "2");
      assert.equal(metric(text.stages.registered), "0");
      assert.equal(metric(browserGrowthActionText[locale].actions.share_copy), "2");
      assert.equal(metric(browserGrowthActionText[locale].actions.template_saved), "1");
      assert.equal(metric(browserGrowthActionText[locale].actions.download_installer), "0");
      assert.equal(metric(text.activatedUsers), "0");
      assert.ok(host.textContent.includes(text.incomplete));
      assert.ok(host.textContent.includes(text.cohortHint));
      assert.ok(host.textContent.includes(text.activationCoverage));
      assert.ok(host.textContent.includes(text.xHint));
      assert.doesNotMatch(host.textContent, /NaN|Infinity|undefined/);
      for (const label of essentialLabels[locale]) assert.ok(host.textContent.includes(label), label);
      for (const label of Object.values(text.events)) assert.ok(host.textContent.includes(label), label);
      for (const label of Object.values(text.features)) assert.ok(host.textContent.includes(label), label);

      for (const days of [7, 90]) {
        await click(text.days.replace("{days}", String(days)));
        await settle(() => calls.at(-1) === `/api/admin/stats?activationDays=${days}` && host.textContent.includes(text.clients));
        assert.equal(host.querySelector('[aria-pressed="true"]').textContent, text.days.replace("{days}", String(days)));
        assert.ok(host.textContent.includes("UTC"));
        assert.equal(metric(text.events.mcp_token_created), String(days));
      }
      responseMode = "unstarted";
      await click(text.refresh);
      await settle(() => metric(text.uniqueUsers) === text.notStarted);
      assert.equal(metric(text.events.mcp_token_created), text.notStarted);
      assert.equal(metric(text.events.mcp_connected), "0");
      assert.equal(metric(text.other), "2");
      for (const label of Object.values(text.features)) assert.equal(metric(label), text.notStarted);
      responseMode = "union";
      await click(text.refresh);
      await settle(() => metric(text.uniqueUsers) === "2");
      assert.equal(metric(text.activatedUsers), "2");
      assert.equal(metric(text.stages.activated), "1");
      assert.equal(metric(text.stages.checkoutCompleted), "2");
      for (const mode of ["query-error", "http-error"]) {
        responseMode = mode;
        await click(text.refresh);
        await settle(() => host.querySelector('[role="alert"]'));
        assert.equal(host.querySelector('[role="alert"]').textContent, text.error);
        responseMode = "ok";
        await click(text.retry);
        await settle(() => !host.querySelector('[role="alert"]') && host.textContent.includes(text.clients));
      }

      // A slower old request must not replace the newly selected window.
      responseMode = "delayed";
      await click(text.days.replace("{days}", "7"));
      await settle(() => Boolean(deferredResponse));
      const oldSignal = latestSignal;
      responseMode = "ok";
      await click(text.days.replace("{days}", "28"));
      await settle(() => host.textContent.includes(text.clients) && calls.at(-1).endsWith("=28"));
      assert.equal(oldSignal.aborted, true);
      await act(async () => { deferredResponse(); });
      assert.equal(metric(text.events.mcp_token_created), "28");
      assert.equal(host.querySelector('[aria-pressed="true"]').textContent, text.days.replace("{days}", "28"));
      console.log(`PASS activation component ${locale}: 7/28/90, zero/unstarted/coverage, labels, HTTP/query retry, stale response`);
    } finally {
      await act(async () => root.unmount());
      client.clear();
      host.remove();
    }
  }
} finally {
  globalThis.fetch = originalFetch;
  await rm(bundle, { force: true });
}
