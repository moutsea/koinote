// Run after `npm run build`. PLAYWRIGHT_MODULE and CHROMIUM_PATH can point to an
// existing installation. The built SPA is served from spa/dist through request
// interception, so this check needs no backend or preview server.
import assert from "node:assert/strict";
import path from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = "http://koinote.test";
const user = {
  id: 1,
  authUserId: "route-scroll-check",
  email: "route-scroll@example.com",
  username: "route-scroll",
  nickname: "Route Scroll",
  avatarUrl: null,
  isVerified: true,
  isAdmin: false,
  hasPassword: true,
  membershipTier: "free",
  bonusStorageBytes: 0,
};
const directory = { repositories: [], nextCursor: null, total: 0, koiPending: 0, facets: [] };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: "en-US" });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
    if (url.pathname === "/api/agent/repositories") return route.fulfill({ json: directory });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 401, json: {} });
    const asset = url.pathname.startsWith("/assets/") ? url.pathname : "index.html";
    return route.fulfill({ path: path.join(process.cwd(), "spa/dist", asset) });
  });

  const scrollState = () =>
    page.evaluate(() => ({
      href: `${location.pathname}${location.search}${location.hash}`,
      y: scrollY,
      height: document.documentElement.scrollHeight,
    }));
  const visit = async (pathname) => {
    await page.goto(origin + pathname, { waitUntil: "networkidle" });
    await page.locator("footer").waitFor();
    await page.waitForTimeout(200);
  };
  const settle = async (pathname) => {
    await page.waitForFunction((target) => location.pathname === target, pathname);
    await page.waitForTimeout(700);
  };
  const scrollToBottom = async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  };

  await visit("/");
  assert.equal(await page.evaluate(() => history.scrollRestoration), "manual");

  // Footer and header navigation start at the top of the new page.
  await scrollToBottom();
  assert.ok((await scrollState()).y > 0, "home page must scroll before the footer link");
  await page.locator('footer a[href="/pricing"]').first().click();
  await settle("/pricing");
  assert.equal((await scrollState()).y, 0, "footer /pricing must open at the top");

  await scrollToBottom();
  await page.locator('header a[href="/repositories"]').first().click();
  await settle("/repositories");
  assert.equal((await scrollState()).y, 0, "header navigation must open at the top");

  // A hash navigation still lands on the anchor instead of the page top.
  await visit("/docs/version-history");
  await scrollToBottom();
  await page.locator('a[href*="#history-settings"]').first().click();
  await page.locator("#history-settings").waitFor();
  await page.waitForTimeout(700);
  const anchor = await page.evaluate(() => {
    const target = document.getElementById("history-settings");
    return { top: target?.getBoundingClientRect().top, y: scrollY };
  });
  assert.equal((await scrollState()).href, "/settings?section=membership#history-settings");
  assert.ok(anchor.top !== undefined && anchor.top >= 0 && anchor.top <= 160, "hash target must be in view");
  assert.ok(anchor.y > 0, "hash navigation must not reset to the top");

  // resetScroll: false keeps the current position on same-page search changes.
  await visit("/repositories");
  assert.ok((await scrollState()).height > 1200, "directory page must be scrollable");
  await page.evaluate(() => scrollTo(0, 500));
  await page.waitForTimeout(100);
  await page
    .locator("button[aria-pressed]")
    .filter({ hasText: /community/i })
    .first()
    .evaluate((element) => element.click());
  await page.waitForFunction(() => location.search.includes("source=community"));
  await page.waitForTimeout(700);
  assert.equal((await scrollState()).y, 500, "resetScroll: false must keep the scroll position");

  // Switching language keeps the current position instead of jumping to the top.
  await visit("/?lang=en");
  await page.evaluate(() => scrollTo(0, 700));
  await page.waitForTimeout(100);
  await page.locator('button[aria-label="Language"]').evaluate((element) => element.click());
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "中文" }).evaluate((element) => element.click());
  await page.waitForFunction(() => location.search.includes("lang=zh"));
  await page.waitForTimeout(700);
  const switched = await scrollState();
  assert.ok(Math.abs(switched.y - 700) < 120, `language switch moved the page to ${switched.y}`);

  // Back/forward restore the positions of the history entries.
  await visit("/");
  await page.evaluate(() => scrollTo(0, 1200));
  await page.waitForTimeout(100);
  await page.locator('footer a[href="/pricing"]').first().click();
  await settle("/pricing");
  assert.equal((await scrollState()).y, 0);
  await page.goBack();
  await page.waitForTimeout(700);
  assert.equal((await scrollState()).y, 1200, "back must restore the previous position");
  await page.goForward();
  await page.waitForTimeout(700);
  assert.equal((await scrollState()).y, 0, "forward must restore the next position");

  // A reload keeps the position through the router's own cache.
  await visit("/docs");
  await page.evaluate(() => scrollTo(0, 900));
  await page.waitForTimeout(100);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  assert.equal((await scrollState()).y, 900, "reload must keep the scroll position");
} finally {
  await browser.close();
}

console.log("route scroll checks passed");
