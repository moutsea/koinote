// 公开页面的 title / description，前端路由切换与 Worker 边缘渲染共用这一份，
// 避免两边各写一套、改了一边另一边静默过期。
// 只依赖 i18n 的类型，不碰 window/document，Worker 里也能直接引用。
import { LOCALES, type FaqEntry, type Locale, type Messages } from "./i18n/types";
import { desktopDownloadCopy } from "./desktopDownload";
import { hubCollections } from "./hubCollections";
import { mcpKnowledge } from "./i18n/mcpKnowledge";
import { MCP_CLIENTS, type MCPClientPage } from "./mcpKnowledge";
import { publicWorkflows } from "./publicWorkflows";
import { publicFaq } from "./publicFaq";
import { PUBLIC_TEMPLATE_PATHS, TEMPLATE_PAGE_IDS, templateGallery } from "./publicTemplates";
import {
  PUBLIC_QUESTION_PATHS,
  isPublicQuestionId,
  publicQuestions,
  type PublicQuestionId,
} from "./publicQuestions";
import {
  PUBLIC_COMPARE_PATHS,
  isPublicCompareId,
  publicCompare,
  type PublicCompareId,
} from "./publicCompare";

export type PublicPage =
  | MCPClientPage
  | keyof typeof PUBLIC_TEMPLATE_PATHS
  | PublicQuestionId
  | PublicCompareId
  | "compare"
  | "templates"
  | "questions"
  | "faq"
  | "home"
  | "pricing"
  | "download"
  | "docs"
  | "mcpGuide"
  | "versionGuide"
  | "aiGuide"
  | "aiCase"
  | "wechatGuide"
  | "wechatMarkdownGuide"
  | "changelog"
  | "privacy"
  | "terms"
  | "cookies"
  | "repositories"
  | "hubCollections";

export const PUBLIC_PAGE_PATHS: Record<PublicPage, string> = {
  home: "/",
  pricing: "/pricing",
  download: "/download",
  templates: "/templates",
  ...PUBLIC_TEMPLATE_PATHS,
  questions: "/questions",
  ...PUBLIC_QUESTION_PATHS,
  faq: "/faq",
  compare: "/compare",
  ...PUBLIC_COMPARE_PATHS,
  docs: "/docs",
  mcpGuide: "/docs/mcp",
  mcpCodex: "/docs/mcp/codex",
  mcpClaudeCode: "/docs/mcp/claude-code",
  mcpOpenCode: "/docs/mcp/opencode",
  mcpOpenClaw: "/docs/mcp/openclaw",
  versionGuide: "/docs/version-history",
  aiGuide: "/docs/ai-assistant",
  aiCase: "/docs/ai-assistant/case",
  wechatGuide: "/docs/wechat-official-account",
  wechatMarkdownGuide: "/docs/wechat-markdown-formatting",
  changelog: "/changelog",
  privacy: "/privacy",
  terms: "/terms",
  cookies: "/cookies",
  repositories: "/repositories",
  hubCollections: "/repositories/collections",
};

/**
 * /sitemap.xml 的 lastmod，按页面手维护。
 *
 * 日期取该页正文与元信息来源最近一次实质内容变更：页面组件、专用数据模块或
 * 对应 i18n 段落，取其中最新者。改页面内容时在同一个 PR 更新这里。
 * Record<PublicPage, string> 强制覆盖全部公开页：新增页面漏填会让 typecheck 失败。
 *
 * changelog 的实际日期由 Worker 从 CHANGELOG.md 解析后覆盖，这里的值只作解析失败时的兜底。
 */
export const PUBLIC_PAGE_LASTMOD: Record<PublicPage, string> = {
  home: "2026-12-12",
  pricing: "2026-12-12",
  download: "2026-12-10",
  templates: "2026-12-11",
  meetingTemplate: "2026-12-10",
  dailyNoteTemplate: "2026-12-11",
  weeklyTemplate: "2026-12-10",
  todoTemplate: "2026-12-10",
  tableTemplate: "2026-12-11",
  questions: "2026-12-13",
  faq: "2026-12-12",
  "connect-mcp-agent": "2026-12-11",
  "mcp-supported-clients": "2026-12-11",
  "mcp-token-permissions": "2026-12-11",
  "free-vs-lifetime": "2026-12-11",
  "ai-assistant-credits": "2026-12-11",
  "markdown-templates": "2026-12-11",
  "export-formats": "2026-12-11",
  "version-history-restore": "2026-12-11",
  "desktop-local-mode": "2026-12-11",
  "wechat-draft-push": "2026-12-11",
  "mcp-ai-notes": "2026-12-13",
  compare: "2026-12-12",
  notion: "2026-12-12",
  obsidian: "2026-12-12",
  logseq: "2026-12-12",
  docs: "2026-12-11",
  mcpGuide: "2026-12-10",
  mcpCodex: "2026-12-10",
  mcpClaudeCode: "2026-12-10",
  mcpOpenCode: "2026-12-10",
  mcpOpenClaw: "2026-12-10",
  versionGuide: "2026-08-25",
  aiGuide: "2026-12-10",
  aiCase: "2026-12-08",
  wechatGuide: "2026-12-10",
  wechatMarkdownGuide: "2026-12-10",
  changelog: "2026-12-12",
  privacy: "2026-12-10",
  terms: "2026-12-10",
  cookies: "2026-12-10",
  repositories: "2026-12-10",
  hubCollections: "2026-12-10",
};

