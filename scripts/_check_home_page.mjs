import assert from "node:assert/strict";
import { assertPublicFaq } from "./_assert_public_faq.mjs";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build, stop } from "esbuild";
import { parseHTML } from "linkedom";
import worker from "./_seo_bundle.mjs";

// 执行真实 HomePage 和 I18nProvider。登录与路由由内存适配器提供，浏览器布局另行验收。
const require = createRequire(import.meta.url);
const { window } = parseHTML("<html><head></head><body><div id='root'></div></body></html>");
const storage = new Map();
Object.assign(window, {
  location: new URL("https://koinote.app/"),
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
});
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", {
  value: { language: "en-US", userAgent: "Node.js" }, configurable: true,
});
globalThis.__homeRoute = { pathname: "/", searchStr: "" };

const bundle = await build({
  stdin: {
    contents: `export { createElement, act, StrictMode } from "react";
      export { createRoot } from "react-dom/client";
      export { HomePage } from "./spa/src/pages/HomePage";
      export { AppFooter } from "./spa/src/components/AppFooter";
      export { I18nProvider, useI18n } from "./spa/src/i18n";
      export { publicPageMeta, homeStructuredData, PAGE_STRUCTURED_DATA_ID } from "./spa/src/seoMeta";
      export { en } from "./spa/src/i18n/en";
      export { zh } from "./spa/src/i18n/zh";
      export { fr } from "./spa/src/i18n/fr";
      export { ja } from "./spa/src/i18n/ja";
      export { PUBLIC_TEMPLATE_IDS, publicTemplatePath, templateGallery } from "./spa/src/publicTemplates";`,
    resolveDir: process.cwd(),
  },
  bundle: true, format: "esm", platform: "node", mainFields: ["module", "main"], write: false, jsx: "automatic",
  plugins: [{ name: "home-test-adapters", setup(builder) {
    const adapters = {
      "../auth": "export const useCurrentUser = () => undefined;",
      "../desktop/menu": "export const syncDesktopMenuLocale = async () => {};",
      "@tanstack/react-router": `import { createElement } from "react";
        export const useRouterState = ({ select }) => select({ location: globalThis.__homeRoute });
        export const Link = ({ to, search, children, ...props }) => {
          const current = Object.fromEntries(new URLSearchParams(globalThis.__homeRoute.searchStr));
          const query = new URLSearchParams(typeof search === "function" ? search(current) : search).toString();
          return createElement("a", { ...props, href: query ? to + "?" + query : to }, children);
        };`,
    };
    builder.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(adapters, path) ? { path, namespace: "home-test" } : undefined);
    builder.onLoad({ filter: /.*/, namespace: "home-test" }, ({ path }) => ({ contents: adapters[path] }));
    builder.onResolve({ filter: /^react(?:-dom)?(?:\/|$)/ }, ({ path }) => ({ path: pathToFileURL(require.resolve(path)).href, external: true }));
  } }],
});
const temporary = mkdtempSync(join(tmpdir(), "koinote-home-dom-"));
const fixture = join(temporary, "home.mjs");
writeFileSync(fixture, bundle.outputFiles[0].text);
const { createElement, act, StrictMode, createRoot, HomePage, AppFooter, I18nProvider, useI18n, publicPageMeta, homeStructuredData, PAGE_STRUCTURED_DATA_ID, en, zh, fr, ja, PUBLIC_TEMPLATE_IDS, publicTemplatePath, templateGallery } =
  await import(pathToFileURL(fixture).href);
const messages = { en, zh, fr, ja };
let localeControl;
function CaptureLocale() {
  localeControl = useI18n();
  return null;
}
const shell = readFileSync(new URL("../spa/index.html", import.meta.url), "utf8");
const env = { BACKEND_URL: "https://backend.example", ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) } };
const originalFetch = globalThis.fetch;
const embeddedStats = { verifiedUsers: 12345, documents: 0 };
let browserRequests = 0;
let browserReply = () => Response.json({ verifiedUsers: null, documents: 9 });
globalThis.fetch = async (input, options) => {
  if (input instanceof URL && input.href === "https://backend.example/api/public/home-stats") {
    return Response.json(embeddedStats);
  }
  assert.equal(input, "/api/public/home-stats");
  assert.equal(options.credentials, "omit");
  browserRequests++;
  return browserReply();
};
const initialHTML = await (await worker.fetch(new Request("https://koinote.app/?lang=en"), env)).text();
let cases = 0;

