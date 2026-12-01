import { LOCALES, type Locale, type Messages } from "./i18n/types";
import {
  HTML_LANG,
  PAGE_STRUCTURED_DATA_ID,
  PUBLIC_PAGE_PATHS,
  aiAssistantStructuredData,
} from "./seoMeta";

/** 补齐从文档中心等页面进入助手时的元数据，离开时清理本页拥有的节点。 */
export function syncAIAssistantMeta(
  target: "aiGuide" | "aiCase",
  t: Messages,
  locale: Locale,
  canonical: string,
): () => void {
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
  const base = `${new URL(canonical).origin}${PUBLIC_PAGE_PATHS[target]}`;
  const alternates = [...LOCALES, "x-default" as const].map((language) => {
    const link = document.createElement("link");
    link.rel = "alternate";
    link.hreflang = language === "x-default" ? language : HTML_LANG[language];
    link.href = language === "x-default" ? base : `${base}?lang=${language}`;
    document.head.appendChild(link);
    return link;
  });
  const script = document.getElementById(PAGE_STRUCTURED_DATA_ID) ?? document.createElement("script");
  script.id = PAGE_STRUCTURED_DATA_ID;
  script.setAttribute("type", "application/ld+json");
  script.textContent = JSON.stringify(aiAssistantStructuredData(target, t, locale, canonical));
  document.head.appendChild(script);
  return () => {
    alternates.forEach((link) => link.remove());
    script.remove();
  };
}