/** 纯文本资源没有语言版本，不进 PUBLIC_PAGE_PATHS；日期随生成来源更新。 */
export const LLMS_FILE_LASTMOD: Record<"/llms.txt" | "/llms-full.txt", string> = {
  "/llms.txt": "2026-12-13",
  "/llms-full.txt": "2026-12-12",
};

/**
 * Agent 入口文档的 sitemap lastmod。独立于 LLMS_FILE_LASTMOD：后者还驱动页脚导航，
 * 复用会让页脚重复链接这两份文档。日期取内容最近的实际变更日，不用构建时间。
 */
export const AGENT_DOC_LASTMOD: Record<"/agents.md" | "/SKILL.md", string> = {
  "/agents.md": "2026-12-12",
  "/SKILL.md": "2026-12-12",
};

const PAGE_BY_PATH = new Map<string, PublicPage>([
  ...Object.entries(PUBLIC_PAGE_PATHS).map(([page, path]) => [path, page as PublicPage] as const),
  ["/docs/ai-optimization", "aiGuide"],
  ["/docs/ai-optimization/case", "aiCase"],
]);

export function publicPageForPath(pathname: string): PublicPage | null {
  return PAGE_BY_PATH.get(pathname) ?? null;
}

/** 公开页内链只传递地址中明确选择的语言。 */
export function keepPublicLocale(search: Record<string, unknown>) {
  const lang = LOCALES.find((locale) => locale === search.lang);
  return lang ? { lang } : {};
}

/** 首页标题里的品类词。搜索词靠它命中，i18n 里没有现成的短语。 */
export const SITE_TAGLINE: Record<Locale, string> = {
  zh: "个人 AI 知识文档库",
  en: "Personal AI Knowledge-Document Library",
  fr: "Bibliothèque personnelle de documents et de connaissances pour l’IA",
  ja: "AI と使う個人用ナレッジ・ドキュメントライブラリ",
};

/** <html lang> 与 hreflang 使用的 BCP 47 代码 */
export const HTML_LANG: Record<Locale, string> = {
  zh: "zh-CN",
  en: "en",
  fr: "fr",
  ja: "ja",
};

export function defaultSiteTitle(locale: Locale): string {
  return `Koinote — ${SITE_TAGLINE[locale]}`;
}

/** 404 页标题。Worker 返回 404 时与前端 NotFoundPage 用同一个 */
export function notFoundTitle(t: Messages): string {
  return `${t.notFound.title} — Koinote`;
}

/** /repositories/$id 的标题。Worker 首屏与仓库页 JS 接管后必须一致 */
export function repositoryPageTitle(name: string, t: Messages): string {
  return `${name} — ${t.agentWorkspace.publicRepositories} — Koinote`;
}

/**
 * 标题和描述由页面组件按数据自己设置的路由（分享页、仓库详情页）。AppShell 的统一
 * 同步不碰这两项，只更新 canonical。这两类页面的 canonical 不带 lang，与 Worker 一致：
 * 正文是用户写的，不随界面语言变。
 */
export function pageOwnsMeta(pathname: string): boolean {
  return /^\/share\/[^/]+$/.test(pathname) || /^\/repositories\/\d+$/.test(pathname);
}