// 页头不在本 DOM 测试的渲染树里，静态核对登录按钮与首页共用「唯一朱砂实心」的层级
const appShell = readFileSync(new URL("../spa/src/components/AppShell.tsx", import.meta.url), "utf8");
const headerLogin = appShell.match(/<Link\s+to=\{desktopRuntime \? "\/" : "\/login"\}[\s\S]*?<\/Link>/)?.[0];
assert.ok(headerLogin, "页头登录按钮应为 Link");
assert.match(headerLogin, /borderColor: "var\(--ink-line\)"/);
assert.match(headerLogin, /color: "var\(--ink-strong\)"/);
assert.doesNotMatch(headerLogin, /background: "var\(--cinnabar\)"/, "页头登录不得使用朱砂实心");

try {
  // 包含不同语言的 Worker 首屏、纯 SPA 外壳，以及从其他公开页面进入首页的已有 metadata。
  for (const seed of [initialHTML, shell, shell.replace("</head>", '<meta property="og:title" content="Pricing"><script type="application/ld+json" id="koinote-page-structured-data">{"@type":"BreadcrumbList"}</script></head>')]) {
    for (const initialLocale of Object.keys(messages)) {
      const firstLoad = seed === initialHTML;
      const unavailable = seed !== initialHTML && seed !== shell;
      browserReply = unavailable
        ? () => Response.json({ documents: 9 }, { status: 503 })
        : () => Response.json({ verifiedUsers: null, documents: 9 });
      const requestsBeforeMount = browserRequests;
      const { document: seeded } = parseHTML(seed);
      document.head.innerHTML = seeded.head.innerHTML;
      document.body.innerHTML = seeded.body.innerHTML;
      const expectedHead = seeded.head.cloneNode(true);
      expectedHead.querySelector("#koinote-faq-structured-data")?.remove();
      expectedHead.querySelector("#koinote-home-stats")?.remove();
      window.location = new URL(`https://koinote.app/?lang=${initialLocale}`);
      globalThis.__homeRoute.searchStr = window.location.search;
      storage.set("koinote-locale", "ja");
      const root = createRoot(document.getElementById("root"));
      await act(async () => root.render(createElement(StrictMode, null,
        createElement(I18nProvider, null, createElement(CaptureLocale), createElement(HomePage), createElement(AppFooter)))));
      assert.equal(localeControl.locale, initialLocale, "显式语言优先于已保存偏好");
      if (firstLoad) assert.equal(browserRequests, requestsBeforeMount, "Worker 已提供同一份数字，无需重复请求");
      else assert.ok(browserRequests > requestsBeforeMount, "纯 SPA 进入首页时请求统计接口");
      for (const locale of [initialLocale, ...Object.keys(messages)]) {
        await act(async () => localeControl.setLocale(locale));
        const t = messages[locale];
        const meta = publicPageMeta("home", t, locale);
        const trust = document.querySelector("section #home-trust");
        assert.deepEqual([...trust.querySelectorAll("[data-home-agent]")].map((item) => item.textContent),
          ["Codex", "Claude Code", "OpenCode", "OpenClaw", "WorkBuddy"]);
        assert.equal(document.querySelectorAll("[data-home-agent]").length, 5);
        assert.equal(trust.querySelector("p").textContent, t.home.mcp.agents);
        const expectedStats = firstLoad ? embeddedStats : unavailable ? {} : { documents: 9 };
        assert.deepEqual([...trust.querySelectorAll("[data-home-count]")].map((item) => item.getAttribute("data-home-count")), Object.keys(expectedStats));
        for (const [key, count] of Object.entries(expectedStats)) {
          assert.equal(trust.querySelector(`[data-home-count="${key}"]`).textContent,
            `${new Intl.NumberFormat(locale).format(count)} ${t.home.counts[key]}`);
        }
        assert.equal(document.querySelector("h1").textContent, t.home.title);
        assert.equal(document.querySelector("footer p").textContent, t.home.subtitle, "页脚必须复用同一产品定位摘要");
        for (const path of ["/llms.txt", "/llms-full.txt"]) {
          assert.ok(document.querySelector(`footer a[href="${path}"]`), `页脚缺少 ${path} 入口`);
        }
        // 页脚改版前后链接集合必须完全一致；新增或遗漏入口都会在这里失败。
        const expectedFooterHrefs = [
          "/",
          "/editor",
          "/pricing",
          "/docs",
          "/templates",
          "/docs/ai-assistant",
          "/docs/mcp",
          "/docs/version-history",
          "/settings",
          "/privacy",
          "/terms",
          "/cookies",
          "/changelog",
          "/agents.md",
          "/SKILL.md",
          "/llms.txt",
          "/llms-full.txt",
          `https://koinote.app/download?lang=${locale}`,
          "https://github.com/moutsea",
          "https://x.com/LiangMout95522",
          "mailto:cfjwlchangji@gmail.com",
          "https://fomalhautlabs.com",
          "https://www.keepask.com",
          "https://www.codeilab.com/",
          "https://www.cs61bbeyond.com/",
          "https://www.claudeide.net",
          "https://codebyai.net",
          "https://kimiseek.app",
        ];
        const actualFooterHrefs = [
          ...document.querySelectorAll("footer a"),
        ].map((anchor) => anchor.getAttribute("href"));
        assert.deepEqual(
          actualFooterHrefs.sort(),
          expectedFooterHrefs.sort(),
          "页脚链接清单变化，需逐条核对入口",
        );
        for (const field of ["subtitle", "access", "desktop"]) assert.ok(document.body.textContent.includes(t.home[field]));
        for (const feature of t.home.features) assert.ok(document.body.textContent.includes(feature.desc));
        // 模板展示区在 SPA 中同样按 PUBLIC_TEMPLATE_IDS 渲染，内链保留当前语言。
        const gallery = templateGallery[locale];
        assert.ok(document.body.textContent.includes(gallery.title));
        assert.ok(document.body.textContent.includes(gallery.description));
        for (const id of PUBLIC_TEMPLATE_IDS) {
          assert.ok(document.body.textContent.includes(gallery.examples[id].heading));
          assert.ok(document.body.textContent.includes(gallery.examples[id].description));
          assert.ok(
            document.querySelector(`a[href="${publicTemplatePath(id)}?lang=${initialLocale}"]`),
            `模板 ${id} 入口缺少语言参数`,
          );
        }
        assert.ok(document.querySelector(`a[href="/templates?lang=${initialLocale}"]`), "缺少全部模板入口");
        for (const [selector, expected] of [
          ['meta[property="og:title"]', meta.title],
          ['meta[property="og:description"]', meta.description],
          ['meta[property="og:url"]', window.location.href],
          ['meta[name="twitter:title"]', meta.title],
        ]) {
          assert.equal(document.querySelectorAll(selector).length, 1);
          assert.equal(document.querySelector(selector).getAttribute("content"), expected);
        }
        assertPublicFaq(document, t.home.faqs);
        assert.equal(document.querySelectorAll('script[type="application/ld+json"]').length, 2);
        assert.deepEqual(JSON.parse(document.getElementById(PAGE_STRUCTURED_DATA_ID).textContent), homeStructuredData(t, locale, window.location.origin));
        for (const path of [`/pricing?lang=${initialLocale}`, `/docs/mcp?lang=${initialLocale}`, `/faq?lang=${initialLocale}`]) assert.ok(document.querySelector(`a[href="${path}"]`));
        const guestLink = new URL(document.querySelector('section a[href^="/register?"]').getAttribute("href"), window.location.origin);
        assert.equal(guestLink.searchParams.get("lang"), locale);
        assert.equal(guestLink.searchParams.get("redirectTo"), `/editor?lang=${locale}`);
        assert.equal(document.querySelector('section a[href="/editor"]'), null, "guest hero should open registration directly");
        const solidGuestLinks = [...document.querySelectorAll("section a")].filter(
          (link) => (link.getAttribute("style") ?? "").includes("background:var(--cinnabar)"),
        );
        assert.equal(solidGuestLinks.length, 1, "guest hero should have exactly one cinnabar solid CTA");
        assert.equal(solidGuestLinks[0], document.querySelector('section a[href^="/register?"]'), "the only solid CTA should be the registration link");
        const sampleLink = document.querySelector('section a[href^="/templates/meeting-notes"]');
        assert.ok(sampleLink, "guest hero should keep the sample link");
        assert.match(sampleLink.getAttribute("style") ?? "", /border-color:\s*var\(--ink-line\)/);
        assert.match(sampleLink.getAttribute("style") ?? "", /color:\s*var\(--ink-strong\)/);
        const accessParagraph = [...document.querySelectorAll("section p")].find((paragraph) => paragraph.textContent === t.home.access);
        assert.ok(accessParagraph, "guest hero should show the free-access line");
        assert.match(accessParagraph.getAttribute("style") ?? "", /color:\s*var\(--ink-strong\)/);
        const compareLink = document.querySelector('section a[href^="/compare"]');
        assert.ok(compareLink, "guest hero should keep the comparison link");
        assert.match(compareLink.getAttribute("style") ?? "", /color:\s*var\(--ink-strong\)/);
        cases++;
      }
      await act(async () => root.unmount());
      assert.equal(document.head.innerHTML, expectedHead.innerHTML, "离开首页后移除 FAQ 并还原其他 metadata");
    }
  }
  console.log(`HomePage DOM checks passed (${cases} locale renders, 12 mount/unmount scenarios)`);
} finally {
  globalThis.fetch = originalFetch;
  stop();
  rmSync(temporary, { recursive: true, force: true });
}
