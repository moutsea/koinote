import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { build } from "esbuild";

const binary = process.env.WRITING_TEST_CHROMIUM;
const backend = process.env.FEATURE_GATE_TEST_BACKEND;
const cookie = process.env.FEATURE_GATE_TEST_COOKIE;
assert.ok(binary && backend && cookie, "Run through TestFeatureGateBrowserHTTP with an isolated database and WRITING_TEST_CHROMIUM");
const directory = await mkdtemp(join(tmpdir(), "koinote-gates-browser-"));
const output = await build({ entryPoints: ["scripts/fixtures/feature-gates.tsx"], outfile: join(directory, "fixture.js"), bundle: true, write: false, platform: "browser", format: "esm", jsx: "automatic", define: { "import.meta.env": "{}" }, logLevel: "silent" });
const js = output.outputFiles.find(file => file.path.endsWith(".js")).text;
const delivered = [];
const server = createServer(async (request, response) => {
  try {
    if (request.url === "/fixture.js") {
      response.setHeader("Content-Type", "text/javascript");
      response.end(js);
    } else if (request.url === "/api/analytics/feature-gates") {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = Buffer.concat(chunks).toString();
      const result = await fetch(`${backend}${request.url}`, { method: "POST", headers: { Cookie: cookie, Origin: "http://127.0.0.1", "Content-Type": "application/json" }, body });
      delivered.push({ body: JSON.parse(body), status: result.status });
      response.writeHead(result.status, { "Content-Type": "application/json" });
      response.end(await result.text());
    } else {
      response.setHeader("Content-Type", "text/html");
      response.end('<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>');
    }
  } catch {
    response.writeHead(503);
    response.end('{}');
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const child = spawn(binary, [`--user-data-dir=${directory}`, "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "--disable-gpu", "about:blank"], { stdio: "ignore" });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = Number((await readFile(join(directory, "DevToolsActivePort"), "utf8")).split("\n")[0]); if (port) break; } catch {}
    await delay(100);
  }
  assert.ok(port, "Chromium must start");
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then(response => response.json());
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message));
      else task.resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 100; i++) { if (await evaluate(`Boolean(${expression})`)) return; await delay(100); }
    throw new Error(`Timed out ${expression}. Browser errors ${errors.join("\n")}. Page ${await evaluate("document.body.innerText")}`);
  };
  const navigate = async path => {
    await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}${path}` });
    await wait(`window.gateTest && location.pathname+location.search===${JSON.stringify(path)} && document.querySelector('#root')?.textContent.length>0`);
    await delay(250);
  };
  const activate = async (selector, keyboard) => {
    await wait(`document.querySelector(${JSON.stringify(selector)})`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
    if (keyboard) {
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    } else {
      const point = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 });
    }
  };
  await send("Page.enable");
  await send("Runtime.enable");
  for (const feature of ["mcp", "assistant", "repo", "wechat", "feishu"]) {
    for (const keyboard of [false, true]) {
      await navigate(`/?lang=en&feature=${feature}`);
      assert.equal(await evaluate("window.gateTest.calls.length"), 0, `${feature} render must not report`);
      const count = delivered.length;
      await activate('a[href="/pricing"]', keyboard);
      await wait("location.pathname==='/pricing'");
      for (let i=0; i<100 && delivered.length===count; i++) await delay(20);
      assert.equal(delivered.length, count+1);
      assert.deepEqual(delivered.at(-1), { body: { feature }, status: 200 });
    }
  }
  await navigate("/?lang=en&feature=mcp&agent");
  await activate('a[href="/pricing"]', true);
  await wait("location.pathname==='/pricing'");
  await delay(100);
  assert.deepEqual(delivered.at(-1).body, { feature: "mcp" }, "repository MCP credentials keep mcp classification");
  for (const feature of ["mcp", "assistant", "repo", "wechat", "feishu"]) {
    await navigate(`/?lang=en&feature=${feature}&fail`);
    const count=delivered.length;
    await activate('a[href="/pricing"]', true);
    await wait("location.pathname==='/pricing'");
    assert.equal(delivered.length,count,"failed reporting must not block navigation");
  }
  for (const mode of ["member", "local"]) {
    for (const feature of ["mcp", "assistant", "repo", "wechat", "feishu", "config"]) {
      await navigate(`/?lang=en&feature=${feature}&mode=${mode}`);
      assert.equal(await evaluate("window.gateTest.calls.length"),0,`${mode}/${feature} must not report`);
      if (await evaluate('Boolean(document.querySelector(\'a[href="/pricing"]\'))')) {
        await activate('a[href="/pricing"]',false);
        await wait("location.pathname==='/pricing'");
        assert.equal(await evaluate("window.gateTest.calls.length"),0);
      }
    }
  }
  await navigate("/?lang=en&feature=config");
  assert.equal(await evaluate("window.gateTest.calls.length"),0,"free first snapshot is not a gate");
  await navigate("/?lang=en&feature=mcp&agent&disabled");
  const beforeDisabled=delivered.length;
  await activate('a[href="/pricing"]',true);
  await wait("location.pathname==='/pricing'");
  assert.equal(delivered.length,beforeDisabled,"disabled repository MCP entry must not report");
  // The real public repository menu uses an anchor for a free user's Fork.
  await navigate("/repositories/1?lang=en");
  await activate('button[aria-haspopup="menu"]',false);
  const beforeFork=delivered.length;
  await activate('a[role="menuitem"][href="/pricing"]',true);
  await wait("location.pathname==='/pricing'");
  for (let i=0;i<100 && delivered.length===beforeFork;i++) await delay(20);
  assert.deepEqual(delivered.at(-1),{body:{feature:"repo"},status:200});
  await navigate("/repositories/1?lang=en&mode=anonymous");
  await activate('button[aria-haspopup="menu"]',true);
  assert.equal(await evaluate('Boolean(document.querySelector(\'a[role="menuitem"][href="/pricing"]\'))'),false);
  assert.equal(await evaluate("window.gateTest.calls.length"),0,"anonymous view does not report");
  assert.deepEqual(errors,[]);
  console.log(`Feature gate browser passed, ${delivered.length} real HTTP deliveries. Mouse/keyboard, upgrade navigation, failed reporting, local/member/anonymous exclusions, repository MCP and Fork verified. Display-data APIs simulated. Analytics uses the real Go handler and PostgreSQL.`);
} finally {
  socket?.close();
  if (child.pid && child.exitCode===null && child.signalCode===null) {
    const exited = new Promise(resolve => child.once("exit",resolve));
    child.kill("SIGTERM");
    await exited;
  }
  await new Promise(resolve => server.close(resolve));
  await rm(directory,{recursive:true,force:true});
}
