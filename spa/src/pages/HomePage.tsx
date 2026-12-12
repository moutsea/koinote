import { recordBrowserGrowthAction } from "../browserAnalytics";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bot,
  Clock3,
  FolderOpen,
  ImageIcon,
  KeyRound,
  Sparkles,
  Download,
  FileText,
  ShieldCheck,
  Share2,
} from "lucide-react";
import { useCurrentUser } from "../auth";
import { LOCALES, useI18n } from "../i18n";
import { PageContainer } from "../components/PageContainer";
import { PublicFaq, useFaqStructuredData } from "../components/PublicFaq";
import { InkSeal, InkClouds, ScrollRod, PaperCard } from "../components/Ink";
import { desktopDownloadHref } from "../desktopDownload";
import { authEntryHref } from "../loginRedirect";
import { PUBLIC_TEMPLATE_IDS, publicTemplatePath, templateGallery } from "../publicTemplates";
import { publicCompare } from "../publicCompare";
import { publicFaq } from "../publicFaq";
import { HOME_MCP_AGENTS, HOME_STATS_DATA_ID, HOME_STATS_PATH, homeCountItems, parseHomeStats, type HomeStats } from "../homeTrust";
import {
  HTML_LANG,
  PAGE_STRUCTURED_DATA_ID,
  SITE_OG_IMAGE_PATH,
  homeStructuredData,
  keepPublicLocale,
  publicPageMeta,
} from "../seoMeta";

// 图标与文案一一对应，文案按语言从 t.home.features 取。
const FEATURE_ICONS = [FileText, Bot, FolderOpen, ImageIcon, Download, Share2];
const MCP_STEP_ICONS = [KeyRound, ShieldCheck, Clock3];

function initialHomeStats(): HomeStats | undefined {
  const snapshot = document.getElementById(HOME_STATS_DATA_ID);
  if (!snapshot?.textContent) return undefined;
  try {
    return parseHomeStats(JSON.parse(snapshot.textContent));
  } catch {
    return undefined;
  }
}

