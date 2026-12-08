import assert from "node:assert/strict";
import { assertPublicFaq } from "./_assert_public_faq.mjs";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build, stop } from "esbuild";
import { parseHTML } from "linkedom";
import worker from "./_seo_bundle.mjs";

// 运行真实 AppShell、I18nProvider、HomePage 和 TanStack 路由。
// 账号与无关的后台组件使用适配器，DOM 来自 linkedom，不模拟浏览器布局。
// Node 的 TanStack 条件导出默认固定 SSR；测试模式使用实例的 isServer=false。
process.env.NODE_ENV = "test";
const require = createRequire(import.meta.url);
const { window } = parseHTML("<html><head></head><body><div id='root'></div></body></html>");
const storage = new Map([["koinote-locale", "ja"]]);
Object.assign(window, {
  location: new URL("https://koinote.app/?lang=en"),
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  scrollTo() {},
});
Object.assign(globalThis, {
  window, self: window, document: window.document, HTMLElement: window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
  getComputedStyle: () => ({ paddingLeft: "0", paddingRight: "0", columnGap: "0", display: "flex" }),
  ResizeObserver: class { observe() {} disconnect() {} },
  IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
});
Object.defineProperty(globalThis, "navigator", { value: { language: "en-US", userAgent: "Node.js", platform: "Linux" }, configurable: true });
const adapters = {
  "../auth": "export const useSession = () => ({data: {user: null}}); export const useCurrentUser = () => null; export const useLogout = () => async () => {};",
  "../useDocumentImport": "export const DocumentImportProvider = ({children}) => children;",
  "./AgentBottomPanel": "export const AgentBottomPanel = () => null;",
  "./ImportTaskNotice": "export const ImportTaskNotice = () => null;",
  "./QuotaDialog": "export const QuotaDialog = () => null;",
  "./AnnouncementDialog": "export const AnnouncementDialog = () => null;",
  "./GlobalSearch": "export const GlobalSearch = () => null;",
  "./KeyboardShortcutsDialog": "export const KeyboardShortcutsDialog = () => null;",
  "./FeedbackDialog": "export const FeedbackDialog = () => null;",
};
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { createElement, act, StrictMode } from 'react';
    export { createRoot } from 'react-dom/client';
    export { QueryClient, QueryClientProvider } from '@tanstack/react-query';
    export { createRouter, createRootRoute, createRoute, createMemoryHistory, RouterProvider } from '@tanstack/react-router';
    export { AppShell } from './spa/src/components/AppShell';
    export { AIOptimizationGuidePage } from './spa/src/pages/AIOptimizationGuidePage';
    export { MCPGuidePage } from './spa/src/pages/MCPGuidePage';
    export { HomePage } from './spa/src/pages/HomePage';
    export { I18nProvider, useI18n, LOCALE_LABELS } from './spa/src/i18n';
    export { PUBLIC_PAGE_PATHS, HTML_LANG } from './spa/src/seoMeta';
  ` },
  bundle: true, format: "esm", platform: "node", write: false, jsx: "automatic",
  plugins: [{ name: "seo-navigation-adapters", setup(builder) {
    builder.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(adapters, path) ? { path, namespace: "seo-navigation" } : undefined);
    builder.onLoad({ filter: /.*/, namespace: "seo-navigation" }, ({ path }) => ({ contents: adapters[path] }));
    builder.onResolve({ filter: /^(?:react(?:-dom)?(?:\/|$)|@tanstack\/|lucide-react$)/ }, ({ path }) => ({ path: pathToFileURL(require.resolve(path)).href, external: true }));
  } }],
});
const { createElement, act, StrictMode, createRoot, QueryClient, QueryClientProvider,
  createRouter, createRootRoute, createRoute, createMemoryHistory, RouterProvider,
  AppShell, AIOptimizationGuidePage, MCPGuidePage, HomePage, I18nProvider, useI18n, LOCALE_LABELS, PUBLIC_PAGE_PATHS, HTML_LANG } =
  await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
stop();
let localeControl;
function Page() {
  localeControl = useI18n();
  return createElement("h1", { id: "page-language" }, localeControl.t.home.title);
}
function Home() {
  localeControl = useI18n();
  return createElement(HomePage);
}
function AssistantGuide() {
  localeControl = useI18n();
  return createElement(AIOptimizationGuidePage);
}
function MCPGuide() {
  localeControl = useI18n();
  return createElement(MCPGuidePage);
}
const rootRoute = createRootRoute({ component: AppShell, notFoundComponent: Page });
const paths = [...Object.values(PUBLIC_PAGE_PATHS), "/login", "/editor", "/repositories/$id", "/share/$token"];
const pageComponents = { "/": Home, [PUBLIC_PAGE_PATHS.aiGuide]: AssistantGuide, [PUBLIC_PAGE_PATHS.mcpGuide]: MCPGuide };
const routes = paths.map((path) => createRoute({ getParentRoute: () => rootRoute, path, component: pageComponents[path] ?? Page }));
const history = createMemoryHistory({ initialEntries: ["/?lang=en"] });
const router = createRouter({ routeTree: rootRoute.addChildren(routes), history, isServer: false, defaultPendingMinMs: 0 });
const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
const shell = readFileSync(new URL("../spa/index.html", import.meta.url), "utf8");
const initial = await (await worker.fetch(new Request("https://koinote.app/?lang=en"), {
  BACKEND_URL: "https://backend.example", ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
})).text();
document.head.innerHTML = parseHTML(initial).document.head.innerHTML;
let root = createRoot(document.getElementById("root"));
let checks = 0;

async function navigate(href) {
  // 不提前改 window.location，确保实现使用 router 已提交的地址。
  await act(async () => { await router.navigate({ href }); });
  window.location = new URL(router.state.location.href, "https://koinote.app");
}
async function chooseLanguage(locale) {
  const trigger = document.querySelector(`button[aria-label="${localeControl.t.common.language}"]`);
  assert.ok(trigger, "语言菜单入口存在");
  await act(async () => trigger.click());
  const option = [...document.querySelectorAll("button")].find((button) => button.textContent === LOCALE_LABELS[locale]);
  assert.ok(option, "语言选项存在");
  await act(async () => option.click());
  window.location = new URL(router.state.location.href, "https://koinote.app");
}
async function renderApp() {
  await act(async () => {
    await router.load();
    root.render(createElement(StrictMode, null,
      createElement(I18nProvider, null, createElement(QueryClientProvider, { client }, createElement(RouterProvider, { router })))));
  });
}
function checkLinks(path, locale = null) {
  const base = `https://koinote.app${path}`;
  const canonical = locale ? `${base}?lang=${locale}` : base;
  const links = [...document.querySelectorAll('link[rel="canonical"]')];
  assert.deepEqual(links.map((link) => link.href), [canonical]);
  const alternates = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];
  assert.equal(alternates.length, 5, `${path} 应有完整且唯一的语言组`);
  const values = Object.fromEntries(alternates.map((link) => [link.getAttribute("hreflang"), link.href]));
  assert.deepEqual(values, {
    ...Object.fromEntries(Object.entries(HTML_LANG).map(([key, value]) => [value, `${base}?lang=${key}`])),
    "x-default": base,
  });
  assert.equal(document.querySelector('meta[property="og:url"]').content, canonical);
  if (locale) {
    assert.equal(localeControl.locale, locale, "正文语言跟随显式语言 URL");
    assert.equal(document.documentElement.lang, HTML_LANG[locale]);
  }
  const faqPage = { "/": "home", "/docs/mcp": "mcpGuide", "/docs/ai-assistant": "aiGuide" }[path];
  assertPublicFaq(document, faqPage && localeControl.t[faqPage].faqs);
  if (faqPage) {
    const links = [...document.querySelectorAll('main a[href^="/pricing"]')];
    assert.ok(links.length);
    for (const link of links) assert.equal(link.getAttribute("href"), locale ? `/pricing?lang=${locale}` : "/pricing");
  }
  if (path === PUBLIC_PAGE_PATHS.aiGuide) {
    const guide = localeControl.t.aiGuide;
    assert.equal(document.querySelector("main h1").textContent, guide.title);
    assert.ok([...document.querySelectorAll('main a[href^="/pricing"]')].some((link) => link.textContent === guide.pricingCta));
  } else if (path !== PUBLIC_PAGE_PATHS.mcpGuide) {
    assert.equal(document.querySelector("main h1").textContent, localeControl.t.home.title);
  }
  checks++;
}

