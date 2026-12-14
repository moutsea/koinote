import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { parseHTML } from "linkedom";
import { assertPricingFaq } from "./_assert_public_faq.mjs";

const require = createRequire(import.meta.url);
const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Node.js" }, configurable: true });
window.location = { search: "?lang=en" };
window.localStorage = { getItem: () => null, setItem() {} };
let user = null;
let pendingRead;
let rejectRead = false;
const checkouts = [];
const opened = [];
let pricing = {
  billingEnabled: true, creditPurchaseEnabled: true,
  freeStorageQuotaBytes: 500 * 1024 ** 2, lifetimeStorageQuotaBytes: 10 * 1024 ** 3,
  prices: [{ amount: 749, currency: "usd" }, { amount: 5300, currency: "cny" }, { amount: 1099, currency: "eur" }, { amount: 1234, currency: "jpy" }],
  creditPacks: [{ code: "pack", credits: 1000, amount: 199, currency: "usd", prices: [{ amount: 199, currency: "usd" }, { amount: 900, currency: "jpy" }] }],
};
globalThis.__pricingTest = {
  user: () => user,
  read: () => pendingRead ?? (rejectRead ? Promise.reject(new Error("offline")) : Promise.resolve({ pricing: structuredClone(pricing) })),
  status: async () => ({ membership: { active: user?.membershipTier === "lifetime" } }),
  checkout: async (...args) => { checkouts.push(args); return { url: "https://checkout.example/test" }; },
  open: async url => opened.push(url),
};
const adapters = {
  "../api": `const test=globalThis.__pricingTest;
    export const getBillingPricing=test.read, getMembershipStatus=test.status;
    export const createMembershipCheckout=(currency)=>test.checkout('membership',currency);
    export const createAgentCreditsCheckout=(pack,currency)=>test.checkout('credits',pack,currency);
    export const AGENT_CREDITS_QUERY_KEY=['agent-credits'];
    export const confirmAgentCreditsCheckout=()=>{}, getAgentCredits=()=>{};
    export class ApiError extends Error {}`,
  "../auth": "export const useCurrentUser=globalThis.__pricingTest.user;",
  "../externalNavigation": "export const openMembershipCheckout=globalThis.__pricingTest.open;",
  "../desktop/menu": "export const syncDesktopMenuLocale=async()=>{};",
  "@tanstack/react-router": `import {createElement} from 'react';
    export const Link=({to,search,children,...props})=>createElement('a',{href:to,...props},children);
    export const useRouterState=({select})=>select({location:{pathname:'/pricing',searchStr:window.location.search}});`,
};
adapters["./api"] = adapters["../api"];
const bundle = await build({
  stdin: { contents: `export {createElement,act} from 'react'; export {createRoot} from 'react-dom/client';
    export {QueryClient,QueryClientProvider} from '@tanstack/react-query';
    export {PricingPage} from './spa/src/pages/PricingPage';
    export {I18nProvider,useI18n} from './spa/src/i18n';
    export {zh} from './spa/src/i18n/zh'; export {en} from './spa/src/i18n/en';
    export {fr} from './spa/src/i18n/fr'; export {ja} from './spa/src/i18n/ja';
    export {formatBillingPrice,BILLING_PRICING_DATA_ID} from './spa/src/billingCore';
    export {seedBillingPricing,billingPricingQuery} from './spa/src/billingPricingQuery';`, resolveDir: process.cwd() },
  bundle: true, format: "esm", platform: "node", write: false, jsx: "automatic",
  plugins: [{ name: "pricing-test-adapters", setup(builder) {
    builder.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(adapters, path) ? { path, namespace: "pricing-adapter" } : undefined);
    builder.onLoad({ filter: /.*/, namespace: "pricing-adapter" }, ({ path }) => ({ contents: adapters[path] }));
    builder.onResolve({ filter: /^(?:react(?:-dom)?(?:\/|$)|@tanstack\/react-query$|lucide-react$)/ }, ({ path }) => ({ path: pathToFileURL(require.resolve(path)).href, external: true }));
  }}],
});
const { createElement, act, createRoot, QueryClient, QueryClientProvider, PricingPage, I18nProvider, useI18n, zh, en, fr, ja, formatBillingPrice, BILLING_PRICING_DATA_ID, seedBillingPricing, billingPricingQuery } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);
const messages = { zh, en, fr, ja };
let setLocale;
function LocaleControl() {
  setLocale = useI18n().setLocale;
  return null;
}
let root, client;
async function mount(locale = "en", query = "", snapshot) {
  window.location.search = `?lang=${locale}${query}`;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  if (snapshot !== undefined) {
    const script = document.createElement("script");
    script.id = BILLING_PRICING_DATA_ID;
    script.type = "application/json";
    script.textContent = snapshot;
    document.head.append(script);
  }
  seedBillingPricing(client);
  root = createRoot(document.getElementById("root"));
  await act(async () => root.render(createElement(QueryClientProvider, { client },
    createElement(I18nProvider, null, createElement(LocaleControl), createElement(PricingPage)))));
}
async function unmount() {
  await act(async () => root.unmount());
  client.clear();
}
async function waitFor(predicate, message) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await act(async () => new Promise(resolve => setTimeout(resolve, 10)));
  }
  assert.fail(message);
}
const button = text => [...document.querySelectorAll("button")].find(element => element.textContent === text);
const content = () => document.getElementById("root").textContent;
function assertLifetimeActionContrast(element) {
  const label = element.textContent.trim();
  assert.ok(element.classList.contains("text-white"), label + " uses white text");
  assert.ok(element.classList.contains("bg-cinnabar-600"), label + " uses cinnabar-600 in both themes");
  assert.ok(element.classList.contains("hover:bg-cinnabar-700"), label + " darkens only the background on hover");
  assert.ok(!element.style.background && !element.style.backgroundColor, label + " has no inline override for the background");
}
const lifetimeBadges = messages => {
  const card = [...document.querySelectorAll("article")].find(element => element.textContent.includes(messages.pricing.lifetimeName));
  return [...(card?.querySelectorAll("span.rounded-full") ?? [])].map(span => span.textContent.trim());
};
async function selectCurrency(currency) {
  const select = document.querySelector("select");
  assert.ok(select);
  // Linkedom has a read-only select.value, while browsers provide a writable one.
  Object.defineProperty(select, "value", { value: currency, configurable: true });
  await act(async () => select.dispatchEvent(new window.Event("change", { bubbles: true })));
}
try {
  let resolveRead;
  pendingRead = new Promise(resolve => { resolveRead = resolve; });
  document.head.innerHTML = '<script id="koinote-faq-structured-data" type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>';
  await mount();
  assertPricingFaq(document, en.pricing.faqs);
  assert.equal(document.querySelectorAll("#koinote-faq-structured-data").length, 1, "接管 Worker 首屏的脚本而不是重复插入");
  assert.ok(content().includes(en.pricing.loading));
  assert.ok(content().includes(en.pricing.freeFeatures[1]));
  assert.ok(content().includes(en.pricing.faqs[0].answer), "FAQ remains readable during loading");
  await act(async () => resolveRead({ pricing }));
  pendingRead = undefined;
  await waitFor(() => content().includes("$7.49"), "price loaded");
  assert.equal(document.querySelectorAll("select").length, 1, "only one currency selector");
  const benefitDetails = [...document.querySelectorAll("article details")];
  assert.equal(benefitDetails.length, 2);
  assert.ok(benefitDetails.every(details => details.hasAttribute("open")), "both benefit lists are expanded");
  assert.deepEqual(lifetimeBadges(en), [en.pricing.recommendedBadge]);
  assertLifetimeActionContrast(document.querySelector('a[href^="/login?"]'));
  const upgrade = () => new URL(document.querySelector('a[href^="/login?"]').getAttribute("href"), "https://koinote.app");
  assert.equal(upgrade().searchParams.get("redirectTo"), "/pricing?lang=en&currency=usd");
  for (const [locale, currency] of [["zh", "cny"], ["fr", "eur"], ["ja", "jpy"], ["en", "usd"]]) {
    await act(async () => setLocale(locale));
    const source = pricing.prices.find(price => price.currency === currency);
    assert.ok(content().includes(formatBillingPrice(source.amount, currency, locale)), "locale controls default currency");
    assert.ok(content().includes(formatBillingPrice(0, currency, locale)));
    for (const faq of messages[locale].pricing.faqs) assert.ok(content().includes(faq.answer));
    assertPricingFaq(document, messages[locale].pricing.faqs);
  }
  await act(async () => setLocale("fr"));
  await selectCurrency("jpy");
  assert.equal(upgrade().searchParams.get("lang"), "fr");
  assert.equal(upgrade().searchParams.get("redirectTo"), "/pricing?lang=fr&currency=jpy");
  assert.ok(content().includes(formatBillingPrice(1234, "jpy", "fr")), "lifetime price follows the single selector");
  assert.ok(content().includes(formatBillingPrice(900, "jpy", "fr")), "credit pack price follows the single selector");
  await unmount();
  assert.equal(document.getElementById("koinote-faq-structured-data"), null, "离开定价页移除 FAQPage");

  let rejectRefresh;
  pendingRead = new Promise((_, reject) => { rejectRefresh = reject; });
  await mount("fr", "&currency=jpy", JSON.stringify(pricing));
  assert.equal(document.getElementById(BILLING_PRICING_DATA_ID), null, "the edge snapshot is consumed once");
  assert.equal(upgrade().searchParams.get("redirectTo"), "/pricing?lang=fr&currency=jpy");
  assert.ok(content().includes(fr.pricing.creditsTitle), "credit packs are present before the browser request completes");
  assert.ok(!content().includes(fr.pricing.loading));
  await act(async () => rejectRefresh(new Error("offline")));
  await waitFor(() => client.getQueryState(billingPricingQuery.queryKey)?.status === "error", "background request failed");
  assert.ok(!content().includes(fr.pricing.loadFailed), "a valid edge quote remains visible when the refresh fails");
  pendingRead = undefined;
  const newerJPY = 1357;
  pricing.prices.find(price => price.currency === "jpy").amount = newerJPY;
  await act(async () => client.invalidateQueries({ queryKey: billingPricingQuery.queryKey }));
  await waitFor(() => content().includes(formatBillingPrice(newerJPY, "jpy", "fr")), "fresh API quote replaces the snapshot");
  pricing.prices.find(price => price.currency === "jpy").amount = 1234;
  await unmount();

  user = { membershipTier: "free" };
  await mount("fr", "&currency=jpy");
  await waitFor(() => button(fr.membership.purchase)?.disabled === false, "purchase is enabled");
  assertLifetimeActionContrast(button(fr.membership.purchase));
  assert.ok(content().includes(formatBillingPrice(1234, "jpy", "fr")));
  await act(async () => button(fr.membership.purchase).click());
  await waitFor(() => opened.length === 1, "checkout opened");
  assert.deepEqual(checkouts[0], ["membership", "jpy"]);
  await unmount();

  pricing.billingEnabled = false;
  await mount();
  await waitFor(() => content().includes("$7.49"), "disabled billing keeps valid price");
  assert.equal(button(en.membership.purchase).disabled, true);
  assert.ok(content().includes(en.pricing.unavailable));
  await unmount();

  pricing.billingEnabled = true;
  user = { membershipTier: "lifetime" };
  await mount();
  await waitFor(() => document.querySelector('a[href="/settings"]') && document.querySelector("select"), "member management and prices loaded");
  assertLifetimeActionContrast(document.querySelector('a[href="/settings"]'));
  assert.deepEqual(lifetimeBadges(en), [en.membership.activeBadge]);
  assert.equal(button(en.membership.purchase), undefined);
  await selectCurrency("jpy");
  assert.ok(content().includes(formatBillingPrice(1234, "jpy", "en")), "lifetime price follows the single selector");
  assert.ok(content().includes(formatBillingPrice(900, "jpy", "en")), "credit pack price follows the single selector");
  await act(async () => button(en.pricing.buyCredits).click());
  await waitFor(() => checkouts.length === 2, "credits checkout");
  assert.deepEqual(checkouts[1], ["credits", "pack", "jpy"]);
  await unmount();

  user = { membershipTier: "free" };
  rejectRead = true;
  await mount("fr", "", "{broken");
  await waitFor(() => content().includes(fr.pricing.loadFailed), "error shown");
  assert.ok(content().includes(fr.pricing.freeFeatures[1]));
  assert.ok(content().includes(fr.pricing.faqs[0].answer));
  assert.equal(button(fr.membership.purchase).disabled, true);
  rejectRead = false;
  await act(async () => client.invalidateQueries({ queryKey: ["billing-pricing"] }));
  await waitFor(() => content().includes(formatBillingPrice(1099, "eur", "fr")), "error recovers to current price");
  assert.equal(button(fr.membership.purchase).disabled, false);
  await unmount();

  pricing.prices = [null, { amount: 0, currency: "usd" }];
  await mount();
  await waitFor(() => content().includes(en.pricing.loadFailed), "invalid price shown as unavailable");
  assert.equal(button(en.membership.purchase).disabled, true);
  assert.equal(document.querySelector("select"), null);
  await unmount();
  console.log("Pricing React: four locales, loading/error recovery, currency selection, membership and credits checkout passed");
} finally {
  if (root) await act(async () => root.unmount());
  client?.clear();
}
