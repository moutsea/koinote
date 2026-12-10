import { LOCALES, type Locale, type Messages } from "./types";

export const LOCALE_STORAGE_KEY = "koinote-locale";

const loaders: Record<Locale, () => Promise<Messages>> = {
  en: () => import("./en").then(({ en }) => en),
  zh: () => import("./zh").then(({ zh }) => zh),
  fr: () => import("./fr").then(({ fr }) => fr),
  ja: () => import("./ja").then(({ ja }) => ja),
};

const loaded: Partial<Record<Locale, Messages>> = {};
const loading: Partial<Record<Locale, Promise<Messages>>> = {};

export function detectLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const requested = new URLSearchParams(window.location.search).get("lang");
  const explicit = LOCALES.find((locale) => locale === requested);
  if (explicit) return explicit;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    const preferred = LOCALES.find((locale) => locale === stored);
    if (preferred) return preferred;
  } catch {
    // Storage can be unavailable. Keep the browser language fallback.
  }
  const browser = window.navigator.language.toLowerCase().split("-")[0];
  return LOCALES.find((locale) => locale === browser) ?? "en";
}

export function getLocaleMessages(locale: Locale) {
  return loaded[locale];
}

export function loadLocaleMessages(locale: Locale): Promise<Messages> {
  const existing = loaded[locale];
  if (existing) return Promise.resolve(existing);
  return loading[locale] ??= loaders[locale]().then((messages) => {
    loaded[locale] = messages;
    return messages;
  }).finally(() => {
    delete loading[locale];
  });
}
