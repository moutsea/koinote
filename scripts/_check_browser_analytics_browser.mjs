// Opt-in real Chromium + built SPA + Go + PostgreSQL, launched by the Go test.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
const workerBundle = await build({ entryPoints: [fileURLToPath(new URL("../worker/index.ts", import.meta.url))], bundle: true, write: false, format: "esm", loader: { ".md": "text" }, logLevel: "error" });
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(workerBundle.outputFiles[0].text).toString("base64")}`);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.BROWSER_TRAFFIC_ORIGIN;
const share = process.env.BROWSER_TRAFFIC_SHARE;
const repository = process.env.BROWSER_TRAFFIC_REPOSITORY;
assert.ok(origin && share && repository, "Run via TestBrowserPageviewBrowser");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
const ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36";
const firstKey = "koinote_browser_first_touch_v1";
const records = [];
async function context() {
  const ctx = await browser.newContext({ userAgent:ua });
  await ctx.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") { await route.continue(); return; }
    const request = new Request(route.request().url(), { headers: await route.request().allHeaders() });
    const response = await worker.fetch(request, { ASSETS: { fetch }, BACKEND_URL: origin });
    await route.fulfill({status:response.status, headers:Object.fromEntries(response.headers), body:await response.text()});
  });
  ctx.on("page",(page) => page.on("request",(request) => {
    if (new URL(request.url()).pathname !== "/api/analytics/pageviews") return;
    records.push({page,headers:request.allHeaders(),body:request.postDataJSON()});
  }));
  return ctx;
}
async function visit(page,path,options) {
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews",{timeout:15000});
  assert.equal((await page.goto(origin+path,options)).status(),200,path);
  assert.equal((await response).status(),204);
  await page.waitForTimeout(150);
  return records.filter((r) => r.page === page).at(-1).body;
}
async function click(page,path) {
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews",{timeout:10000});
  await page.evaluate((target) => {
    const link = [...document.querySelectorAll("a[href]")].find((a) => new URL(a.href).pathname === target);
    if (!link) throw Error("Missing navigation link "+target);
    link.click();
  },path);
  assert.equal((await response).status(),204);
  return records.filter((r) => r.page === page).at(-1).body;
}
try {
  const ctx = await context();
  const page = await ctx.newPage();
  await ctx.addCookies([{ name:"analytics_cookie_guard",value:"secret-cookie",url:origin }]);
  const first = await visit(page,"/docs/mcp?lang=en&secret=query#private",{referer:"https://chatgpt.com/private?secret=referrer"});
  assert.equal(first.path,"/docs/mcp");assert.equal(first.referrerHost,"chatgpt.com");
  assert.ok(first.browserId);
  const pricing = await click(page,"/pricing");
  assert.equal(pricing.path,"/pricing");assert.equal(pricing.landingPath,"/docs/mcp");
  assert.equal(pricing.browserId,first.browserId);
  let response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews");
  await page.goBack();assert.equal((await response).status(),204);
  assert.equal(records.at(-1).body.path,"/docs/mcp");
  response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews");
  await page.goForward();assert.equal((await response).status(),204);
  const reloaded = await visit(page,"/pricing?lang=en");
  assert.equal(reloaded.firstSeenAt,first.firstSeenAt);
  response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews");
  await page.reload();assert.equal((await response).status(),204);
  const count = records.length;
  await page.evaluate(() => { location.hash="another-section"; });
  await page.waitForTimeout(300);assert.equal(records.length,count,"hash-only navigation added PV");
  const shared = await visit(page,`/share/${share}?secret=query`);
  assert.equal(shared.path,"/share/:token");assert.equal(shared.referrerHost,"chatgpt.com");
  // Real public sharing API and rendering, using a seeded isolated document.
  await page.getByText("private title",{exact:false}).first().waitFor();
  const editor = await click(page,"/editor");
  assert.equal(editor.path,"/editor");
  const doc = await visit(page,"/editor/secret-document?secret=query");
  assert.equal(doc.path,"/editor/:docId");
  for (const path of ["/","/login","/register","/repositories",`/repositories/${repository}`,"/docs/mcp/codex","/docs/mcp/claude-code","/docs/mcp/opencode","/docs/mcp/openclaw"]) {
    const result = await visit(page,path);
    assert.equal(result.browserId,first.browserId);assert.equal(result.referrerHost,"chatgpt.com");
  }
  const independent = await ctx.newPage();
  const missing = await independent.goto(origin+"/repositories/987654321?lang=en");
  assert.equal(missing.status(), 404);
  await independent.getByRole("alert").first().waitFor();
  assert.equal(await independent.evaluate((key) => sessionStorage.getItem(key), firstKey), null, "404 saved a first touch");
  const direct = await click(independent,"/docs");
  assert.deepEqual(records.filter((r) => r.page === independent).map((r) => r.body.path), ["/docs"]);
  assert.equal(direct.browserId,first.browserId);assert.equal(direct.referrerHost,"");assert.equal(direct.landingPath,"/docs");
  console.log(`Repository HTTP ${missing.status()}: no PV or first touch; next pageview and landing both ${direct.path}`);
  const popupPromise = ctx.waitForEvent("page");
  await page.evaluate((url) => window.open(url,"_blank"),origin+"/docs?popup=1");
  const popup = await popupPromise;
  await popup.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews");
  const popupFirst = records.filter((r) => r.page === popup).at(-1).body;
  assert.equal(popupFirst.referrerHost,""); // loopback hostname is intentionally omitted
  assert.equal(popupFirst.landingPath,"/docs");assert.equal(popupFirst.browserId,first.browserId);
  assert.notEqual(popupFirst.firstSeenAt,first.firstSeenAt);
  const popupNext = await visit(popup,"/pricing");assert.equal(popupNext.firstSeenAt,popupFirst.firstSeenAt);
  await popup.close();
  // Storage restoration preserves first touch. Browser-specific duplicate-tab UI
  // is outside Playwright; its copied sessionStorage follows the documented rule.
  const saved = await page.evaluate((key) => sessionStorage.getItem(key),firstKey);
  await page.reload();await page.waitForTimeout(500);
  assert.equal(await page.evaluate((key) => sessionStorage.getItem(key),firstKey),saved);
  // Parallel first visits in a fresh profile must agree on one IDB identifier.
  const fresh = await context();
  const [a,b] = await Promise.all([fresh.newPage(),fresh.newPage()]);
  const [one,two] = await Promise.all([visit(a,"/docs",{referer:"https://www.google.com/search?secret=query"}),visit(b,"/pricing")]);
  assert.equal(one.browserId,two.browserId);assert.notEqual(one.browserId,first.browserId);
  assert.equal(one.referrerHost,"www.google.com");
  const ai = await context();
  for (const host of ["www.perplexity.ai","claude.ai","gemini.google.com","copilot.microsoft.com","chat.deepseek.com","grok.com"]) {
    const tab = await ai.newPage();const value = await visit(tab,"/",{referer:`https://${host}/secret`});assert.equal(value.referrerHost,host);await tab.close();
  }
  const restricted = await context();
  await restricted.addInitScript(() => { Object.defineProperty(window,"indexedDB",{get(){throw Error("blocked");}});Object.defineProperty(window,"sessionStorage",{get(){throw Error("blocked");}}); });
  const noStorage = await restricted.newPage();const unidentified = await visit(noStorage,"/docs");assert.equal(unidentified.browserId,undefined);
  await click(noStorage,"/pricing");
  const unavailable = await context();
  const failed = await unavailable.newPage();
  await failed.route("**/api/analytics/pageviews",(route)=>route.abort());
  await failed.goto(origin+"/docs?lang=en");
  await failed.locator("h1").first().waitFor();
  await failed.evaluate(()=>document.querySelector('a[href^="/pricing"]').click());
  await failed.waitForURL("**/pricing*");await failed.locator("h1").first().waitFor();
  await failed.goto(origin+"/login?lang=en");
  await failed.locator('input[type="password"]').fill("local-test-password");
  assert.equal(await failed.locator('input[type="password"]').inputValue(),"local-test-password");
  await failed.goto(origin+`/share/${share}?lang=en`);
  await failed.getByText("private title",{exact:false}).first().waitFor();
  await unavailable.addCookies([{name:"koinote_session",value:process.env.BROWSER_TRAFFIC_SESSION,url:origin,httpOnly:true}]);
  await failed.goto(origin+"/editor?lang=en&create=1");
  const editorContent = failed.locator('[contenteditable="true"]').first();
  const savedDocument = failed.waitForResponse((r) => /\/api\/documents\/[^/]+$/.test(new URL(r.url()).pathname) && ["PATCH","PUT"].includes(r.request().method()) && r.status() === 200);
  await editorContent.fill("Analytics outage keeps editing usable");
  const documentURL = (await savedDocument).url();
  assert.ok((await editorContent.textContent()).includes("Analytics outage"));

  const shareAPI = documentURL + "/share";
  const protectedShare = await unavailable.request.post(shareAPI, { data: { access: "password", password: "fixture-password" } });
  assert.equal(protectedShare.status(), 200);
  const sharePath = "/share/" + (await protectedShare.json()).share.token + "?lang=en";
  const protectedReader = await ctx.newPage();
  assert.equal((await visit(protectedReader, sharePath)).path, "/share/:token");
  await protectedReader.locator('input[type="password"]').waitFor();
  await protectedReader.close();
  assert.equal((await unavailable.request.delete(shareAPI)).status(), 200);

  const revokedReader = await ctx.newPage();
  const revoked = await revokedReader.goto(origin + sharePath, { referer: "https://chatgpt.com/" });
  await revokedReader.getByText("This link is invalid or has been revoked", { exact: true }).waitFor();
  assert.equal(await revokedReader.evaluate((key) => sessionStorage.getItem(key), firstKey), null, "revoked share saved a first touch");
  assert.equal(revoked.status(), 404);
  const homePV = revokedReader.waitForResponse((r) => new URL(r.url()).pathname === "/api/analytics/pageviews");
  await revokedReader.getByRole("link", { name: "About Koinote", exact: true }).click();
  assert.equal((await homePV).status(), 204);
  const afterRevocation = records.filter((r) => r.page === revokedReader).map((r) => [r.body.path, r.body.landingPath]);
  assert.deepEqual(afterRevocation, [["/", "/"]]);
  await revokedReader.close();

  const desktop = await context();
  // Only the runtime marker is needed to verify telemetry exclusion. Desktop
  // plugin calls are outside this browser harness and can fail independently.
  await desktop.addInitScript(()=>{window.__TAURI_INTERNALS__={invoke:()=>Promise.reject(Error("desktop test"))};});
  const desktopPage = await desktop.newPage();await desktopPage.goto(origin+"/docs");await desktopPage.waitForTimeout(500);
  assert.equal(records.filter((r)=>r.page===desktopPage).length,0);
  // Actual Worker CSP also prevents an injected RUM script from executing.
  let beaconLoads = 0;
  await page.route("https://static.cloudflareinsights.com/**", async (route) => {
    beaconLoads++;
    await route.fulfill({contentType:"text/javascript",body:"window.__beaconExecuted = true"});
  });
  await page.evaluate(() => {
    window.__rumBlocked = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__rumBlocked.push(event.blockedURI));
    const script = document.createElement("script");
    script.src = "https://static.cloudflareinsights.com/beacon.min.js";
    document.head.append(script);
  });
  await page.waitForTimeout(100);
  assert.equal(beaconLoads,0);
  assert.equal(await page.evaluate(() => window.__beaconExecuted),undefined);
  assert.ok(await page.evaluate(() => window.__rumBlocked.some((uri) => uri.includes("cloudflareinsights"))));
  // The browser sends neither full navigation URLs nor ambient credentials.
  for (const {headers: pendingHeaders,body} of records) {
    const headers = await pendingHeaders;
    assert.equal(headers.referer,undefined);assert.equal(headers.cookie,undefined);assert.equal(headers.authorization,undefined);
    for (const value of ["secret",share,"private title","private body"]) assert.equal(JSON.stringify(body).includes(value),false);
  }
  console.log(`Chromium built-SPA checks passed, ${records.length} requests observed; navigation, history, refresh, concurrent tabs, opener, AI/search/unknown, storage failure, desktop and privacy`);
} finally { await browser.close(); }
