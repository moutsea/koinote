import assert from "node:assert/strict";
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
  AppShell, HomePage, I18nProvider, useI18n, LOCALE_LABELS, PUBLIC_PAGE_PATHS, HTML_LANG } =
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
const rootRoute = createRootRoute({ component: AppShell });
const paths = [...Object.values(PUBLIC_PAGE_PATHS), "/login", "/editor", "/repositories/$id", "/share/$token"];
const routes = paths.map((path) => createRoute({ getParentRoute: () => rootRoute, path, component: path === "/" ? Home : Page }));
const history = createMemoryHistory({ initialEntries: ["/?lang=en"] });
const router = createRouter({ routeTree: rootRoute.addChildren(routes), history, isServer: false, defaultPendingMinMs: 0 });
const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
const shell = readFileSync(new URL("../spa/index.html", import.meta.url), "utf8");
const initial = await (await worker.fetch(new Request("https://koinote.app/?lang=en"), {
  BACKEND_URL: "https://backend.example", ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
})).text();
document.head.innerHTML = parseHTML(initial).document.head.innerHTML;
const root = createRoot(document.getElementById("root"));
let checks = 0;

async function navigate(href) {
  // 不提前改 window.location，确保实现使用 router 已提交的地址。
  await act(async () => { await router.navigate({ href }); });
  window.location = new URL(router.state.location.href, "https://koinote.app");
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
  checks++;
}

try {
  await router.load();
  await act(async () => root.render(createElement(StrictMode, null,
    createElement(I18nProvider, null, createElement(QueryClientProvider, { client }, createElement(RouterProvider, { router }))))));
  checkLinks("/", "en");
  await navigate("/pricing?lang=zh&utm_source=nav#plans");
  checkLinks("/pricing", "zh");
  await navigate("/docs");
  checkLinks("/docs");
  await navigate("/docs/mcp?lang=ja");
  checkLinks("/docs/mcp", "ja");
  for (const path of ["/editor", "/login", "/repositories/7?file=README.md", "/share/example"]) {
    await navigate(path);
    assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 0, `${path} 清除上一公开页的语言组`);
    await navigate("/repositories?lang=fr&q=writing");
    checkLinks("/repositories", "fr");
  }
  for (const path of Object.values(PUBLIC_PAGE_PATHS)) {
    for (const lang of [null, ...Object.keys(HTML_LANG)]) {
      await navigate(path + (lang ? `?lang=${lang}&utm_source=test` : "?lang=de"));
      checkLinks(path, lang);
    }
  }
  console.log(`SEO navigation checks passed (${checks} public-page head checks, actual AppShell and router)`);
} finally {
  await act(async () => root.unmount());
  client.clear();
}
