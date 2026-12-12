import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { InkClouds, PaperCard } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { useFaqStructuredData } from "../components/PublicFaq";
import { useI18n } from "../i18n";
import type { FaqEntry } from "../i18n/types";
import { publicFaq, publicFaqEntries } from "../publicFaq";
import { keepPublicLocale } from "../seoMeta";

const LINK_CLASS = "underline decoration-cinnabar-400 underline-offset-4";

function FaqGroup({
  title,
  entries,
  backTo,
  backLabel,
}: {
  title: string;
  entries: FaqEntry[];
  backTo: "/" | "/pricing";
  backLabel: string;
}) {
  return (
    <section className="mt-12">
      <h2 className="kn-heading-cn text-2xl font-bold" style={{ color: "var(--ink-black)" }}>
        {title}
      </h2>
      <PaperCard className="mt-5 divide-y">
        {entries.map(({ question, answer }) => (
          <article key={question} className="px-5 py-5 sm:px-6">
            <h3 className="text-lg font-semibold" style={{ color: "var(--ink-black)" }}>
              {question}
            </h3>
            <p className="mt-2 leading-7" style={{ color: "var(--ink-mid)" }}>
              {answer}
            </p>
          </article>
        ))}
      </PaperCard>
      <p className="mt-4 text-sm">
        <Link to={backTo} search={keepPublicLocale} className={LINK_CLASS} style={{ color: "var(--ink-mid)" }}>
          {backLabel} →
        </Link>
      </p>
    </section>
  );
}

export function PublicFaqPage() {
  const { t, locale } = useI18n();
  const copy = publicFaq[locale];
  const entries = useMemo(() => publicFaqEntries(t), [t]);
  useFaqStructuredData(entries);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-14 sm:py-20">
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-5xl" style={{ color: "var(--ink-black)" }}>
            {copy.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7" style={{ color: "var(--ink-mid)" }}>
            {copy.intro}
          </p>
        </header>

        <div className="mx-auto max-w-3xl">
          <FaqGroup
            title={copy.productGroup}
            entries={t.home.faqs}
            backTo="/"
            backLabel={t.footer.home}
          />
          <FaqGroup
            title={copy.billingGroup}
            entries={t.pricing.faqs}
            backTo="/pricing"
            backLabel={t.footer.pricing}
          />
        </div>
      </PageContainer>
    </div>
  );
}