try {
  await renderApp();
  checkLinks("/", "en");
  await navigate("/pricing?lang=zh&utm_source=nav#plans");
  checkLinks("/pricing", "zh");
  await navigate("/docs");
  checkLinks("/docs");
  await navigate("/docs/mcp?lang=ja");
  checkLinks("/docs/mcp", "ja");
  await navigate(PUBLIC_PAGE_PATHS.aiGuide);
  checkLinks(PUBLIC_PAGE_PATHS.aiGuide);
  for (const path of ["/editor", "/login", "/repositories/7?file=README.md", "/share/example"]) {
    await navigate(path);
    assertPublicFaq(document);
    assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 0, `${path} 清除上一公开页的语言组`);
    if (path === "/editor" || path === "/login") assert.equal(document.querySelector('link[rel="canonical"]'), null);
    else assert.equal(document.querySelector('link[rel="canonical"]').href, `https://koinote.app${path.split("?")[0]}`);
    await navigate("/repositories?lang=fr&q=writing");
    checkLinks("/repositories", "fr");
  }
  for (const path of Object.values(PUBLIC_PAGE_PATHS)) {
    for (const lang of [null, ...Object.keys(HTML_LANG)]) {
      await navigate(path + (lang ? `?lang=${lang}&utm_source=test` : "?lang=de"));
      checkLinks(path, lang);
    }
  }
  assert.equal(storage.get("koinote-locale"), "ja", "导航显式语言不能覆盖保存的偏好");
  for (const lang of ["", "de"]) {
    await navigate(`/docs?lang=${lang}`);
    checkLinks("/docs");
    assert.equal(localeControl.locale, "ja", "空或不支持的 lang 保留当前语言");
  }
  await navigate("/Pricing/?lang=fr");
  checkLinks("/pricing", "fr");
  await navigate("/definitely-missing");
  assert.equal(document.querySelector('link[rel="canonical"]'), null, "未知页清理旧 canonical");
  assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 0);

  await navigate("/pricing?lang=en&utm_source=menu#plans");
  for (const lang of Object.keys(HTML_LANG)) {
    const length = history.length;
    await chooseLanguage(lang);
    checkLinks("/pricing", lang);
    assert.equal(history.length, length, "语言菜单替换当前历史项");
    assert.equal(window.location.searchParams.get("utm_source"), "menu");
    assert.equal(window.location.hash, "#plans");
    assert.equal(storage.get("koinote-locale"), lang, "主动选择保存偏好");
  }
  // 重挂载 provider 模拟刷新，初始语言从更新后的 URL 恢复。
  await act(async () => root.unmount());
  root = createRoot(document.getElementById("root"));
  await renderApp();
  checkLinks("/pricing", "ja");

  await navigate("/docs?lang=fr");
  await navigate("/docs/mcp?lang=zh");
  await act(async () => history.back());
  checkLinks("/docs", "fr");
  await act(async () => history.forward());
  checkLinks("/docs/mcp", "zh");
  assert.equal(storage.get("koinote-locale"), "ja", "历史语言同步不写偏好");
  await navigate("/docs");
  checkLinks("/docs");
  assert.equal(localeControl.locale, "zh", "无参数导航延续会话语言");
  await chooseLanguage("en");
  checkLinks("/docs");
  assert.equal(localeControl.locale, "en");
  assert.equal(window.location.searchParams.has("lang"), false, "x-default 菜单选择保留无语言 URL");

  // 从应用外壳首次挂载时没有公开标签，导航后应补全。
  await navigate("/login?lang=fr");
  await act(async () => root.unmount());
  document.head.innerHTML = parseHTML(shell).document.head.innerHTML;
  root = createRoot(document.getElementById("root"));
  await renderApp();
  assert.equal(document.querySelector('link[rel="canonical"]'), null);
  assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 0);
  await navigate("/?lang=zh");
  checkLinks("/", "zh");
  assert.equal(storage.get("koinote-locale"), "en");
  console.log(`SEO navigation checks passed (${checks} public-page head checks, language menu, refresh, back/forward and saved preference)`);
} finally {
  await act(async () => root.unmount());
  client.clear();
}
