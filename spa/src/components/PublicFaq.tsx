import { useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { useI18n } from "../i18n";
import type { FaqEntry } from "../i18n/types";
import { PaperCard } from "./Ink";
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

/**
 * 全站统一的问答折叠列表：原生 details，不执行脚本也能读到全部问答。
 * label 传 null 表示页面上已有分组标题；headingLevel 保持各页原有标题层级。
 */
export function PublicFaq({
  entries,
  label,
  headingLevel = 2,
}: {
  entries: FaqEntry[];
  label?: string | null;
  headingLevel?: 2 | 3;
}) {
  const { t } = useI18n();
  const visibleLabel = label === undefined ? t.aiGuide.faqTitle : label;
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const questionClass = headingLevel === 3 ? "text-lg font-semibold" : "text-xl font-semibold";

  return (
    <section aria-label={visibleLabel ?? t.aiGuide.faqTitle} data-public-faq="">
      {visibleLabel && <p className="font-semibold" style={{ color: "var(--ink-mid)" }}>{visibleLabel}</p>}
      <PaperCard className={`divide-y${visibleLabel ? " mt-4" : ""}`}>
        {entries.map(({ question, answer }, index) => (
          <details key={question} open={index === 0} className="group px-5 py-4 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <Heading className={`text-left ${questionClass}`} style={{ color: "var(--ink-black)" }}>
                {question}
              </Heading>
              <ChevronDown
                aria-hidden="true"
                className="ml-auto h-5 w-5 shrink-0 transition-transform group-open:rotate-180"
                style={{ color: "var(--ink-mid)" }}
              />
            </summary>
            <p className="mt-2 text-sm leading-7" style={{ color: "var(--ink-mid)" }}>{answer}</p>
          </details>
        ))}
      </PaperCard>
    </section>
  );
}