/** 搜索结果摘要通常截在 150–160 字符左右，超出部分直接被省略 */
export function clipDescription(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

function page(name: string, headline: string | null, description: string) {
  return {
    title: `${headline ? `${name} · ${headline}` : name} — Koinote`,
    description: clipDescription(description),
  };
}

export function publicPageMeta(
  target: PublicPage,
  t: Messages,
  locale: Locale,
): { title: string; description: string } {
  if (target === "questions") {
    const copy = publicQuestions[locale];
    return page(copy.title, null, copy.description);
  }
  if (isPublicQuestionId(target)) {
    const copy = publicQuestions[locale].items[target];
    return page(copy.question, null, copy.answer);
  }
  if (target === "faq") {
    const copy = publicFaq[locale];
    return page(copy.title, null, copy.description);
  }
  if (target === "compare") {
    const copy = publicCompare[locale].index;
    return page(copy.title, null, copy.description);
  }
  if (isPublicCompareId(target)) {
    const copy = publicCompare[locale].pages[target];
    return page(copy.title, null, copy.description);
  }
  switch (target) {
    case "home":
      return { title: defaultSiteTitle(locale), description: clipDescription(t.home.subtitle) };
    case "pricing":
      return page(t.footer.pricing, null, t.pricing.subtitle);
    case "download": {
      const copy = desktopDownloadCopy[locale];
      return page(copy.title, null, copy.description);
    }
    case "templates": {
      const copy = templateGallery[locale];
      return page(copy.title, null, copy.description);
    }
    case "meetingTemplate":
    case "dailyNoteTemplate":
    case "weeklyTemplate":
    case "todoTemplate":
    case "tableTemplate": {
      const copy = templateGallery[locale].examples[TEMPLATE_PAGE_IDS[target]];
      return page(copy.heading, null, copy.description);
    }
    case "docs":
      return page(t.footer.docsCenter, t.docsCenter.title, t.docsCenter.subtitle);
    case "mcpGuide":
      return page(mcpKnowledge[locale].title, null, mcpKnowledge[locale].positioning);
    case "mcpCodex":
    case "mcpClaudeCode":
    case "mcpOpenCode":
    case "mcpOpenClaw": {
      const client = MCP_CLIENTS.find((item) => item.page === target)!;
      return page(client.name, mcpKnowledge[locale].clientTitle, mcpKnowledge[locale].clientDescriptions[client.id]);
    }
    case "versionGuide":
      return page(t.footer.versionHistoryGuide, t.versionGuide.title, t.versionGuide.subtitle);
    case "aiGuide":
      return page(t.aiGuide.title, null, t.aiGuide.subtitle);
    case "aiCase":
      return page(t.aiGuide.caseOriginalEyebrow, t.aiGuide.caseOriginalTitle, t.aiGuide.caseOriginalDescription);
    case "wechatMarkdownGuide": {
      const copy = publicWorkflows[locale].wechat;
      return page(copy.title, null, copy.description);
    }
    case "wechatGuide":
      return page(t.wechatGuide.eyebrow, t.wechatGuide.title, t.wechatGuide.subtitle);
    case "changelog":
      return page(t.changelog.title, null, t.changelog.subtitle);
    case "privacy":
    case "terms":
    case "cookies":
      return page(t.legal[target].title, null, t.legal[target].summary);
    case "hubCollections": {
      const copy = hubCollections[locale];
      return page(copy.title, null, copy.description);
    }
    case "repositories":
      return page(
        t.agentWorkspace.publicRepositories,
        t.agentWorkspace.hubEyebrow,
        t.agentWorkspace.hubMetaDescription,
      );
  }
}

/** 助手指南与历史案例的面包屑，浏览器和 Worker 使用同一规范地址与语言。 */
export function aiAssistantStructuredData(
  target: "aiGuide" | "aiCase",
  t: Messages,
  locale: Locale,
  canonical: string,
) {
  const url = new URL(canonical);
  const meta = publicPageMeta(target, t, locale);
  const crumbs = [
    { name: t.footer.home, item: `${url.origin}/${url.search}` },
    { name: t.footer.docsCenter, item: `${url.origin}${PUBLIC_PAGE_PATHS.docs}${url.search}` },
  ];
  if (target === "aiCase") {
    crumbs.push({ name: t.footer.aiGuide, item: `${url.origin}${PUBLIC_PAGE_PATHS.aiGuide}${url.search}` });
  }
  crumbs.push({ name: meta.title.replace(/ — Koinote$/, ""), item: canonical });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...crumb,
    })),
  };
}

/** /compare 与子页的面包屑，浏览器和 Worker 使用同一规范地址与语言。 */
export function compareStructuredData(
  target: "compare" | PublicCompareId,
  t: Messages,
  locale: Locale,
  canonical: string,
) {
  const url = new URL(canonical);
  const meta = publicPageMeta(target, t, locale);
  const crumbs = [{ name: t.footer.home, item: `${url.origin}/${url.search}` }];
  if (target !== "compare") {
    crumbs.push({
      name: publicCompare[locale].index.title,
      item: `${url.origin}${PUBLIC_PAGE_PATHS.compare}${url.search}`,
    });
  }
  crumbs.push({ name: meta.title.replace(/ — Koinote$/, ""), item: canonical });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...crumb,
    })),
  };
}

/** 首页实体与社交图片由 Worker 和浏览器共用。 */
export const SITE_OG_IMAGE_PATH = "/og-image.png";
export const PAGE_STRUCTURED_DATA_ID = "koinote-page-structured-data";
export const FAQ_STRUCTURED_DATA_ID = "koinote-faq-structured-data";

export function faqStructuredData(entries: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

export function homeStructuredData(t: Messages, locale: Locale, origin: string) {
  const meta = publicPageMeta("home", t, locale);
  const identity = {
    name: meta.title,
    alternateName: SITE_TAGLINE[locale],
    description: meta.description,
    url: `${origin}/`,
    inLanguage: HTML_LANG[locale],
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", ...identity },
      {
        "@type": "SoftwareApplication",
        ...identity,
        applicationCategory: "ProductivityApplication",
        operatingSystem: "Web, macOS, Windows",
        downloadUrl: `${origin}/download`,
        image: `${origin}${SITE_OG_IMAGE_PATH}`,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@type": "Organization", name: t.footer.companyName },
      },
    ],
  };
}
