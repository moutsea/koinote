import assert from "node:assert/strict";
import worker from "./_share_og_bundle.mjs";

const token = "0123456789abcdef0123456789abcdef";
const baseHTML =
  '<!doctype html><html lang="en"><head><title>Koinote</title><meta name="description" content="base"></head><body></body></html>';
const originalFetch = globalThis.fetch;

let releaseVersion = "1.1.29";

function env() {
  return {
    BACKEND_URL: "https://backend.example",
    BACKEND_INTERNAL_TOKEN: "internal",
    IMAGE_PUBLIC_BASE: "https://img.koinote.app",
    DESKTOP_RELEASES: {
      async get(key) {
        assert.equal(key, "desktop-updates/latest.json");
        return { json: async () => ({ version: releaseVersion }) };
      },
    },
    ASSETS: {
      fetch: async () =>
        new Response(baseHTML, { headers: { "content-type": "text/html" } }),
    },
  };
}

try {
  const downloadPage = await worker.fetch(new Request("https://koinote.app/download?lang=en"), env());
  assert.equal(downloadPage.status, 200);
  assert.match(await downloadPage.text(), /Download Koinote for desktop/);
  for (const [key, name] of Object.entries({
    "mac-apple": "Koinote_1.1.29_aarch64.dmg",
    "mac-intel": "Koinote_1.1.29_x64.dmg",
    "windows-x64": "Koinote_1.1.29_x64-setup.exe",
    checksums: "SHA256SUMS.txt",
  })) {
    const result = await worker.fetch(new Request(`https://koinote.app/download/${key}?next=https://example.net`, { method: "HEAD" }), env());
    assert.equal(result.status, 302);
    assert.equal(result.headers.get("location"), key === "checksums"
      ? `https://github.com/moutsea/koinote/releases/download/desktop-v1.1.29/${name}`
      : `https://downloads.koinote.app/desktop-updates/${name}`);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal(result.headers.get("x-robots-tag"), "noindex");
  }
  releaseVersion = "../external";
  const unavailable = await worker.fetch(new Request("https://koinote.app/download/mac-intel"), env());
  assert.equal(unavailable.headers.get("location"), "https://github.com/moutsea/koinote/releases/latest");
  const unknown = await worker.fetch(new Request("https://koinote.app/download/toString"), env());
  assert.equal(unknown.status, 404);

  globalThis.fetch = async (request) => {
    assert.equal(
      new URL(request.url ?? request).pathname,
      `/api/share/${token}/meta`,
    );
    return Response.json({
      title: '标题 <"测试">；论文 $` / $& 笔记',
      description: "摘要 & 内容；公式 $$E=mc^2$$ 与价格 $$100",
      imageKey: "u/user_1/0123456789abcdef.png",
      protected: false,
    });
  };
  const publicResponse = await worker.fetch(
    new Request(`https://koinote.app/share/${token}`),
    env(),
  );
  const publicHTML = await publicResponse.text();
  assert.equal(publicResponse.status, 200);
  assert.doesNotMatch(publicHTML, /data-page-not-found/);
  assert.match(
    publicHTML,
    /<title>标题 &lt;&quot;测试&quot;&gt;；论文 \$` \/ \$&amp; 笔记 — Koinote<\/title>/,
  );
  assert.ok(
    publicHTML.includes(
      'property="og:description" content="摘要 &amp; 内容；公式 $$E=mc^2$$ 与价格 $$100"',
    ),
  );
  assert.equal((publicHTML.match(/<!doctype html>/gi) ?? []).length, 1);
  assert.match(
    publicHTML,
    /property="og:image" content="https:\/\/img\.koinote\.app\/u\/user_1\/0123456789abcdef\.png"/,
  );
  assert.equal(
    publicResponse.headers.get("cache-control"),
    "private, no-store, no-transform",
  );

  globalThis.fetch = async () =>
    Response.json({
      protected: true,
      title: "绝密标题",
      description: "绝密正文",
    });
  const protectedResponse = await worker.fetch(
    new Request(`https://koinote.app/share/${token}`),
    env(),
  );
  const protectedHTML = await protectedResponse.text();
  assert.equal(protectedResponse.status, 200);
  assert.doesNotMatch(protectedHTML, /data-page-not-found/);
  assert.match(protectedHTML, /受保护的 Koinote 文档/);
  assert.doesNotMatch(protectedHTML, /绝密/);

  globalThis.fetch = async () => Response.json({ code: "share_not_found" }, { status: 404 });
  const revoked = await worker.fetch(new Request(`https://koinote.app/share/${token}`), env());
  assert.match(await revoked.text(), /<html\b[^>]*\bdata-page-not-found\b/);
  assert.equal(revoked.status, 404);
  assert.equal(revoked.headers.get("cache-control"), "private, no-store, no-transform");

  for (const status of [404, 503]) {
    globalThis.fetch = async () => Response.json({ code: "upstream_error" }, { status });
    const fallback = await worker.fetch(new Request(`https://koinote.app/share/${token}`), env());
    assert.equal(fallback.status, 200);
    assert.equal(await fallback.text(), baseHTML);
  }

  let backendCalls = 0;
  globalThis.fetch = async () => { backendCalls++; throw new Error("must not reach backend"); };
  const deniedEnv = { ...env(), SHARE_READ_LIMITER: { limit: async ({ key }) => {
    assert.equal(key, "koinote:share:192.0.2.55");
    return { success: false };
  } } };
  for (const [method, path] of [
    ["GET", `/share/${token}`], ["HEAD", `/share/${token}`],
    ["GET", `/api/share/${token}`], ["GET", `/api/share/${token}/meta`],
    ["POST", `/api/share/${token}/verify`],
  ]) {
    const response = await worker.fetch(new Request(`https://koinote.app${path}`, {
      method, headers: { "cf-connecting-ip": "192.0.2.55", "x-forwarded-for": "forged" },
    }), deniedEnv);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "60");
    assert.equal(response.headers.get("cache-control"), path.startsWith("/share/") ? "private, no-store, no-transform" : "private, no-store");
    if (path.startsWith("/share/")) {
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
      assert.ok(response.headers.has("content-security-policy"));
      const body = await response.text();
      if (method === "HEAD") assert.equal(body, "");
      else {
        assert.match(body, /<main>/);
        assert.ok(body.includes(`href="/share/${token}"`));
        assert.doesNotMatch(body, /<script|绝密/);
      }
    } else {
      assert.match(response.headers.get("content-type"), /application\/json/);
      assert.equal((await response.json()).code, "too_many_requests");
    }
  }
  assert.equal(backendCalls, 0);
  // Rotating addresses inside one IPv6 /64 must land in the same edge bucket.
  const ipv6Keys = [];
  const ipv6Env = { ...env(), SHARE_READ_LIMITER: { limit: async ({ key }) => { ipv6Keys.push(key); return { success: false }; } } };
  for (const address of ["2001:db8:5:6::1", "2001:db8:5:6:ffff::9"]) {
    await worker.fetch(new Request(`https://koinote.app/api/share/${token}`, { headers: { "cf-connecting-ip": address } }), ipv6Env);
  }
  assert.deepEqual(ipv6Keys, ["koinote:share:2001:db8:5:6::/64", "koinote:share:2001:db8:5:6::/64"]);
  const limiterDown = await worker.fetch(new Request(`https://koinote.app/api/share/${token}`), {
    ...env(), SHARE_READ_LIMITER: { limit: async () => { throw new Error("binding unavailable"); } },
  });
  assert.equal(limiterDown.status, 503);
  assert.equal((await limiterDown.json()).code, "share_unavailable");
  for (const locale of ["zh", "en", "fr", "ja"]) {
    const unavailable = await worker.fetch(new Request(`https://koinote.app/share/${token}`, {
      headers: { "accept-language": `${locale}-XX,en;q=0.5` },
    }), {
      ...env(), SHARE_READ_LIMITER: { limit: async () => { throw new Error("unavailable"); } },
      ASSETS: { fetch: async () => { throw new Error("must not load assets"); } },
    });
    assert.equal(unavailable.status, 503);
    assert.equal(unavailable.headers.get("content-language"), locale);
    assert.match(await unavailable.text(), new RegExp(`<html lang="${locale}">`));
  }
  assert.equal(backendCalls, 0);

  globalThis.fetch = async (_request, init) => {
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(new Headers(init.headers).get("x-forwarded-for"), "192.0.2.55");
    return Response.json({ protected: true });
  };
  const allowed = { ...env(), SHARE_READ_LIMITER: { limit: async () => ({ success: true }) } };
  assert.equal((await worker.fetch(new Request(`https://koinote.app/share/${token}`, {
    headers: { "cf-connecting-ip": "192.0.2.55" },
  }), allowed)).status, 200);

  // Exercise the real timeout signal without contacting an origin.
  let aborted = false;
  globalThis.fetch = async (_request, init) => new Promise((_resolve, reject) => {
    const watchdog = setTimeout(() => reject(new Error("share fetch did not abort")), 6_000);
    init.signal.addEventListener("abort", () => {
      aborted = true;
      clearTimeout(watchdog);
      reject(init.signal.reason);
    }, { once: true });
  });
  const timedOut = await worker.fetch(new Request(`https://koinote.app/api/share/${token}`), allowed);
  assert.equal(aborted, true);
  assert.equal(timedOut.status, 503);
  assert.equal((await timedOut.json()).code, "share_unavailable");
} finally {
  globalThis.fetch = originalFetch;
}

console.log("share OpenGraph checks passed");
