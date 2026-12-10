// Run after npm run build. PLAYWRIGHT_CORE and CHROMIUM_PATH can point to an existing installation.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const path = require("node:path");
const assert = require("node:assert/strict");

const from = { 7: "2026-12-04T00:00:00+08:00", 28: "2026-11-13T00:00:00+08:00", 90: "2026-09-12T00:00:00+08:00" };
const to = "2026-12-10T09:00:00+08:00";
const trackingStart = "2026-02-01T04:05:00+08:00";
const locales = [
  ["zh", "zh-CN", 375, "此时间窗口内没有首次事件。", "正在读取站点数据…", "统计数据读取失败", "首次创建文档", "刷新数据", "首次事件统计窗口"],
  ["en", "en-US", 1280, "No first events occurred in this window.", "Loading site metrics…", "Metrics could not be loaded", "First document created", "Refresh", "First-event window"],
  ["ja", "ja-JP", 375, "この期間に初回イベントはありません。", "サイト指標を読み込み中…", "統計を読み込めませんでした", "初めて文書を作成", "更新", "初回イベントの期間"],
  ["fr", "fr-FR", 1280, "Aucun premier événement pendant cette période.", "Chargement des indicateurs…", "Impossible de charger les indicateurs", "Premier document créé", "Actualiser", "Période des premiers événements"],
];

function statsFor(days) {
  const count = days === 28 ? 0 : days;
  const funnel = {
    registered: 0, shareSignup: 0, firstDocument: count, firstUpload: 0, firstExport: 0,
    mcpConnected: 0, checkoutStarted: 0, checkoutCompleted: 0, firstShare: 0,
    firstSyncWechatDraft: 0, firstPublishZhihu: 0, firstPublishX: 0, firstSyncXDraft: 0,
    sources: { first_document: count ? [{ source: "newsletter", users: count }] : [] },
    window: { cumulative: false, days, from: from[days], to, timeZone: "Asia/Singapore",
      trackingStartedAt: trackingStart, attributionStartedAt: null, shareSignupStartedAt: null, actionMilestonesStartedAt: null },
  };
  return { overview: {}, traffic: {}, retention: { day1: {}, day7: {}, day30: {} }, trend: [], funnel, generatedAt: to, timeZone: "Asia/Singapore" };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const [locale, dateLocale, width, empty, loading, failure, firstDocument, refresh, windowLabel] of locales) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, timezoneId: "UTC" });
      const requests = [];
      let releaseSeven;
      const delayed = new Promise(resolve => { releaseSeven = resolve; });
      await page.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.pathname === "/api/admin/stats") {
          if (url.searchParams.has("activationDays")) return route.fulfill({ json: { activation: { error: "unavailable" } } });
          const days = Number(url.searchParams.get("funnelDays"));
          assert.ok(Object.hasOwn(from, days), "page must request an explicit supported window");
          requests.push(days);
          if (days === 7) await delayed;
          if (days === 90 && requests.filter(d => d === 90).length === 1) return route.fulfill({ status: 503, body: "{}" });
          return route.fulfill({ json: statsFor(days) });
        }
        if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user: { id: 1, nickname: "Admin", isAdmin: true } } });
        if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 404, body: "{}" });
        const asset = url.pathname.startsWith("/assets/") ? url.pathname : "index.html";
        return route.fulfill({ path: path.join(process.cwd(), "spa/dist", asset) });
      });
      await page.goto("http://koinote.test/admin?lang=" + locale);
      await page.locator("#admin-tab-growth").click();
      const panel = page.locator("#admin-panel-growth");
      const funnel = panel.locator("section").filter({ hasText: firstDocument });
      const buttons = panel.getByRole("group", { name: windowLabel, exact: true });
      const choose = n => buttons.getByRole("button", { name: new RegExp(String(n)) }).click({ timeout: 4000 });
      async function checkWindow(days) {
        const dates = await page.evaluate(({ values, locale }) =>
          values.map(value => new Date(value).toLocaleString(locale, {
            timeZone: "Asia/Singapore", dateStyle: "medium", timeStyle: "short",
          })), { values: [from[days], to, trackingStart], locale: dateLocale });
        const range = funnel.locator("p").filter({ hasText: "Asia/Singapore" });
        for (const date of dates.slice(0, 2)) await range.filter({ hasText: date }).waitFor();
        await funnel.getByText(dates[2], { exact: false }).waitFor();
        if (days !== 28) {
          const card = funnel.getByText(firstDocument, { exact: true }).locator("..");
          await card.getByText(String(days), { exact: true }).waitFor();
          await card.getByText("newsletter: " + days, { exact: true }).waitFor();
        }
      }
      await panel.getByText(empty, { exact: true }).waitFor();
      await checkWindow(28);
      const activationSeven = page.locator("[aria-labelledby='admin-activation-title']").getByRole("button", { name: /7/ });
      await activationSeven.click();
      await choose(7);
      await panel.getByText(loading, { exact: true }).waitFor();
      await choose(90);
      await panel.getByText(failure, { exact: false }).waitFor();
      await page.getByRole("button", { name: refresh, exact: true }).first().click();
      await checkWindow(90);
      assert.equal(await activationSeven.getAttribute("aria-pressed"), "true", "funnel changes preserve the activation window");
      const late = page.waitForResponse(response => response.url().endsWith("?funnelDays=7"));
      releaseSeven();
      await late;
      await page.waitForLoadState("networkidle");
      await checkWindow(90);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await choose(7);
      await checkWindow(7);
      assert.deepEqual(requests, [28, 7, 90, 90]);
      console.log(locale, width, "PASS", requests);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
