import { useEffect } from "react";
import { useI18n } from "../i18n";
import type { FaqEntry } from "../i18n/types";
import { FAQ_STRUCTURED_DATA_ID, faqStructuredData } from "../seoMeta";

/** 与 Worker 首屏使用同一份问答和实体生成器；离开页面时移除。 */
export function useFaqStructuredData(entries: FaqEntry[]) {
  useEffect(() => {
    const script = document.getElementById(FAQ_STRUCTURED_DATA_ID) ?? document.createElement("script");
    script.id = FAQ_STRUCTURED_DATA_ID;
    script.setAttribute("type", "application/ld+json");
    script.textContent = JSON.stringify(faqStructuredData(entries));
    document.head.appendChild(script);
    return () => script.remove();
  }, [entries]);
}

export function PublicFaq({ entries }: { entries: FaqEntry[] }) {
  const { t } = useI18n();
  useFaqStructuredData(entries);

  return (
    <section aria-label={t.aiGuide.faqTitle} className="space-y-5">
      <p className="font-semibold" style={{ color: "var(--ink-mid)" }}>{t.aiGuide.faqTitle}</p>
      {entries.map(({ question, answer }) => (
        <details key={question} open>
          <summary className="cursor-pointer">
            <h2 className="inline text-xl font-semibold">{question}</h2>
          </summary>
          <p className="mt-2 leading-7" style={{ color: "var(--ink-mid)" }}>{answer}</p>
        </details>
      ))}
    </section>
  );
}
