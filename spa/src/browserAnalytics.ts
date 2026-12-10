import type { BrowserGrowthAction } from "./browserGrowthActions";
import { attributionLandingPath } from "./registrationAttribution";
import { isDesktopRuntime } from "./desktop/runtime";

const storageKey = "koinote_browser_first_touch_v1";
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const hostPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

type FirstTouch = {
  sessionId: string;
  referrerHost: string;
  landingPath: string;
  firstSeenAt: string;
};

function cleanHost(host: string): string {
  host = host.toLowerCase().replace(/\.$/, "");
  return host.length <= 253 && hostPattern.test(host) && !/^[\d.]+$/.test(host) ? host : "";
}

function readFirstTouch(): FirstTouch | undefined {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw || raw.length > 1024) return;
    // A same-origin window.open initially copies the opener's sessionStorage.
    // Give that new tab its own first touch, then preserve it across its reloads
    // and later document navigations even while window.opener remains present.
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type === "navigate" && window.opener) {
      try {
        if (window.opener.sessionStorage.getItem(storageKey) === raw) return;
      } catch { /* Cross-origin openers cannot share this origin's storage. */ }
    }
    const value = JSON.parse(raw);
    if (!value || !idPattern.test(value.sessionId) || typeof value.referrerHost !== "string" ||
        typeof value.landingPath !== "string" || typeof value.firstSeenAt !== "string") return;
    const at = Date.parse(value.firstSeenAt);
    if (!Number.isFinite(at) || at < Date.UTC(2020, 0, 1) || at > Date.now() + 300_000 ||
        attributionLandingPath(value.landingPath) !== value.landingPath ||
        cleanHost(value.referrerHost) !== value.referrerHost) return;
    return { sessionId: value.sessionId, referrerHost: value.referrerHost,
      landingPath: value.landingPath, firstSeenAt: value.firstSeenAt };
  } catch { return; }
}

function captureFirstTouch(path: string): FirstTouch {
  const stored = readFirstTouch();
  if (stored) return stored;
  let referrerHost = "";
  try {
    const referrer = new URL(document.referrer);
    if (referrer.protocol === "https:" || referrer.protocol === "http:") referrerHost = cleanHost(referrer.hostname);
  } catch { /* Empty or withheld referrers belong to the unknown source group. */ }
  const first = { sessionId: crypto.randomUUID(), referrerHost, landingPath: path, firstSeenAt: new Date().toISOString() };
  try { sessionStorage.setItem(storageKey, JSON.stringify(first)); } catch { /* Retain in memory for this document. */ }
  return first;
}

// One read/write transaction serializes first visits across tabs. Missing storage
// produces PV with an explicit missing UV identifier, never a fresh fake visitor.
function browserIdentifier(): Promise<string | undefined> {
  return new Promise((resolve) => {
    let finished = false;
    let database: IDBDatabase | undefined;
    const finish = (id?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      database?.close();
      resolve(id);
    };
    const timeout = setTimeout(() => finish(), 1500);
    try {
      const request = indexedDB.open("koinote_browser_analytics", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("identity");
      request.onerror = () => finish();
      request.onblocked = () => finish();
      request.onsuccess = () => {
        database = request.result;
        if (finished) { database.close(); return; }
        database.onversionchange = () => database?.close();
        try {
          const transaction = database.transaction("identity", "readwrite");
          const store = transaction.objectStore("identity");
          const read = store.get("browser");
          let id: string | undefined;
          read.onsuccess = () => {
            if (finished) { transaction.abort(); return; }
            id = typeof read.result === "string" && idPattern.test(read.result) ? read.result : crypto.randomUUID();
            if (id !== read.result) store.put(id, "browser");
          };
          transaction.oncomplete = () => finish(id);
          transaction.onabort = () => finish();
          transaction.onerror = () => finish();
        } catch { finish(); }
      };
    } catch { finish(); }
  });
}

let firstTouch: FirstTouch | undefined;
let identifier: Promise<string | undefined> | undefined;
let lastPath: string | undefined;
let notFoundPath: string | undefined;
let started = false;

function pageviewPath(pathname: string): string | undefined {
  return pathname === notFoundPath ? undefined : attributionLandingPath(pathname);
}

export function startBrowserAnalytics(): void {
  if (started || isDesktopRuntime() || !["https:", "http:"].includes(location.protocol) || !globalThis.crypto?.randomUUID) return;
  started = true;
  // The Worker serves the SPA on a 404. Later paths in this document can still be valid.
  if (document.documentElement.hasAttribute("data-page-not-found")) notFoundPath = location.pathname;
  const path = pageviewPath(location.pathname);
  try { if (path) firstTouch = captureFirstTouch(path); } catch { /* Browser restrictions are best effort. */ }
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      lastPath = undefined;
      recordBrowserPageview(location.pathname);
    }
  });
}

/** Called once for each resolved pathname change. Hash/query edits do not add PV. */
export function recordBrowserPageview(pathname: string): void {
  if (isDesktopRuntime() || !["https:", "http:"].includes(location.protocol) || !globalThis.crypto?.randomUUID) return;
  if (pathname === lastPath) return;
  lastPath = pathname;
  const path = pageviewPath(pathname);
  if (!path) return;
  try {
    firstTouch ??= captureFirstTouch(path);
    identifier ??= browserIdentifier();
    const { referrerHost, landingPath, firstSeenAt } = firstTouch;
    const eventId = crypto.randomUUID();
    void identifier.then((browserId) => postBrowserEvent({
      eventId, browserId, path, landingPath, referrerHost, firstSeenAt, ruleVersion: 1,
    })).catch(() => undefined);
  } catch { /* Analytics must not interrupt navigation or editing. */ }
}

// Actions are unlinked totals. The masked route validates the source and is
// discarded on the server. No browser ID, first-touch data or session is sent.
export function recordBrowserGrowthAction(action: BrowserGrowthAction): void {
  if (!started) return;
  try {
    const path = pageviewPath(location.pathname);
    if (path) void postBrowserEvent({ action, path, eventId: crypto.randomUUID(), ruleVersion: 1 }).catch(() => undefined);
  } catch { /* Metrics must not interrupt the action. */ }
}

function postBrowserEvent(payload: Record<string, unknown>) {
  return fetch("/api/analytics/pageviews", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
    redirect: "error", keepalive: true, signal: AbortSignal.timeout(3000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