export function HomePage() {
  const user = useCurrentUser();
  const { t, locale } = useI18n();
  const gallery = templateGallery[locale];
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  const [stats, setStats] = useState(initialHomeStats);
  const counts = homeCountItems(stats ?? {}, t.home.counts, locale);

  // The Worker snapshot is for the initial render. A later visit fetches current stats.
  useEffect(() => {
    document.getElementById(HOME_STATS_DATA_ID)?.remove();
  }, []);

  useEffect(() => {
    if (stats !== undefined) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    void fetch(HOME_STATS_PATH, { credentials: "omit", signal: controller.signal })
      .then(async (response) => response.ok ? parseHomeStats(await response.json()) : {})
      .catch(() => ({}))
      .then((result) => {
        if (!controller.signal.aborted) setStats(result);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [stats]);
  useFaqStructuredData(t.home.faqs);

  // 首页进入和切换语言时同步 Worker 首屏的社交信息与实体，离开时归还原来的 head。
  useEffect(() => {
    const meta = publicPageMeta("home", t, locale);
    const origin = window.location.origin;
    const requested = new URLSearchParams(searchStr).get("lang");
    const lang = LOCALES.find((value) => value === requested);
    const url = `${origin}/${lang ? `?lang=${lang}` : ""}`;
    const tags = [
      ["property", "og:type", "website"],
      ["property", "og:site_name", "Koinote"],
      ["property", "og:locale", HTML_LANG[locale].replace("-", "_")],
      ["property", "og:title", meta.title],
      ["property", "og:description", meta.description],
      ["property", "og:url", url],
      ["property", "og:image", `${origin}${SITE_OG_IMAGE_PATH}`],
      ["name", "twitter:card", "summary_large_image"],
      ["name", "twitter:title", meta.title],
      ["name", "twitter:description", meta.description],
      ["name", "twitter:image", `${origin}${SITE_OG_IMAGE_PATH}`],
    ];
    const restoreTags = tags.map(([attribute, name, content]) => {
      const existing = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
      const tag = existing ?? document.createElement("meta");
      const previous = tag.getAttribute("content");
      tag.setAttribute(attribute, name);
      tag.content = content;
      if (!existing) document.head.appendChild(tag);
      return () => {
        if (!existing) tag.remove();
        else if (previous === null) tag.removeAttribute("content");
        else tag.content = previous;
      };
    });
    const existing = document.getElementById(PAGE_STRUCTURED_DATA_ID);
    const script = existing ?? document.createElement("script");
    const previous = script.textContent;
    script.id = PAGE_STRUCTURED_DATA_ID;
    script.setAttribute("type", "application/ld+json");
    script.textContent = JSON.stringify(homeStructuredData(t, locale, origin));
    if (!existing) document.head.appendChild(script);
    return () => {
      restoreTags.forEach((restore) => restore());
      if (existing) script.textContent = previous;
      else script.remove();
    };
  }, [locale, t, searchStr]);

  return (
    <div className="flex flex-1 flex-col" style={{ background: "var(--ink-paper)" }}>
      {/* Hero：墨云铺底，标题竖排印章压角 */}
      <section className="relative overflow-hidden">
        <InkClouds withCinnabar />

        {/* 宽度取自 layout.ts 的路由表（首页是 6xl）。标题与副标题另有各自的 max-w：
            6xl 是版面的外框，那两个管的是文字行长，两层都要 */}
        <PageContainer className="py-20 text-center sm:py-28">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
            style={{
              borderColor: "var(--cinnabar)",
              background: "var(--cinnabar-soft)",
              color: "var(--cinnabar)",
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t.home.badge}
          </span>

          {/* max-w-4xl 比容器的 6xl 更窄，所以仍然在起作用：
              标题居中且行长收在 4xl，两侧留白是刻意的 */}
          <h1
            className="kn-heading-cn kn-ink-bloom mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-tight sm:text-5xl"
            style={{ color: "var(--ink-black)" }}
          >
            {t.home.title}
          </h1>

          {/* 中文品牌名与印章：只在中文界面出现。
              其他语言下「锦鲤笔记」四个字对读者没有信息量，只是装饰 */}
          {locale === "zh" && (
            <div className="mt-5 flex items-center justify-center gap-3">
              <ScrollRod className="w-16" />
              <span
                className="kn-brand-cn text-xl"
                style={{ color: "var(--ink-mid)" }}
              >
                锦鲤笔记
              </span>
              <InkSeal className="h-8 px-0.5 text-xs" />
              <ScrollRod className="w-16" />
            </div>
          )}

          <p
            className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed"
            style={{ color: "var(--ink-mid)" }}
          >
            {t.home.subtitle}
          </p>

          <p
            className="mx-auto mt-4 max-w-3xl text-sm leading-relaxed"
            style={{ color: "var(--ink-strong)" }}
          >
            {t.home.access}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Link to="/editor" className="rounded-full px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90" style={{ background: "var(--cinnabar)" }}>
                {t.home.ctaStart}
              </Link>
            ) : (
              <>
                <a href={authEntryHref("register", locale, `/editor?lang=${locale}`)} onClick={() => recordBrowserGrowthAction("home_register")} className="rounded-full px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90" style={{ background: "var(--cinnabar)" }}>
                  {t.home.ctaRegister}
                </a>
                <Link to="/templates/meeting-notes" search={keepPublicLocale} className="rounded-full border px-6 py-3 text-sm font-semibold transition hover:bg-[var(--ink-wash-strong)]" style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}>
                  {gallery.trySample}
                </Link>
              </>
            )}
            <a
              href={desktopDownloadHref(locale)}
              className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition hover:bg-[var(--ink-wash-strong)]"
              style={{
                borderColor: "var(--ink-line)",
                color: "var(--ink-strong)",
              }}
            >
              <Download className="h-4 w-4" />
              {t.home.ctaDownload}
            </a>
          </div>
          <div id="home-trust" className="mx-auto mt-8 max-w-3xl border-t pt-5 text-sm" style={{ borderColor: "var(--ink-line)", color: "var(--ink-mid)" }}>
            {counts.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                {counts.map(({ key, value, label }) => (
                  <li key={key} data-home-count={key}>
                    <strong className="tabular-nums" style={{ color: "var(--ink-black)" }}>{value}</strong>{" "}{label}
                  </li>
                ))}
              </ul>
            )}
            <p className={counts.length > 0 ? "mt-3" : undefined}>{t.home.mcp.agents}</p>
            <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 font-medium" style={{ color: "var(--ink-strong)" }}>
              {HOME_MCP_AGENTS.map((agent) => <li key={agent} data-home-agent="">{agent}</li>)}
            </ul>
          </div>
          <p className="mt-6 text-sm">
            <Link
              to="/compare"
              search={keepPublicLocale}
              className="underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-strong)" }}
            >
              {publicCompare[locale].index.linkLabel}
            </Link>
          </p>
        </PageContainer>
      </section>

      {/* Features */}
      {/* 列数保持 3 而不是宽屏上再加一列：features 正好 6 条，
          3 列是干净的两行，4 列会变成 4+2 的残行 */}
      <section>
        <PageContainer className="pb-24">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.features.map((feature, i) => {
              const Icon = FEATURE_ICONS[i] ?? FileText;
              return (
                <PaperCard key={feature.title} hover className="p-6">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{
                      background: "var(--cinnabar-soft)",
                      color: "var(--cinnabar)",
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3
                    className="kn-heading-cn mt-4 font-semibold"
                    style={{ color: "var(--ink-black)" }}
                  >
                    {feature.title}
                  </h3>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--ink-mid)" }}
                  >
                    {feature.desc}
                  </p>
                </PaperCard>
              );
            })}
          </div>
          <p className="mt-8 text-sm leading-relaxed" style={{ color: "var(--ink-mid)" }}>
            {t.home.desktop}
          </p>
        </PageContainer>
      </section>

      {/* Templates：文案与顺序直接取 publicTemplates，Worker 静态正文用同一份数据 */}
      <section aria-labelledby="home-templates-title">
        <PageContainer className="pb-24">
          <h2
            id="home-templates-title"
            className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-4xl"
            style={{ color: "var(--ink-black)" }}
          >
            {gallery.title}
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-7" style={{ color: "var(--ink-mid)" }}>
            {gallery.description}
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PUBLIC_TEMPLATE_IDS.map((id) => {
              const entry = gallery.examples[id];
              return (
                <PaperCard key={id} hover className="flex flex-col p-6">
                  <h3 className="kn-heading-cn font-semibold" style={{ color: "var(--ink-black)" }}>
                    {entry.heading}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed" style={{ color: "var(--ink-mid)" }}>
                    {entry.description}
                  </p>
                  <Link
                    to={publicTemplatePath(id)}
                    search={keepPublicLocale}
                    className="mt-4 inline-flex text-sm font-semibold underline decoration-cinnabar-400 underline-offset-4"
                    style={{ color: "var(--cinnabar)" }}
                  >
                    {gallery.trySample}
                  </Link>
                </PaperCard>
              );
            })}
          </div>
          <p className="mt-8 text-sm">
            <Link
              to="/templates"
              search={keepPublicLocale}
              className="font-semibold underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-mid)" }}
            >
              {gallery.browse}
            </Link>
          </p>
        </PageContainer>
      </section>

      <section className="border-y" style={{ borderColor: "var(--ink-line)" }}>
        <PageContainer className="py-20 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <div>
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: "var(--cinnabar)" }}
              >
                {t.home.mcp.eyebrow}
              </p>
              <h2
                className="kn-heading-cn mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ color: "var(--ink-black)" }}
              >
                {t.home.mcp.title}
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-7" style={{ color: "var(--ink-mid)" }}>
                {t.home.mcp.description}
              </p>

              <div className="mt-7 space-y-4">
                {t.home.mcp.steps.map((step, index) => {
                  const Icon = MCP_STEP_ICONS[index] ?? ShieldCheck;
                  return (
                    <div key={step.title} className="flex items-start gap-3">
                      <span
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                        style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold" style={{ color: "var(--ink-black)" }}>
                          {step.title}
                        </h3>
                        <p className="mt-1 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/docs/mcp"
                  search={keepPublicLocale}
                  className="inline-flex rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-85"
                  style={{ background: "var(--ink-strong)", color: "var(--ink-paper)" }}
                >
                  {t.footer.mcpGuide}
                </Link>
                <Link
                  to="/pricing"
                  search={keepPublicLocale}
                  className="inline-flex rounded-full border px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--ink-wash)]"
                  style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
                >
                  {t.home.mcp.cta}
                </Link>
              </div>

              <p className="mt-4 text-sm" style={{ color: "var(--ink-faint)" }}>
                {t.footer.agentDocs}:{" "}
                <a className="kn-ink-link" href="/agents.md">agents.md</a>
                {" · "}
                <a className="kn-ink-link" href="/SKILL.md">SKILL.md</a>
              </p>
            </div>
          </div>
        </PageContainer>
      </section>
      <PageContainer className="w-full pb-16">
        <div className="mx-auto max-w-3xl">
          <PublicFaq entries={t.home.faqs} />
          <p className="mt-5 text-sm">
            <Link
              to="/faq"
              search={keepPublicLocale}
              className="underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-mid)" }}
            >
              {publicFaq[locale].viewAll}
            </Link>
          </p>
        </div>
      </PageContainer>
    </div>
  );
}
