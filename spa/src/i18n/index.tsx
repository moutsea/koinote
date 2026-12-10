import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Locale, Messages } from "./types";
import { detectLocale, getLocaleMessages, loadLocaleMessages, LOCALE_STORAGE_KEY } from "./localeMessages";
import { syncDesktopMenuLocale } from "../desktop/menu";
// 与 Worker 首屏渲染的 <html lang> 一致（zh → zh-CN），JS 接管后不改写成另一个值
import { HTML_LANG } from "../seoMeta";

export { LOCALES, LOCALE_LABELS } from "./types";
export type { Locale, Messages } from "./types";

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** 路由显式语言只作用于当前会话，不覆盖用户主动保存的偏好。 */
  setRouteLocale: (l: Locale) => void;
  t: Messages;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [requestedLocale, setRouteLocale] = useState(() => initialLocale ?? detectLocale());
  const [current, setCurrent] = useState(() => {
    const messages = getLocaleMessages(requestedLocale);
    return messages ? { locale: requestedLocale, messages } : null;
  });

  const setLocale = useCallback((locale: Locale) => {
    setRouteLocale(locale);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // 用户主动切换仍可生效。
    }
  }, []);

  useEffect(() => {
    if (current?.locale === requestedLocale) return;
    let active = true;
    const ready = getLocaleMessages(requestedLocale);
    if (ready) {
      setCurrent({ locale: requestedLocale, messages: ready });
    } else {
      void loadLocaleMessages(requestedLocale)
        .then((messages) => {
          if (active) setCurrent({ locale: requestedLocale, messages });
        })
        .catch((error) => console.warn("Could not load language", error));
    }
    return () => { active = false; };
  }, [current?.locale, requestedLocale]);

  useEffect(() => {
    if (!current) return;
    document.documentElement.lang = HTML_LANG[current.locale];
    void syncDesktopMenuLocale(current.locale).catch((error) =>
      console.warn("Desktop menu locale sync failed", error),
    );
  }, [current]);

  const value = useMemo<I18nContextValue | null>(
    () => current && ({ locale: current.locale, setLocale, setRouteLocale, t: current.messages }),
    [current, setLocale],
  );

  return value ? <I18nContext.Provider value={value}>{children}</I18nContext.Provider> : null;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n 必须在 I18nProvider 内使用");
  return ctx;
}

// 简单占位符插值：interpolate("Hi, {name}", { name: "x" })
export function interpolate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}
