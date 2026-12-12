import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { InkClouds, PaperCard } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { LOCALES, useI18n } from "../i18n";
import {
  COMPARE_CHECKED_AT,
  COMPARE_DIMENSIONS,
  PUBLIC_COMPARE_IDS,
  publicCompare,
  publicComparePath,
  type CompareCell,
  type CompareDetailCopy,
  type PublicCompareId,
} from "../publicCompare";
import {
  PAGE_STRUCTURED_DATA_ID,
  PUBLIC_PAGE_PATHS,
  compareStructuredData,
  keepPublicLocale,
} from "../seoMeta";

type CompareTarget = "compare" | PublicCompareId;

/** 与 Worker 首屏一致的面包屑；离开时移除，避免 SPA 导航把旧 JSON-LD 留在新页面。 */
function useCompareStructuredData(target: CompareTarget) {
  const { t, locale } = useI18n();
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  useEffect(() => {
    const requested = new URLSearchParams(searchStr).get("lang");
    const lang = LOCALES.find((value) => value === requested);
    const canonical = `${window.location.origin}${PUBLIC_PAGE_PATHS[target]}${lang ? `?lang=${lang}` : ""}`;
    const script = document.getElementById(PAGE_STRUCTURED_DATA_ID) ?? document.createElement("script");
    script.id = PAGE_STRUCTURED_DATA_ID;
    script.setAttribute("type", "application/ld+json");
    script.textContent = JSON.stringify(compareStructuredData(target, t, locale, canonical));
    if (!script.isConnected) document.head.appendChild(script);
    return () => script.remove();
  }, [target, t, locale, searchStr]);
}

function CompareCellContent({ cell, checkedLabel }: { cell: CompareCell; checkedLabel: string }) {
  return (
    <p className="leading-6">
      {cell.text}
      {cell.link && (
        <>
          {" "}
          <Link
            to={cell.link.path}
            search={keepPublicLocale}
            className="underline decoration-cinnabar-400 underline-offset-4"
          >
            {cell.link.label}
          </Link>
        </>
      )}
      {cell.source && (
        <>
          {" "}
          <a
            href={cell.source.url}
            target="_blank"
            rel="nofollow noopener"
            className="underline decoration-cinnabar-400 underline-offset-4"
          >
            {cell.source.label}
          </a>
          {` · ${checkedLabel} ${COMPARE_CHECKED_AT}`}
        </>
      )}
    </p>
  );
}

function CompareTable({ copy, competitorName }: { copy: CompareDetailCopy; competitorName: string }) {
  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <caption className="pb-3 text-left font-semibold" style={{ color: "var(--ink-black)" }}>
          {copy.tableCaption}
        </caption>
        <thead>
          <tr style={{ background: "var(--ink-wash)" }}>
            {[copy.columns.dimension, copy.columns.koinote, competitorName].map((label) => (
              <th
                key={label}
                scope="col"
                className="border px-3 py-2 font-semibold"
                style={{ borderColor: "var(--ink-line)", color: "var(--ink-black)" }}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARE_DIMENSIONS.map((dimension) => {
            const row = copy.rows[dimension];
            return (
              <tr key={dimension}>
                <th
                  scope="row"
                  className="w-32 border px-3 py-3 align-top font-semibold"
                  style={{ borderColor: "var(--ink-line)", color: "var(--ink-black)" }}
                >
                  {row.label}
                </th>
                <td className="border px-3 py-3 align-top" style={{ borderColor: "var(--ink-line)", color: "var(--ink-mid)" }}>
                  <CompareCellContent cell={row.koinote} checkedLabel={copy.checkedLabel} />
                </td>
                <td className="border px-3 py-3 align-top" style={{ borderColor: "var(--ink-line)", color: "var(--ink-mid)" }}>
                  <CompareCellContent cell={row.competitor} checkedLabel={copy.checkedLabel} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function KoinoteLinks() {
  const { locale } = useI18n();
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {publicCompare[locale].index.koinoteLinks.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          search={keepPublicLocale}
          className="rounded-full border px-4 py-2 text-sm font-semibold transition hover:bg-[var(--ink-wash)]"
          style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export function PublicComparePage() {
  const { locale } = useI18n();
  const copy = publicCompare[locale].index;
  useCompareStructuredData("compare");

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

        <div className="mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-3">
          {PUBLIC_COMPARE_IDS.map((id) => {
            const item = copy.items[id];
            return (
              <PaperCard key={id} hover className="flex flex-col p-6">
                <h2 className="text-xl font-bold" style={{ color: "var(--ink-black)" }}>
                  {item.name}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>
                  {item.summary}
                </p>
                <Link
                  to={publicComparePath(id)}
                  search={keepPublicLocale}
                  className="mt-5 text-sm underline decoration-cinnabar-400 underline-offset-4"
                  style={{ color: "var(--ink-strong)" }}
                >
                  {item.cta}
                </Link>
              </PaperCard>
            );
          })}
        </div>

        <div className="mx-auto mt-10 max-w-3xl text-center">
          <KoinoteLinks />
          <p className="mt-8 text-sm" style={{ color: "var(--ink-faint)" }}>
            {copy.footer}
          </p>
        </div>
      </PageContainer>
    </div>
  );
}

function CompareDetailPage({ id }: { id: PublicCompareId }) {
  const { locale } = useI18n();
  const index = publicCompare[locale].index;
  const copy = publicCompare[locale].pages[id];
  useCompareStructuredData(id);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-14 sm:py-20">
        <article className="mx-auto max-w-5xl">
          <h1 className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--ink-black)" }}>
            {copy.title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-7" style={{ color: "var(--ink-strong)" }}>
            {copy.intro}
          </p>

          <CompareTable copy={copy} competitorName={index.items[id].name} />
          <KoinoteLinks />
          <p className="mt-8 text-sm leading-6" style={{ color: "var(--ink-faint)" }}>
            {copy.note}
          </p>
          <p className="mt-6 text-sm">
            <Link
              to="/compare"
              search={keepPublicLocale}
              className="underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-mid)" }}
            >
              {copy.back}
            </Link>
          </p>
        </article>
      </PageContainer>
    </div>
  );
}

export const NotionComparePage = () => <CompareDetailPage id="notion" />;
export const ObsidianComparePage = () => <CompareDetailPage id="obsidian" />;
export const LogseqComparePage = () => <CompareDetailPage id="logseq" />;
