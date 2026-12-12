import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { parseHTML } from "linkedom";

// PublicFaqPage 的真实 DOM 行为：接管 Worker 首屏的 FAQPage、切语言重写、离页移除。
const require = createRequire(import.meta.url);
const { window } = parseHTML("<html><head></head><body><div id='root'></div></body></html>");
Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Node.js" }, configurable: true });
window.localStorage = { getItem: () => null, setItem() {} };
globalThis.__faqRoute = { pathname: "/faq", searchStr: "?lang=en" };

const adapters = {
  "../desktop/menu": "export const syncDesktopMenuLocale = async () => {};",
  "@tanstack/react-router": `import { createElement } from "react";
    export const useRouterState = ({ select }) => select({ location: globalThis.__faqRoute });
    export const Link = ({ to, search, children, ...props }) => {
      const current = Object.fromEntries(new URLSearchParams(globalThis.__faqRoute.searchStr));
      const query = new URLSearchParams(typeof search === "function" ? search(current) : search).toString();
      return createElement("a", { ...props, href: query ? to + "?" + query : to }, children);
    };`,
};
const bundle = await build({
  stdin: {
    contents: `export { createElement, act } from 'react';
      export { createRoot } from 'react-dom/client';
      export { PublicFaqPage } from './spa/src/pages/PublicFaqPage';
      export { I18nProvider, useI18n } from './spa/src/i18n';
      export { en } from './spa/src/i18n/en';
      export { zh } from './spa/src/i18n/zh';
      export { fr } from './spa/src/i18n/fr';
      export { ja } from './spa/src/i18n/ja';
      export { publicFaq, publicFaqEntries } from './spa/src/publicFaq';
      export { FAQ_STRUCTURED_DATA_ID, faqStructuredData } from './spa/src/seoMeta';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
  jsx: "automatic",
  plugins: [{
    name: "faq-test-adapters",
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(adapters, path) ? { path, namespace: "faq-adapter" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "faq-adapter" }, ({ path }) => ({ contents: adapters[path] }));
      builder.onResolve({ filter: /^react(?:-dom)?(?:\/|$)/ }, ({ path }) => ({ path: pathToFileURL(require.resolve(path)).href, external: true }));
    },
  }],
});
const {
  createElement, act, createRoot, PublicFaqPage, I18nProvider, useI18n,
  en, zh, fr, ja, publicFaq, publicFaqEntries, FAQ_STRUCTURED_DATA_ID, faqStructuredData,
} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
const messages = { en, zh, fr, ja };
const entriesFor = (locale) => publicFaqEntries(messages[locale]);
const faqScripts = () => document.querySelectorAll(`#${FAQ_STRUCTURED_DATA_ID}`);
const visibleFaq = () => [...document.querySelectorAll("#root h3")].map((heading) => ({
  question: heading.textContent,
  answer: heading.nextElementSibling?.textContent,
}));
let setLocale;
function LocaleControl() {
  setLocale = useI18n().setLocale;
  return null;
}

try {
  assert.equal(entriesFor("en").length, 13);
  document.head.innerHTML = `<script id="${FAQ_STRUCTURED_DATA_ID}" type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>`;
  const root = createRoot(document.getElementById("root"));
  await act(async () => root.render(createElement(
    I18nProvider,
    { initialLocale: "en" },
    createElement(LocaleControl),
    createElement(PublicFaqPage),
  )));

  assert.equal(faqScripts().length, 1, "接管 Worker 首屏的脚本而不是重复插入");
  assert.deepEqual(JSON.parse(faqScripts()[0].textContent), faqStructuredData(entriesFor("en")));
  assert.equal(document.querySelector("#root h1").textContent, publicFaq.en.title);
  assert.deepEqual(
    [...document.querySelectorAll("#root h2")].map((node) => node.textContent),
    [publicFaq.en.productGroup, publicFaq.en.billingGroup],
  );
  assert.deepEqual(visibleFaq(), entriesFor("en"));
  assert.ok(document.querySelector('#root a[href="/?lang=en"]'));
  assert.ok(document.querySelector('#root a[href="/pricing?lang=en"]'));

  globalThis.__faqRoute.searchStr = "?lang=fr";
  await act(async () => setLocale("fr"));
  assert.equal(faqScripts().length, 1, "切换语言后仍然只有一个 FAQPage");
  assert.deepEqual(JSON.parse(faqScripts()[0].textContent), faqStructuredData(entriesFor("fr")));
  assert.equal(document.querySelector("#root h1").textContent, publicFaq.fr.title);
  assert.deepEqual(
    [...document.querySelectorAll("#root h2")].map((node) => node.textContent),
    [publicFaq.fr.productGroup, publicFaq.fr.billingGroup],
  );
  assert.deepEqual(visibleFaq(), entriesFor("fr"));
  assert.ok(document.querySelector('#root a[href="/?lang=fr"]'));
  assert.ok(document.querySelector('#root a[href="/pricing?lang=fr"]'));

  await act(async () => root.unmount());
  assert.equal(document.getElementById(FAQ_STRUCTURED_DATA_ID), null, "离开 /faq 移除 FAQPage");
  console.log("/faq React: takeover, locale rewrite and unmount passed");
} finally {
  delete globalThis.__faqRoute;
}
