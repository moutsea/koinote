import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
const { outputFiles } = await build({ entryPoints: ["spa/src/browserAnalytics.ts"], bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" });
let serial = 0;
const key = "koinote_browser_first_touch_v1";
const storage = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k,v) => map.set(k,v) };
};
async function page({ path = "/docs/mcp/codex", referrer = "https://CHATGPT.COM./private?q=secret", store = storage(), opener = null, navigation = "navigate", desktop = false, notFound = false } = {}) {
  const posts = [];
  globalThis.location = new URL("https://koinote.app"+path);
  globalThis.sessionStorage = store;
  globalThis.window = { location, sessionStorage, opener, addEventListener() {} };
  if (desktop) window.__TAURI_INTERNALS__ = {};
  globalThis.document = { referrer, documentElement: { hasAttribute: (name) => notFound && name === "data-page-not-found" } };
  Object.defineProperty(globalThis,"performance",{ value: { getEntriesByType: () => [{type:navigation}] }, configurable:true });
  globalThis.fetch = async (url, options) => { posts.push({url,...options,body:JSON.parse(options.body)}); return {ok:true}; };
  const module = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}#${serial++}`);
  module.startBrowserAnalytics();
  return { module, store, posts };
}
const settle = () => new Promise((r) => setTimeout(r,10));
let current = await page();
current.module.recordBrowserPageview(location.pathname);
current.module.recordBrowserPageview(location.pathname);
await settle();
assert.equal(current.posts.length,1);
assert.equal(current.posts[0].body.referrerHost,"chatgpt.com");
assert.equal(current.posts[0].body.browserId,undefined);
assert.equal(current.posts[0].credentials,"omit");
assert.equal(current.posts[0].referrerPolicy,"no-referrer");
assert.equal(current.posts[0].redirect,"error");
assert.equal(JSON.stringify(current.posts).includes("secret"),false);
const first = current.store.getItem(key);
current.module.recordBrowserPageview("/editor/secret-document");
current.module.recordBrowserPageview("/share/secret-token");
current.module.recordBrowserPageview("/docs/mcp/codex");
await settle();
assert.deepEqual(current.posts.map((p) => p.body.path),["/docs/mcp/codex","/editor/:docId","/share/:token","/docs/mcp/codex"]);
assert.ok(current.posts.every((p) => p.body.landingPath === "/docs/mcp/codex"));
current = await page({store:current.store,path:"/pricing",referrer:"https://other.test",navigation:"reload"});
assert.equal(current.store.getItem(key),first);
const copied = storage(); copied.setItem(key,first);
current = await page({store:copied,opener:{sessionStorage:current.store},path:"/share/secret-token",referrer:"https://koinote.app/editor/secret-id"});
assert.notEqual(current.store.getItem(key),first);
assert.equal(JSON.parse(current.store.getItem(key)).landingPath,"/share/:token");
assert.equal(JSON.parse(current.store.getItem(key)).referrerHost,"koinote.app");
const child = current.store.getItem(key);
current = await page({store:current.store,opener:{sessionStorage:{getItem:()=>first}},path:"/pricing"});
assert.equal(current.store.getItem(key),child);
const missing = await page({path:"/repositories/404",notFound:true});
missing.module.recordBrowserPageview("/repositories/404");
assert.equal(missing.store.getItem(key),null);
missing.module.recordBrowserPageview("/repositories/7");
await settle();
assert.equal(missing.posts.length,1);
assert.equal(missing.posts[0].body.landingPath,"/repositories/:repositoryId");
for (const path of ["/docs/mcp/codex","/docs/mcp/claude-code","/docs/mcp/openclaw","/docs/mcp/opencode"]) {
  current = await page({path});current.module.recordBrowserPageview(path);await settle();assert.equal(current.posts[0].body.path,path);
}
for (const desktop of [true,false]) {
  current = await page({desktop,path:"/private-title"});current.module.recordBrowserPageview(location.pathname);await settle();assert.equal(current.posts.length,0);
}
current = await page({desktop:true,path:"/editor/secret"});current.module.recordBrowserPageview(location.pathname);await settle();assert.equal(current.posts.length,0);
const blocked = {getItem(){throw Error("disabled");},setItem(){throw Error("disabled");}};
current = await page({store:blocked,path:"/editor/secret"});current.module.recordBrowserPageview(location.pathname);await settle();assert.equal(current.posts[0].body.path,"/editor/:docId");
const action = await page({path:"/share/secret-copy?utm_campaign=private",referrer:"https://hidden.example/note"});
action.module.recordBrowserGrowthAction("share_copy");
assert.equal(action.posts.length,1);
assert.deepEqual(Object.keys(action.posts[0].body).sort(),["action","eventId","path","ruleVersion"]);
assert.equal(action.posts[0].body.path,"/share/:token");
assert.equal(action.posts[0].body.action,"share_copy");
assert.equal(action.posts[0].credentials,"omit");
assert.doesNotMatch(JSON.stringify(action.posts),/secret-copy|hidden.example|private/);
const desktopAction = await page({desktop:true,path:"/download"});
desktopAction.module.recordBrowserGrowthAction("download_installer");
assert.equal(desktopAction.posts.length,0);

globalThis.fetch = async () => {throw Error("offline");};
current.module.recordBrowserPageview("/pricing");await settle();
const main = readFileSync("spa/src/main.tsx","utf8");
assert.match(main,/router.subscribe\("onResolved"/);
assert.match(main,/recordBrowserPageview\(toLocation.pathname\)/);
assert.match(main,/startBrowserAnalytics\(\)/);
console.log("browser analytics module passed: templates, tab first touch, opener copy, desktop, unavailable storage, network failure, request privacy, duplicate navigation");
