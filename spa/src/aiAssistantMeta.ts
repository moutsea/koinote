import type { Locale, Messages } from "./i18n/types";
import { PAGE_STRUCTURED_DATA_ID, aiAssistantStructuredData } from "./seoMeta";

/** 同步助手页面的面包屑，离开时清理该页的结构化数据。 */
export function syncAIAssistantStructuredData(
  target: "aiGuide" | "aiCase",
  t: Messages,
  locale: Locale,
  canonical: string,
): () => void {
  const script = document.getElementById(PAGE_STRUCTURED_DATA_ID) ?? document.createElement("script");
  script.id = PAGE_STRUCTURED_DATA_ID;
  script.setAttribute("type", "application/ld+json");
  script.textContent = JSON.stringify(aiAssistantStructuredData(target, t, locale, canonical));
  document.head.appendChild(script);
  return () => script.remove();
}
