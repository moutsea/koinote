/**
 * 搜索引擎相关的边缘渲染。
 *
 * SPA 的 index.html 只有一个空 <div id="root">：不执行 JS 的爬虫（Bing、
 * 各类 AI 爬虫、社交卡片抓取）看到的每个 URL 都是同一个空壳，Google 也要排进
 * 渲染队列才看得到内容。这里在 Worker 出口按路由补上：
 *
 *   · 公开页：独立的 title / description / canonical / hreflang / OG，
 *     以及一份由 i18n 文案生成的静态正文（React 挂载时会整体替换掉它）
 *   · 应用页（编辑器、设置等）：x-robots-tag: noindex
 *   · 未知路径：仍返回 SPA，但状态码是 404，避免软 404 被当成首页的重复内容
 *   · /robots.txt 与 /sitemap.xml
 *
 * 语言：?lang=zh|en|fr|ja 是各语言的固定地址（hreflang 指向它们）；
 * 不带参数的地址是 x-default，按 Accept-Language 选语言，与前端
 * detectLocale 的规则保持一致，渲染结果才不会和 JS 接管后的页面打架。
 */
import { en } from "../spa/src/i18n/en";
import { mcpKnowledge } from "../spa/src/i18n/mcpKnowledge";
import { MCP_CLIENTS, MCP_CONNECTIONS, MCP_TOOL_GROUPS, MCP_TOKEN_SETUP } from "../spa/src/mcpKnowledge";
import { mcpTokenSetupPath, publicWorkflows, WECHAT_WORKFLOW_IMAGES, type WorkflowCase } from "../spa/src/publicWorkflows";
import { agentsMarkdown, skillMarkdown } from "./agentDocs";
import { llmsFullTxt, llmsTxt } from "./llms";
import { backendHeaders } from "./backend";
import { fr } from "../spa/src/i18n/fr";
import { ja } from "../spa/src/i18n/ja";
import { zh } from "../spa/src/i18n/zh";
import { LOCALES, type FaqEntry, type Locale, type Messages } from "../spa/src/i18n/types";
import {
  HTML_LANG,
  PUBLIC_PAGE_PATHS,
  PUBLIC_PAGE_LASTMOD,
  LLMS_FILE_LASTMOD,
  AGENT_DOC_LASTMOD,
  publicPageForPath,
  notFoundTitle,
  publicPageMeta,
  repositoryPageTitle,
  homeStructuredData,
  aiAssistantStructuredData,
  compareStructuredData,
  SITE_OG_IMAGE_PATH,
  PAGE_STRUCTURED_DATA_ID,
  FAQ_STRUCTURED_DATA_ID,
  faqStructuredData,
  clipDescription,
  type PublicPage,
} from "../spa/src/seoMeta";
import {
  BILLING_PRICING_DATA_ID,
  DEFAULT_CURRENCY_BY_LOCALE,
  billingPriceAmount,
  billingPriceFor,
  formatBillingPrice,
  validMembershipPrices,
  type BillingPrice,
  type BillingPricing,
  DEFAULT_FREE_STORAGE_QUOTA_BYTES,
  DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES,
} from "../spa/src/billingCore";
import { CASE_ORIGINAL_MARKDOWN } from "../spa/src/aiOptimizationCase";
import { parseChangelog } from "../spa/src/changelogCore";
import { formatBytes } from "../spa/src/storage";
import { authEntryHref } from "../spa/src/loginRedirect";
import { HOME_MCP_AGENTS, HOME_STATS_DATA_ID, HOME_STATS_PATH, homeCountItems, parseHomeStats, type HomeStats } from "../spa/src/homeTrust";
import { PUBLIC_TEMPLATE_IDS, TEMPLATE_PAGE_IDS, publicTemplatePath, templateGallery } from "../spa/src/publicTemplates";
import {
  PUBLIC_QUESTION_IDS,
  isPublicQuestionId,
  publicQuestionPath,
  publicQuestions,
} from "../spa/src/publicQuestions";
import {
  COMPARE_DIMENSIONS,
  COMPARE_CHECKED_AT,
  PUBLIC_COMPARE_IDS,
  isPublicCompareId,
  publicCompare,
  publicComparePath,
  type CompareCell,
  type CompareDetailCopy,
} from "../spa/src/publicCompare";
import { DESKTOP_PACKAGES, DESKTOP_RELEASES_URL, desktopDownloadCopy } from "../spa/src/desktopDownload";
import { publicFaq, publicFaqEntries } from "../spa/src/publicFaq";
import { HUB_COLLECTIONS, hubCollections } from "../spa/src/hubCollections";
import { REPOSITORY_CATEGORIES, parseRepositoryDirectorySearch, repositoryDirectoryNoindex } from "../spa/src/agentRepositoryDirectory";
import { repositoryDetailRobots, repositoryIndexingDescription } from "../spa/src/agentRepositoryIndexing";
import { SEO_GUARD_SCRIPT } from "./seoGuard";
// 测试直接核对脚本与 CSP 哈希
export { SEO_GUARD_SCRIPT, SEO_GUARD_SCRIPT_HASH } from "./seoGuard";
// wrangler.jsonc 的 rules 把 .md 当文本模块打包；与前端 ChangelogPage 读同一份文件
import changelogEnglish from "../CHANGELOG.md";
import changelogFrench from "../CHANGELOG.fr.md";
import changelogJapanese from "../CHANGELOG.ja.md";
import changelogChinese from "../CHANGELOG.zh.md";

export interface SeoEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BACKEND_URL: string;
  BACKEND_INTERNAL_TOKEN?: string;
  BACKEND_ORIGIN_TOKEN?: string;
}

const MESSAGES: Record<Locale, Messages> = { en, zh, fr, ja };
const CHANGELOGS: Record<Locale, { markdown: string; file: string }> = {
  en: { markdown: changelogEnglish, file: "CHANGELOG.md" },
  zh: { markdown: changelogChinese, file: "CHANGELOG.zh.md" },
  fr: { markdown: changelogFrench, file: "CHANGELOG.fr.md" },
  ja: { markdown: changelogJapanese, file: "CHANGELOG.ja.md" },
};
/** 静态正文只放最近几个版本：够爬虫理解页面，又不至于把 HTML 撑到几百 KB */
const CHANGELOG_RELEASES = 8;
// 详情组件接管并在离开时移除，避免 SPA 导航把 noindex 留在公开页。
const REPOSITORY_ROBOTS_META = '<meta name="robots" content="noindex" data-repository-robots>';
/** 这些页面以前是纯静态资源，后端慢时宁可少一段正文，也不能拖住首字节 */
const BACKEND_TIMEOUT_MS = 1500;
/** 价格接口后端自己声明了 max-age=300，isolate 内按同样时长复用 */
const PRICING_CACHE_MS = 5 * 60 * 1000;

// ── 路由分类 ────────────────────────────────────────────────────────────

/**
 * 需要登录或只对本人有意义的页面。与 spa/src/main.tsx 的路由表对应，
 * scripts/_check_seo.mjs 会逐条核对，新增路由漏登记会让测试失败。
 */
// 不区分大小写：前端路由默认 caseSensitive: false，/Editor 照样能打开编辑器，
// 这里若判成 404 就会出现"状态码 404、页面却正常"的错配
const APP_ROUTES: RegExp[] = [
  /^\/editor(?:\/[^/]+)?$/i,
  /^\/login$/i,
  /^\/register$/i,
  /^\/desktop\/authorize$/i,
  /^\/billing\/desktop-return$/i,
  /^\/dashboard$/i,
  /^\/settings$/i,
  /^\/space$/i,
  /^\/space\/settings$/i,
  /^\/agent\/settings$/i,
  /^\/agent\/workspaces$/i,
  /^\/agent\/workspaces\/[^/]+$/i,
  /^\/ai-settings$/i,
  /^\/mcp\/activity$/i,
  /^\/documents$/i,
  /^\/trash$/i,
  /^\/invitations$/i,
  /^\/admin$/i,
  // 合法分享链接（32 位 hex）由 index.ts 的分享页处理器接管；
  // 落到这里的是格式不对的链接，交给前端显示错误即可，同样不收录
  /^\/share\/[^/]+$/i,
];

export type RouteKind =
  | { kind: "public"; page: PublicPage }
  | { kind: "repository"; id: string }
  | { kind: "app" };

export function classifyPath(pathname: string): RouteKind | null {
  const page = publicPageForPath(pathname.toLowerCase());
  if (page) return { kind: "public", page };
  // 前导零（/repositories/007）与 /7 是同一个仓库；0 不是合法 ID
  const repository = /^\/repositories\/0*([1-9]\d{0,14})$/i.exec(pathname);
  if (repository) return { kind: "repository", id: repository[1] };
  if (APP_ROUTES.some((pattern) => pattern.test(pathname))) return { kind: "app" };
  return null;
}

/**
 * 同一页面的规范路径：公开页与仓库页统一成小写、去掉前导零。应用页保持原样，
 * 编辑器的文档 ID 等参数可能区分大小写，不能替用户改。
 */
function canonicalPathFor(route: RouteKind, pathname: string): string {
  if (route.kind === "public") return PUBLIC_PAGE_PATHS[route.page];
  if (route.kind === "repository") return `/repositories/${route.id}`;
  return pathname;
}

// ── 语言 ───────────────────────────────────────────────────────────────

export function requestedLocale(url: URL): Locale | null {
  const value = url.searchParams.get("lang");
  return value && (LOCALES as readonly string[]).includes(value) ? (value as Locale) : null;
}

/** 与 spa/src/i18n/index.tsx 的 detectLocale 同一套规则：zh/fr/ja 前缀，其余 en */
export function acceptLanguageLocale(header: string | null): Locale {
  const ranked = (header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number(q.trim().slice(2)) : 1;
      return { tag, weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((item) => item.tag && item.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  const first = ranked[0]?.tag ?? "";
  if (first.startsWith("zh")) return "zh";
  if (first.startsWith("fr")) return "fr";
  if (first.startsWith("ja")) return "ja";
  return "en";
}

// ── HTML 工具 ──────────────────────────────────────────────────────────

export function escapeHTML(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 内嵌 JSON 里出现 </script> 会提前闭合标签，统一转义尖括号 */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

const p = (text: string) => `<p>${escapeHTML(text)}</p>`;
const h1 = (text: string) => `<h1>${escapeHTML(text)}</h1>`;
const ul = (items: string[]) =>
  items.length ? `<ul>${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : "";
const ol = (items: string[]) =>
  items.length ? `<ol>${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ol>` : "";
const titled = (items: Array<{ title: string; desc: string }>) =>
  `<ul>${items
    .map((item) => `<li><strong>${escapeHTML(item.title)}</strong> — ${escapeHTML(item.desc)}</li>`)
    .join("")}</ul>`;
function workflowCase(example: WorkflowCase): string {
  return section(example.title, p(example.setup), `<blockquote>${p(example.prompt)}</blockquote>`, p(example.result), p(example.recover));
}
function codeBlock(label: string, code: string): string {
  return `<section><h3>${escapeHTML(label)}</h3><pre><code>${escapeHTML(code)}</code></pre></section>`;
}
function section(title: string, ...content: string[]): string {
  return `<section><h2>${escapeHTML(title)}</h2>${content.join("")}</section>`;
}
function renderFaq(label: string, entries: FaqEntry[], headingLevel: 2 | 3 = 2, labelHeading?: 2 | 3): string {
  const heading = `h${headingLevel}`;
  const labelMarkup = labelHeading ? `<h${labelHeading}>${escapeHTML(label)}</h${labelHeading}>` : p(label);
  const items = entries.map(({ question, answer }, index) =>
    `<details${index === 0 ? " open" : ""}><summary><${heading} style="display:inline">${escapeHTML(question)}</${heading}></summary>${p(answer)}</details>`,
  );
  return `<section aria-label="${escapeHTML(label)}" data-public-faq>${labelMarkup}${items.join("")}</section>`;
}
function link(href: string, text: string): string {
  return `<a href="${escapeHTML(href)}">${escapeHTML(text)}</a>`;
}
/** 更新日志条目里只有行内代码一种标记，与 ChangelogPage 的 InlineEntry 对应 */
function inlineEntry(text: string): string {
  return text
    .split(/(`[^`\n]+`)/g)
    .map((part) =>
      part.length > 1 && part.startsWith("`") && part.endsWith("`")
        ? `<code>${escapeHTML(part.slice(1, -1))}</code>`
        : escapeHTML(part),
    )
    .join("");
}
/** 后端字段按字符串用之前先确认类型：null 或数字进到 escapeHTML 会直接抛错 */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
/** 案例原文只有段落、行内代码和整行图片三种写法 */
function markdownBlocks(markdown: string): string {
  return markdown
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const image = /^!\[([^\]]*)\]\(((?:https:\/\/|\/docs\/)[^)\s]+)\)$/.exec(block);
      if (image) {
        return `<p><img src="${escapeHTML(image[2])}" alt="${escapeHTML(image[1])}" loading="lazy"></p>`;
      }
      return `<p>${inlineEntry(block)}</p>`;
    })
    .join("");
}
function positiveBytes(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

// 静态正文只在 JS 接管前显示一瞬间，样式按站点的宣纸/焦墨配色简单排一下，
// 不依赖 Tailwind 类名（不在源码里的类不会被打进 CSS）。CSP 允许内联 style。
// 不跟随 prefers-color-scheme：JS 执行前 <html> 还没有 .dark，页面背景是浅色宣纸，
// 这里若切成浅色文字会在浅底上几乎看不见。
const STATIC_STYLE = `<style>
      .seo-static{box-sizing:border-box;max-width:760px;margin:0 auto;padding:48px 20px 64px;color:#1f2328;font:16px/1.75 system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
      .seo-static h1{font:600 2rem/1.3 "Songti SC","STSong",serif;margin:0 0 .75rem}
      .seo-static h2{font:600 1.25rem/1.4 "Songti SC","STSong",serif;margin:2rem 0 .5rem}
      .seo-static p,.seo-static li{color:#41464d}
      .seo-static a{color:#b33a2b}
      .seo-static table{width:100%;border-collapse:collapse;margin:1rem 0;font-size:.9375rem}
      .seo-static caption{text-align:left;font-weight:600;padding:0 0 .35rem}
      .seo-static th,.seo-static td{border:1px solid #d8d3c8;padding:.5rem .6rem;text-align:left;vertical-align:top}
      .seo-static th{background:#f4f0e6}
      .seo-static nav ul{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding:0;list-style:none;font-size:.875rem}
      .seo-static img{max-width:100%;height:auto}
      .seo-locale-mismatch .seo-static{visibility:hidden}
    </style>`;

/** 写在静态正文前面：浏览器解析 body 之前就决定要不要把它藏起来（见 seoGuard.ts） */
const STATIC_HEAD = `<script>${SEO_GUARD_SCRIPT}</script>\n    ${STATIC_STYLE}`;

// ── 页面正文 ───────────────────────────────────────────────────────────

type RenderContext = {
  t: Messages;
  locale: Locale;
  explicitLocale: boolean;
  origin: string;
  env: SeoEnv;
  request: Request;
  pricing?: BillingPricing;
  membershipPrice?: BillingPrice;
  homeStats?: HomeStats;
};

/** 站内链接：显式指定了语言就沿用，爬虫顺着链接才能爬完同一语言的整站 */
function localHref(ctx: RenderContext, path: string): string {
  return ctx.explicitLocale ? `${path}?lang=${ctx.locale}` : path;
}

function externalLink(href: string, text: string): string {
  return `<a href="${escapeHTML(href)}" rel="nofollow noopener">${escapeHTML(text)}</a>`;
}

/** 对比表格的一格：竞品价格后紧跟官网出处与核查日期，Koinote 一侧给出站内链接。 */
function compareCell(ctx: RenderContext, cell: CompareCell, checkedLabel: string): string {
  const parts = [escapeHTML(cell.text)];
  if (cell.link) parts.push(link(localHref(ctx, cell.link.path), cell.link.label));
  if (cell.source) {
    parts.push(`${externalLink(cell.source.url, cell.source.label)} · ${escapeHTML(checkedLabel)} ${COMPARE_CHECKED_AT}`);
  }
  return `<p>${parts.join(" ")}</p>`;
}

function compareTable(ctx: RenderContext, copy: CompareDetailCopy, competitorName: string): string {
  const head = `<tr><th scope="col">${escapeHTML(copy.columns.dimension)}</th><th scope="col">${escapeHTML(copy.columns.koinote)}</th><th scope="col">${escapeHTML(competitorName)}</th></tr>`;
  const rows = COMPARE_DIMENSIONS.map((dimension) => {
    const row = copy.rows[dimension];
    return `<tr><th scope="row">${escapeHTML(row.label)}</th><td>${compareCell(ctx, row.koinote, copy.checkedLabel)}</td><td>${compareCell(ctx, row.competitor, copy.checkedLabel)}</td></tr>`;
  }).join("");
  return `<table><caption>${escapeHTML(copy.tableCaption)}</caption><thead>${head}</thead><tbody>${rows}</tbody></table>`;
}

function siteNav(ctx: RenderContext): string {
  const { t } = ctx;
  const entries: Array<[PublicPage, string]> = [
    ["home", t.footer.home],
    ["pricing", t.footer.pricing],
    ["docs", t.footer.docsCenter],
    ["download", t.home.ctaDownload],
    ["templates", templateGallery[ctx.locale].title],
    ["mcpGuide", t.footer.mcpGuide],
    ["versionGuide", t.footer.versionHistoryGuide],
    ["aiGuide", t.footer.aiGuide],
    ["wechatGuide", t.wechatGuide.eyebrow],
    ["repositories", t.agentWorkspace.publicRepositories],
    ["changelog", t.footer.changelog],
    ["privacy", t.footer.privacy],
    ["terms", t.footer.terms],
    ["cookies", t.footer.cookies],
  ];
  return `<nav><ul>${entries
    .map(([page, label]) => `<li>${link(localHref(ctx, PUBLIC_PAGE_PATHS[page]), label)}</li>`)
    .join("")}${Object.keys(LLMS_FILE_LASTMOD)
    .map((path) => `<li>${link(path, path.slice(1))}</li>`)
    .join("")}</ul></nav>`;
}

async function pageBody(page: PublicPage, ctx: RenderContext, faq: string): Promise<string> {
  const { t } = ctx;
  const copy = mcpKnowledge[ctx.locale];
  const workflows = publicWorkflows[ctx.locale];
  if (isPublicQuestionId(page)) {
    const question = publicQuestions[ctx.locale].items[page];
    return [
      h1(question.question),
      p(question.answer),
      ...question.body.map(p),
      `<p>${question.links.map((item) => link(localHref(ctx, item.path), item.label)).join(" · ")}</p>`,
      `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.questions), publicQuestions[ctx.locale].back)} · ${link(localHref(ctx, PUBLIC_PAGE_PATHS.docs), t.footer.docsCenter)}</p>`,
    ].join("");
  }
  if (page === "compare") {
    const compare = publicCompare[ctx.locale].index;
    return [
      h1(compare.title),
      p(compare.intro),
      `<ul>${PUBLIC_COMPARE_IDS.map((id) => {
        const item = compare.items[id];
        return `<li><strong>${escapeHTML(item.name)}</strong> — ${escapeHTML(item.summary)} ${link(localHref(ctx, publicComparePath(id)), item.cta)}</li>`;
      }).join("")}</ul>`,
      `<p>${compare.koinoteLinks.map((item) => link(localHref(ctx, item.path), item.label)).join(" · ")}</p>`,
      p(compare.footer),
    ].join("");
  }
  if (isPublicCompareId(page)) {
    const index = publicCompare[ctx.locale].index;
    const compare = publicCompare[ctx.locale].pages[page];
    return [
      h1(compare.title),
      p(compare.intro),
      compareTable(ctx, compare, index.items[page].name),
      `<p>${index.koinoteLinks.map((item) => link(localHref(ctx, item.path), item.label)).join(" · ")}</p>`,
      p(compare.note),
      `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.compare), compare.back)}</p>`,
    ].join("");
  }
  switch (page) {
    case "mcpCodex":
    case "mcpClaudeCode":
    case "mcpOpenCode":
    case "mcpOpenClaw": {
      const client = MCP_CLIENTS.find((item) => item.page === page)!;
      const example = client.id === "codex" ? workflows.codex : client.id === "claude-code" ? workflows.claude : null;
      return [
        link(localHref(ctx, "/docs/mcp"), copy.back),
        h1(`${client.name} · ${copy.clientTitle}`),
        p(copy.clientDescriptions[client.id]),
        p(copy.membership),
        link(authEntryHref("login", ctx.locale, mcpTokenSetupPath(ctx.locale, client.id)), t.mcpGuide.tokensCta),
        ol([...workflows.quickSteps]),
        section(copy.environmentTitle, p(copy.environmentHelp), codeBlock("Bash", MCP_TOKEN_SETUP)),
        ...client.blocks.map((block) => codeBlock(block.label, block.code)),
        p(copy.clientNotes[client.id]),
        link(client.source, copy.official),
        section(copy.verifyTitle, p(copy.verify), p(copy.repositorySetup)),
        example ? workflowCase(example) : "",
        link(localHref(ctx, "/docs/mcp"), copy.back),
      ].join("");
    }
    case "home": {
      const counts = homeCountItems(ctx.homeStats ?? {}, t.home.counts, ctx.locale);
      const countList = counts.length ? `<ul>${counts.map(({ key, value, label }) =>
        `<li data-home-count="${key}"><strong>${escapeHTML(value)}</strong> ${escapeHTML(label)}</li>`,
      ).join("")}</ul>` : "";
      const agentList = `<ul>${HOME_MCP_AGENTS.map((agent) => `<li data-home-agent>${escapeHTML(agent)}</li>`).join("")}</ul>`;
      const gallery = templateGallery[ctx.locale];
      return [
        p(t.home.badge),
        h1(t.home.title),
        p(t.home.subtitle),
        p(t.home.access),
        `<div id="home-trust">${countList}${p(t.home.mcp.agents)}${agentList}</div>`,
        titled(t.home.features),
        p(t.home.desktop),
        section(
          gallery.title,
          p(gallery.description),
          ...PUBLIC_TEMPLATE_IDS.map((id) => {
            const entry = gallery.examples[id];
            return `<h3>${link(localHref(ctx, publicTemplatePath(id)), entry.heading)}</h3>${p(entry.description)}`;
          }),
          `<p>${link(localHref(ctx, "/templates"), gallery.browse)}</p>`,
        ),
        section(t.home.mcp.title, p(t.home.mcp.description), titled(t.home.mcp.steps)),
        `<p>${link(authEntryHref("register", ctx.locale, `/editor?lang=${ctx.locale}`), t.home.ctaRegister)} · ${link(localHref(ctx, "/templates/meeting-notes"), gallery.trySample)} · ${link(localHref(ctx, "/download"), t.home.ctaDownload)}</p>`,
        `<p>${escapeHTML(t.footer.agentDocs)}: ${link("/agents.md", "agents.md")} · ${link("/SKILL.md", "SKILL.md")}</p>`,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.compare), publicCompare[ctx.locale].index.linkLabel)}</p>`,
        faq,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.faq), publicFaq[ctx.locale].viewAll)}</p>`,
      ].join("");
    }
    case "faq": {
      const copy = publicFaq[ctx.locale];
      const groups = [
        [copy.productGroup, t.home.faqs, PUBLIC_PAGE_PATHS.home, t.footer.home],
        [copy.billingGroup, t.pricing.faqs, PUBLIC_PAGE_PATHS.pricing, t.footer.pricing],
      ] as const;
      return [
        h1(copy.title),
        p(copy.intro),
        ...groups.map(([title, entries, backPath, backLabel]) =>
          `${renderFaq(title, entries, 3, 2)}<p>${link(localHref(ctx, backPath), `${backLabel} →`)}</p>`,
        ),
      ].join("");
    }
    case "templates": {
      const gallery = templateGallery[ctx.locale];
      return h1(gallery.title) + p(gallery.description) + PUBLIC_TEMPLATE_IDS.map((id) => {
        const entry = gallery.examples[id];
        return section(entry.heading, p(entry.description), `<p>${link(localHref(ctx, publicTemplatePath(id)), entry.heading)}</p>`);
      }).join("");
    }
    case "questions": {
      const questions = publicQuestions[ctx.locale];
      return [
        h1(questions.title),
        p(questions.intro),
        `<ul>${PUBLIC_QUESTION_IDS.map((id) =>
          `<li>${link(localHref(ctx, publicQuestionPath(id)), questions.items[id].question)}</li>`,
        ).join("")}</ul>`,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.docs), t.footer.docsCenter)}</p>`,
      ].join("");
    }
    case "meetingTemplate":
    case "dailyNoteTemplate":
    case "weeklyTemplate":
    case "todoTemplate":
    case "tableTemplate": {
      const gallery = templateGallery[ctx.locale];
      const entry = gallery.examples[TEMPLATE_PAGE_IDS[page]];
      return h1(entry.heading) + p(entry.description) + `<pre>${escapeHTML(entry.example)}</pre>` +
        `<p>${link(localHref(ctx, "/templates"), gallery.browse)}</p>`;
    }
    case "pricing": {
      // 容量的真值在后端，与前端价格页读同一个接口；读不到时用同一组兜底常量
      const quota = ctx.pricing;
      const price = ctx.membershipPrice;
      const currency = price?.currency ?? DEFAULT_CURRENCY_BY_LOCALE[ctx.locale];
      const free = {
        storage: formatBytes(positiveBytes(quota?.freeStorageQuotaBytes) ?? DEFAULT_FREE_STORAGE_QUOTA_BYTES, ctx.locale),
      };
      const upgrade = price && quota?.billingEnabled
        ? authEntryHref("login", ctx.locale, `/pricing?${new URLSearchParams({ lang: ctx.locale, currency: price.currency })}`)
        : undefined;
      const lifetime = {
        storage: formatBytes(
          positiveBytes(quota?.lifetimeStorageQuotaBytes) ?? DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES,
          ctx.locale,
        ),
      };
      return [
        h1(t.pricing.title),
        p(t.pricing.subtitle),
        section(
          `${t.pricing.freeName} · ${formatBillingPrice(0, currency, ctx.locale)}`,
          p(t.pricing.freeDescription),
          `<p>${link(authEntryHref("register", ctx.locale, `/editor?lang=${ctx.locale}`), t.home.ctaRegister)}</p>`,
          ul(t.pricing.freeFeatures.map((item) => fill(item, free))),
        ),
        section(
          `${t.pricing.lifetimeName} · ${price ? formatBillingPrice(price.amount, price.currency, ctx.locale) : "—"}`,
          p(t.pricing.lifetimePeriod),
          p(t.pricing.lifetimeDescription),
          p(t.pricing.usageSummary),
          ...(upgrade ? [`<p>${link(upgrade, t.pricing.loginToUpgrade)}</p>`] : []),
          ...(!price ? [p(t.pricing.loadFailed)] : []),
          ...(price && !quota?.billingEnabled ? [p(t.pricing.unavailable)] : []),
          ul(t.pricing.lifetimeFeatures.map((item) => fill(item, lifetime))),
        ),
        section(t.pricing.creditsTitle, p(t.pricing.creditsDescription), p(t.pricing.creditsNote)),
        renderFaq(t.pricing.faqTitle, t.pricing.faqs, 3, 2),
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.faq), publicFaq[ctx.locale].viewAll)}</p>`,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.compare), publicCompare[ctx.locale].index.linkLabel)}</p>`,
      ].join("");
    }
    case "download": {
      const d = desktopDownloadCopy[ctx.locale];
      return [
        h1(d.title), p(d.description), link(localHref(ctx, "/editor"), d.web),
        section("macOS", p(d.mac), link("/download/mac-apple", DESKTOP_PACKAGES["mac-apple"].label), " · ",
          link("/download/mac-intel", DESKTOP_PACKAGES["mac-intel"].label)),
        section("Windows", p(d.windows), link("/download/windows-x64", DESKTOP_PACKAGES["windows-x64"].label)),
        section(d.installation, p(d.signatures), link("/download/checksums", d.verify), " · ", link(DESKTOP_RELEASES_URL, d.releases)),
      ].join("");
    }
    case "docs": {
      const d = t.docsCenter;
      return [
        h1(d.title),
        p(d.subtitle),
        section(d.quickStartTitle, titled(d.quickStartSteps)),
        section(
          d.workflowsTitle,
          ...d.workflows.map((w) => `<h3>${escapeHTML(w.title)}</h3>${p(w.desc)}${ul(w.items)}`),
        ),
        section(d.modesTitle, p(d.modesSubtitle), titled(d.modes)),
        section(
          d.deepDiveTitle,
          `<ul>${[
            [PUBLIC_PAGE_PATHS.aiGuide, d.aiTitle, d.aiDescription],
            [PUBLIC_PAGE_PATHS.mcpGuide, d.mcpTitle, d.mcpDescription],
            [PUBLIC_PAGE_PATHS.versionGuide, d.versionTitle, d.versionDescription],
            [PUBLIC_PAGE_PATHS.wechatMarkdownGuide, workflows.wechat.title, workflows.wechat.description],
            [PUBLIC_PAGE_PATHS.wechatGuide, t.wechatGuide.title, t.wechatGuide.subtitle],
            [PUBLIC_PAGE_PATHS.questions, publicQuestions[ctx.locale].title, publicQuestions[ctx.locale].description],
          ]
            .map(([path, title, desc]) => `<li>${link(localHref(ctx, path), title)} — ${escapeHTML(desc)}</li>`)
            .join("")}</ul>`,
        ),
        section(d.safetyTitle, p(d.safetyBody)),
      ].join("");
    }
    case "mcpGuide": {
      const connections = MCP_CONNECTIONS.map((connection) => section(
        copy.connections[connection.id].title,
        p(copy.connections[connection.id].description),
        p(`${connection.name} · ${connection.endpoint}`),
        connection.id === "repositories" ? link("/space/settings", t.agentWorkspace.tokenSettingsTitle) : "",
        section(copy.toolsTitle, ...MCP_TOOL_GROUPS.filter((group) => group.connection === connection.id).map((group) =>
          `<h3>${escapeHTML(copy.kinds[group.kind])} (${group.tools.length})</h3>${p(`${copy.scopeLabel} ${group.scopes.join(" / ")}`)}${ul([...group.tools])}`,
        )),
      ));
      return [
        h1(copy.title), p(copy.positioning),
        link("#mcp-clients", workflows.chooseClient),
        link(localHref(ctx, "/docs/version-history"), t.mcpGuide.historyCta),
        link(localHref(ctx, "/pricing"), t.mcpGuide.pricingCta),
        section(workflows.quickTitle, ol([...workflows.quickSteps])),
        `<div id="mcp-clients">${section(copy.clientTitle, p(copy.environmentHelp),
          ...MCP_CLIENTS.map((item) => `<h3>${link(localHref(ctx, item.path), item.name)}</h3>${p(copy.clientDescriptions[item.id])}`),
          section(copy.genericTitle, p(copy.genericHelp),
            link(authEntryHref("login", ctx.locale, mcpTokenSetupPath(ctx.locale, "overview")), t.mcpGuide.tokensCta)))}</div>`,
        section(copy.connectionsTitle, p(copy.membership), p(copy.toolsIntro),
          `<details><summary>${escapeHTML(copy.toolsTitle)}</summary>${connections.join("")}</details>`),
        section(copy.effectsTitle, ul(copy.effects)),
        section(copy.boundariesTitle, ul(copy.boundaries)),
        link("/llms.txt", "llms.txt"),
        faq,
      ].join("");
    }
    case "versionGuide": {
      const g = t.versionGuide;
      return [
        p(g.eyebrow),
        h1(g.title),
        p(g.subtitle),
        section(g.overviewTitle, p(g.overviewBody)),
        section(g.availabilityTitle, p(g.availabilityBody)),
        section(g.featuresTitle, titled(g.features)),
        section(g.webTitle, ol(g.webSteps)),
        section(g.mcpTitle, ul(g.mcpRules)),
        section(g.safetyTitle, p(g.safetyBody)),
      ].join("");
    }
    case "aiGuide": {
      const g = t.aiGuide;
      return [
        p(g.eyebrow),
        h1(g.title),
        p(g.subtitle),
        titled(g.checks),
        workflowCase(workflows.assistant),
        faq,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.aiCase), g.caseSourceCta)}</p>`,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.pricing), g.pricingCta)}</p>`,
      ].join("");
    }
    case "aiCase": {
      // 与案例页显示的内容一致：审阅前的原文
      const g = t.aiGuide;
      return [
        p(g.caseOriginalEyebrow),
        h1(g.caseOriginalTitle),
        p(g.caseOriginalDescription),
        `<article>${markdownBlocks(CASE_ORIGINAL_MARKDOWN)}</article>`,
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.aiGuide), g.caseOriginalBack)}</p>`,
      ].join("");
    }
    case "wechatMarkdownGuide": {
      const g = workflows.wechat;
      return [
        h1(g.title), p(g.description),
        `<ol>${g.steps.map((step) => `<li><h2>${escapeHTML(step.title)}</h2>${p(step.description)}</li>`).join("")}</ol>`,
        ...WECHAT_WORKFLOW_IMAGES.map(({ key, src, width, height }) => `<figure><figcaption>${escapeHTML(g[key])}</figcaption><img src="${src}" alt="${escapeHTML(g[key])}" width="${width}" height="${height}" loading="lazy" decoding="async"></figure>`),
        p(g.evidence),
        `<p>${link(localHref(ctx, "/editor"), t.wechatGuide.openEditor)} · ${link(localHref(ctx, PUBLIC_PAGE_PATHS.wechatGuide), t.wechatGuide.title)}</p>`,
      ].join("");
    }
    case "wechatGuide": {
      const g = t.wechatGuide;
      return [
        p(g.eyebrow),
        h1(g.title),
        p(g.subtitle),
        link(localHref(ctx, PUBLIC_PAGE_PATHS.wechatMarkdownGuide), workflows.wechat.title),
        section(g.prerequisitesTitle, p(g.prerequisitesIntro), ul(g.prerequisites)),
        section(g.platformTitle, p(g.platformIntro), titled(g.platformSteps)),
        section(g.ipTitle, p(g.ipBody)),
        section(g.koinoteTitle, p(g.koinoteIntro), ol(g.koinoteSteps)),
        section(g.billingTitle, p(g.billingBody)),
        section(
          g.troubleshootingTitle,
          ...g.troubleshooting.map((item) => `<h3>${escapeHTML(item.problem)}</h3>${p(item.solution)}`),
        ),
        section(g.securityTitle, p(g.securityBody)),
      ].join("");
    }
    case "changelog": {
      const source = CHANGELOGS[ctx.locale];
      const releases = parseChangelog(source.markdown)
        .filter((release) => release.sections.some((item) => item.entries.length > 0))
        .slice(0, CHANGELOG_RELEASES);
      return [
        p(t.changelog.eyebrow),
        h1(t.changelog.title),
        p(t.changelog.subtitle),
        ...releases.map((release) =>
          [
            `<section><h2>${escapeHTML(
              release.version === "Unreleased" ? t.changelog.unreleased : `v${release.version}`,
            )}</h2>`,
            release.date ? `<p><time datetime="${escapeHTML(release.date)}">${escapeHTML(release.date)}</time></p>` : "",
            ...release.sections
              .filter((item) => item.entries.length > 0)
              .map(
                (item) =>
                  `<h3>${escapeHTML(t.changelog.categories[item.name] ?? item.name)}</h3><ul>${item.entries
                    .map((entry) => `<li>${inlineEntry(entry)}</li>`)
                    .join("")}</ul>`,
              ),
            "</section>",
          ].join(""),
        ),
        `<p>${link(`https://github.com/moutsea/koinote/blob/main/${source.file}`, t.changelog.sourceLink)}</p>`,
      ].join("");
    }
    case "privacy":
    case "terms":
    case "cookies": {
      const doc = t.legal[page];
      return [
        h1(doc.title),
        p(doc.summary),
        ...doc.sections.map((s) => section(s.title, ...s.body.map(p), ul(s.items ?? []))),
      ].join("");
    }
    case "hubCollections": {
      const copy = hubCollections[ctx.locale];
      return [
        link(localHref(ctx, PUBLIC_PAGE_PATHS.repositories), t.agentWorkspace.publicRepositories),
        h1(copy.title), p(copy.description),
        `<nav aria-label="${escapeHTML(copy.link)}"><ul>${HUB_COLLECTIONS.map(({ id }) => `<li>${link(`#${id}`, copy.collections[id].title)}</li>`).join("")}</ul></nav>`,
        ...HUB_COLLECTIONS.map(({ id, workspaceId, repository }) => {
          const entry = copy.collections[id];
          const template = id === "product"
            ? link(localHref(ctx, "/templates/meeting-notes"), templateGallery[ctx.locale].examples["meeting-notes"].heading)
            : "";
          return `<section id="${id}"><h2>${escapeHTML(entry.title)}</h2>${p(entry.description)}${p(`${copy.testLabel} · ${entry.task}`)}${p(`${copy.requirementsLabel} · ${entry.requirements}`)}<p>${link(localHref(ctx, `/repositories/${workspaceId}`), repository)} ${template}</p></section>`;
        }),
      ].join("");
    }
    case "repositories": {
      const labels = t.agentWorkspace;
      const selected = parseRepositoryDirectorySearch(Object.fromEntries(new URL(ctx.request.url).searchParams));
      const filters = new URLSearchParams({ q: selected.q ?? "" });
      if (selected.source) filters.set("source", selected.source);
      if (selected.category) filters.set("category", selected.category);
      if (selected.koiInstallable) filters.set("koiInstallable", "true");
      const listing = await backendJSON<{ repositories?: RepositorySummary[] }>(
        ctx,
        `/api/agent/repositories?${filters}`,
        { optional: true },
      );
      const items = validRepositories(listing?.status === 200 ? listing.data?.repositories : undefined);
      return [
        p(labels.hubEyebrow),
        h1(labels.publicRepositories),
        p(labels.hubProductIntro),
        p(labels.hubIntro),
        p(labels.hubMemberAccess),
        p(labels.hubInstallAccess),
        p(labels.hubFreeFeatures),
        `<p>${link(localHref(ctx, PUBLIC_PAGE_PATHS.hubCollections), hubCollections[ctx.locale].link)}</p>`,
        `<search><form method="get" action="/repositories"><label for="hub-search">${escapeHTML(labels.publicSearch)}</label> <input type="search" id="hub-search" name="q" maxlength="80" value="${escapeHTML(selected.q ?? "")}">${ctx.explicitLocale ? `<input type="hidden" name="lang" value="${ctx.locale}">` : ""} <button type="submit">${escapeHTML(labels.hubSearchAction)}</button></form></search>`,
        items.length
          ? `<ul>${items
              .map(
                (item) =>
                  `<li>${link(`/repositories/${item.workspaceId}`, item.name)} — ${escapeHTML(
                    text(item.description).trim() || labels.hubNoDescription,
                  )}</li>`,
              )
              .join("")}</ul>`
          : "",
        section(labels.hubCategoryUses, ...REPOSITORY_CATEGORIES.map((category) =>
          section(labels[`hubCategory_${category}`], p(labels[`hubCategoryUse_${category}`])),
        )),
        section(labels.hubUsageTitle,
          ...["Snapshot", "Updates", "Loading"].map((topic) => section(labels[`hub${topic}Title`], p(labels[`hub${topic}Help`]))),
          link(localHref(ctx, PUBLIC_PAGE_PATHS.mcpGuide), t.footer.mcpGuide),
          link(localHref(ctx, PUBLIC_PAGE_PATHS.aiGuide), t.footer.aiGuide),
        ),
      ].join("");
    }
  }
}

// ── 后端 ───────────────────────────────────────────────────────────────

type RepositorySummary = {
  workspaceId: number;
  name: string;
  description?: string;
  updatedAt?: string;
};

type RepositoryDetail = RepositorySummary & {
  indexable?: boolean;
  originalDescription?: string;
  license?: string;
  systemManaged?: boolean;
  files?: Array<{ path: string }>;
};

/** 只保留字段类型正确的条目，后端返回什么都不会让渲染抛错 */
function validRepositories(value: unknown): RepositorySummary[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is RepositorySummary =>
      Boolean(item) && Number.isSafeInteger(item.workspaceId) && item.workspaceId > 0 && text(item.name) !== "",
  );
}

type BackendOptions = {
  /** 只影响正文、不影响状态码的请求：HEAD 没有正文，直接跳过 */
  optional?: boolean;
};

async function backendJSON<T>(
  ctx: { env: SeoEnv; request: Request },
  path: string,
  options: BackendOptions = {},
): Promise<{ status: number; data?: T } | null> {
  if (!ctx.env.BACKEND_URL) return null;
  if (options.optional && ctx.request.method === "HEAD") return null;
  const headers = backendHeaders(ctx.env, { "x-koinote-worker": "cloudflare" });
  if (ctx.env.BACKEND_INTERNAL_TOKEN) {
    headers.set("x-koinote-internal-token", ctx.env.BACKEND_INTERNAL_TOKEN);
  }
  // 公开仓库接口按 IP 限流；带内部令牌时后端信任这个头，限流落在真实访客上
  const clientIP = ctx.request.headers.get("cf-connecting-ip");
  if (clientIP) headers.set("x-forwarded-for", clientIP);
  try {
    const response = await fetch(new URL(path, ctx.env.BACKEND_URL), {
      headers,
      // 与 proxyToBackend 一致不跟随跳转：跟随跨域 30x 时自定义头（内部令牌）会被带过去
      redirect: "manual",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    if (!response.ok) return { status: response.status };
    return { status: response.status, data: (await response.json()) as T };
  } catch {
    // 后端慢或挂了时退回普通 SPA，不能让页面跟着失败
    return null;
  }
}

function publicCreditPacks(packs: BillingPricing["creditPacks"]) {
  if (!Array.isArray(packs)) return [];
  return packs.flatMap((pack) => {
    if (!pack || typeof pack.code !== "string" || !Number.isSafeInteger(pack.credits) || pack.credits <= 0) return [];
    const [price] = validMembershipPrices([pack]);
    return price ? [{
      code: pack.code,
      credits: pack.credits,
      ...price,
      prices: validMembershipPrices(pack.prices),
    }] : [];
  });
}

let pricingCache: { backend: string; expires: number; value: BillingPricing } | null = null;

async function publicPricing(ctx: { env: SeoEnv; request: Request }): Promise<BillingPricing | undefined> {
  const now = Date.now();
  if (pricingCache && pricingCache.backend === ctx.env.BACKEND_URL && pricingCache.expires > now) {
    return pricingCache.value;
  }
  const response = await backendJSON<{ pricing?: Partial<BillingPricing> }>(ctx, "/api/billing/pricing", { optional: true });
  const pricing = response?.status === 200 ? response.data?.pricing : undefined;
  if (pricing && typeof pricing === "object") {
    const value: BillingPricing = {
      billingEnabled: pricing.billingEnabled === true,
      creditPurchaseEnabled: pricing.creditPurchaseEnabled === true,
      freeStorageQuotaBytes: positiveBytes(pricing.freeStorageQuotaBytes) ?? DEFAULT_FREE_STORAGE_QUOTA_BYTES,
      lifetimeStorageQuotaBytes: positiveBytes(pricing.lifetimeStorageQuotaBytes) ?? DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES,
      prices: validMembershipPrices(pricing.prices),
      creditPacks: publicCreditPacks(pricing.creditPacks),
    };
    // Let the next request retry an empty/invalid price list.
    if (value.prices.length > 0) {
      pricingCache = { backend: ctx.env.BACKEND_URL, expires: now + PRICING_CACHE_MS, value };
    }
    return value;
  }
  return undefined;
}

// ── 组装 HTML ──────────────────────────────────────────────────────────

type DocumentMeta = {
  locale: Locale;
  title: string;
  description: string;
  canonical: string;
  /** 有多语言版本时给出不带 lang 参数的路径，用来生成 hreflang */
  alternatesPath?: string;
  ogType: "website" | "article";
  jsonLd?: unknown;
  faqs?: FaqEntry[];
  pricing?: BillingPricing;
  homeStats?: HomeStats;
  body: string;
};

function renderDocument(template: string, origin: string, meta: DocumentMeta): string {
  const title = escapeHTML(meta.title);
  const description = escapeHTML(meta.description);
  const canonical = escapeHTML(meta.canonical);
  const image = escapeHTML(`${origin}${SITE_OG_IMAGE_PATH}`);
  const tags = [`<link rel="canonical" href="${canonical}">`];
  if (meta.alternatesPath !== undefined) {
    for (const locale of LOCALES) {
      tags.push(
        `<link rel="alternate" hreflang="${HTML_LANG[locale]}" href="${escapeHTML(
          `${origin}${meta.alternatesPath}?lang=${locale}`,
        )}">`,
      );
    }
    tags.push(
      `<link rel="alternate" hreflang="x-default" href="${escapeHTML(`${origin}${meta.alternatesPath}`)}">`,
    );
  }
  tags.push(
    `<meta property="og:type" content="${meta.ogType}">`,
    `<meta property="og:site_name" content="Koinote">`,
    `<meta property="og:locale" content="${HTML_LANG[meta.locale].replace("-", "_")}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
  );
  if (meta.jsonLd) {
    tags.push(`<script type="application/ld+json" id="${PAGE_STRUCTURED_DATA_ID}">${jsonForScript(meta.jsonLd)}</script>`);
  }
  if (meta.faqs) {
    tags.push(`<script type="application/ld+json" id="${FAQ_STRUCTURED_DATA_ID}">${jsonForScript(faqStructuredData(meta.faqs))}</script>`);
  }
  if (meta.pricing?.prices.length) {
    tags.push(`<script type="application/json" id="${BILLING_PRICING_DATA_ID}">${jsonForScript(meta.pricing)}</script>`);
  }
  if (meta.homeStats !== undefined) {
    tags.push(`<script type="application/json" id="${HOME_STATS_DATA_ID}">${jsonForScript(meta.homeStats)}</script>`);
  }
  tags.push(STATIC_HEAD);

  // 替换值一律用函数形式：文案里的 $& / $1 不能被当成正则替换模式
  return template
    .replace(
      /<html([^>]*?)\slang="[^"]*"/i,
      (_m, attrs: string) => `<html${attrs} lang="${HTML_LANG[meta.locale]}" data-seo-locale="${meta.locale}"`,
    )
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${title}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?>/i, () => `<meta name="description" content="${description}" />`)
    .replace("</head>", () => `    ${tags.join("\n    ")}\n  </head>`)
    .replace(
      /<div id="root"><\/div>/,
      () => `<div id="root"><main class="seo-static">${meta.body}</main></div>`,
    );
}

function structuredData(page: PublicPage, ctx: RenderContext, meta: { title: string; description: string }, url: string) {
  const home = `${ctx.origin}/`;
  if (page === "home") {
    return homeStructuredData(ctx.t, ctx.locale, ctx.origin);
  }
  if (page === "aiGuide" || page === "aiCase") {
    return aiAssistantStructuredData(page, ctx.t, ctx.locale, url);
  }
  if (page === "compare" || isPublicCompareId(page)) {
    return compareStructuredData(page, ctx.t, ctx.locale, url);
  }
  const crumbs: Array<{ name: string; item: string }> = [{ name: ctx.t.footer.home, item: home }];
  const path = PUBLIC_PAGE_PATHS[page];
  if (path.startsWith("/docs/")) {
    crumbs.push({ name: ctx.t.footer.docsCenter, item: `${ctx.origin}${PUBLIC_PAGE_PATHS.docs}` });
  } else if (path.startsWith("/questions/")) {
    crumbs.push({ name: publicQuestions[ctx.locale].title, item: `${ctx.origin}${PUBLIC_PAGE_PATHS.questions}` });
  }
  crumbs.push({ name: meta.title.replace(/ — Koinote$/, ""), item: url });
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.item,
    })),
  };
  if (page !== "pricing") return breadcrumb;
  const price = ctx.membershipPrice;
  const currency = (price?.currency ?? DEFAULT_CURRENCY_BY_LOCALE[ctx.locale]).toUpperCase();
  const offers = [{
    "@type": "Offer",
    name: ctx.t.pricing.freeName,
    description: ctx.t.pricing.freeDescription,
    price: "0",
    priceCurrency: currency,
    url,
  }];
  if (price) {
    offers.push({
      "@type": "Offer",
      name: ctx.t.pricing.lifetimeName,
      description: ctx.t.pricing.lifetimePeriod,
      price: billingPriceAmount(price.amount, price.currency),
      priceCurrency: currency,
      url,
    });
  }
  return {
    "@context": "https://schema.org",
    "@graph": [breadcrumb, {
      "@type": "SoftwareApplication",
      name: "Koinote",
      url: home,
      description: meta.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web, macOS, Windows",
      offers,
    }],
  };
}

// ── 请求处理 ───────────────────────────────────────────────────────────

/** 取 SPA 外壳。去掉条件请求头：304 没有正文，后面没法注入 */
async function fetchShell(request: Request, env: SeoEnv): Promise<Response> {
  const headers = new Headers(request.headers);
  for (const name of ["if-none-match", "if-modified-since", "if-match", "if-range", "range"]) {
    headers.delete(name);
  }
  return env.ASSETS.fetch(new Request(new URL("/", request.url), { method: "GET", headers }));
}

function htmlResponse(
  request: Request,
  shell: Response,
  html: string,
  status: number,
  extra: Record<string, string> = {},
): Response {
  const headers = new Headers(shell.headers);
  headers.set("content-type", "text/html; charset=UTF-8");
  // 正文按路由和语言变了，静态资源的 ETag 不再对应
  headers.delete("etag");
  headers.delete("content-length");
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(request.method === "HEAD" ? null : html, { status, headers });
}

/**
 * 404：仍给 SPA 外壳（前端会渲染 NotFoundPage），但标题、语言和一段静态说明
 * 先在边缘写好，不执行 JS 的访客也看得懂。不加 canonical / OG：这页不该被收录或分享。
 */
export function notFoundResponse(request: Request, shell: Response, template: string): Response {
  const url = new URL(request.url);
  const explicit = requestedLocale(url);
  const locale = explicit ?? acceptLanguageLocale(request.headers.get("accept-language"));
  const t = MESSAGES[locale];
  const html = template
    .replace(
      /<html([^>]*?)\slang="[^"]*"/i,
      (_m, attrs: string) => `<html${attrs} lang="${HTML_LANG[locale]}" data-seo-locale="${locale}" data-page-not-found`,
    )
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHTML(notFoundTitle(t))}</title>`)
    .replace("</head>", () => `    ${STATIC_HEAD}\n  </head>`)
    .replace(
      /<div id="root"><\/div>/,
      () =>
        `<div id="root"><main class="seo-static">${h1(t.notFound.title)}${p(t.notFound.description)}<p>${link(
          "/",
          t.notFound.backHome,
        )} · ${link(PUBLIC_PAGE_PATHS.docs, t.notFound.openDocs)}</p></main></div>`,
    );
  return htmlResponse(request, shell, html, 404, {
    "x-robots-tag": "noindex",
    ...(explicit ? {} : { vary: "Accept-Language" }),
  });
}

async function withRobots(request: Request, env: SeoEnv, status: number): Promise<Response> {
  const shell = await fetchShell(request, env);
  if (!shell.ok) return shell;
  return htmlResponse(request, shell, await shell.text(), status, { "x-robots-tag": "noindex" });
}

async function renderPublicPage(page: PublicPage, request: Request, env: SeoEnv): Promise<Response> {
  const url = new URL(request.url);
  const explicit = requestedLocale(url);
  const locale = explicit ?? acceptLanguageLocale(request.headers.get("accept-language"));
  const ctx: RenderContext = {
    t: MESSAGES[locale],
    locale,
    explicitLocale: explicit !== null,
    origin: url.origin,
    env,
    request,
  };
  const path = PUBLIC_PAGE_PATHS[page];
  const canonical = `${url.origin}${path}${explicit ? `?lang=${explicit}` : ""}`;
  const meta = publicPageMeta(page, ctx.t, locale);
  const [shell, pricing, homeStatsResponse] = await Promise.all([
    fetchShell(request, env),
    page === "pricing" ? publicPricing(ctx) : undefined,
    page === "home" ? backendJSON<unknown>(ctx, HOME_STATS_PATH, { optional: true }) : undefined,
  ]);
  if (!shell.ok) return shell;
  if (page === "home") ctx.homeStats = parseHomeStats(homeStatsResponse?.data);
  if (page === "pricing") {
    ctx.pricing = pricing;
    const prices = ctx.pricing?.prices ?? [];
    if (prices.length > 0) {
      const localePrice = billingPriceFor(prices, DEFAULT_CURRENCY_BY_LOCALE[locale], prices[0]);
      ctx.membershipPrice = billingPriceFor(prices, url.searchParams.get("currency") ?? localePrice.currency, localePrice);
    }
  }
  // 定价页的问答已由 pageBody 用 h3 渲染，这里只补 FAQPage，避免正文重复。
  // 问答子页的 H1 和答案就是可见问答，FAQPage 复用同一份数据，不再重复渲染。
  const question = isPublicQuestionId(page) ? publicQuestions[locale].items[page] : undefined;
  const faqs = question
    ? [{ question: question.question, answer: question.answer }]
    : page === "faq"
      ? publicFaqEntries(ctx.t)
      : page === "home" || page === "mcpGuide" || page === "aiGuide" || page === "pricing"
        ? ctx.t[page].faqs
        : undefined;
  const faqBody = faqs && page !== "pricing" && page !== "faq" && !question ? renderFaq(ctx.t.aiGuide.faqTitle, faqs) : "";
  const body = await pageBody(page, ctx, faqBody);
  let html = renderDocument(await shell.text(), url.origin, {
    locale,
    title: meta.title,
    description: meta.description,
    canonical,
    alternatesPath: path,
    ogType: "website",
    jsonLd: structuredData(page, ctx, meta, canonical),
    faqs,
    pricing: ctx.pricing,
    homeStats: ctx.homeStats,
    body: body + siteNav(ctx),
  });
  const noindex = page === "repositories" && repositoryDirectoryNoindex(url.searchParams);
  if (noindex) {
    html = html.replace("</head>", '<meta name="robots" content="noindex,follow" data-repository-directory-robots>\n</head>');
  }
  // x-default 的内容随 Accept-Language 变，告诉缓存别把一种语言发给所有人
  return htmlResponse(request, shell, html, 200, {
    ...(!explicit ? { vary: "Accept-Language" } : {}),
    ...(noindex ? { "x-robots-tag": "noindex,follow" } : {}),
  });
}

function repositoryFallbackResponse(id: string, request: Request, shell: Response, template: string): Response {
  const canonical = escapeHTML(`${new URL(request.url).origin}/repositories/${id}`);
  const html = template.replace("</head>", () => `<link rel="canonical" href="${canonical}">
</head>`);
  return htmlResponse(request, shell, html, 200, { "x-robots-tag": "noindex", "cache-control": "no-store" });
}

/** SEO 渲染异常时仍返回可恢复的仓库外壳，并去掉旧静态资源的条件请求头。 */
export async function renderRepositoryFallback(id: string, request: Request, env: SeoEnv): Promise<Response> {
  const shell = await fetchShell(request, env);
  if (!shell.ok) return shell;
  const template = (await shell.text()).replace("</head>", () => `${REPOSITORY_ROBOTS_META}
</head>`);
  return repositoryFallbackResponse(id, request, shell, template);
}

async function renderRepositoryPage(id: string, request: Request, env: SeoEnv): Promise<Response> {
  const url = new URL(request.url);
  const explicit = requestedLocale(url);
  const locale = explicit ?? acceptLanguageLocale(request.headers.get("accept-language"));
  const labels = MESSAGES[locale].agentWorkspace;
  const [shell, detail] = await Promise.all([
    fetchShell(request, env),
    backendJSON<{ repository?: RepositoryDetail }>({ env, request }, `/api/agent/repositories/${id}`),
  ]);
  if (!shell.ok) return shell;
  const template = (await shell.text()).replace("</head>", () => `${REPOSITORY_ROBOTS_META}
</head>`);
  // 后端对不存在、已撤回或格式不对的 ID 返回 404/400
  if (detail?.status === 404 || detail?.status === 400) return notFoundResponse(request, shell, template);
  const repository = detail?.status === 200 ? detail.data?.repository : undefined;
  // 后端暂时不可用：保留 SPA 外壳与索引指令，让前端自己重试。
  if (!repository || !text(repository.name)) {
    return repositoryFallbackResponse(id, request, shell, template);
  }

  const robots = url.hostname.endsWith(".workers.dev") ? "noindex" : repositoryDetailRobots(url.search, repository);
  const originalDescription = repositoryIndexingDescription(repository);
  const summary = text(repository.description).trim() || labels.hubNoDescription;
  const description = clipDescription(summary);
  const files = (Array.isArray(repository.files) ? repository.files : [])
    .map((file) => text(file?.path))
    .filter(Boolean)
    .slice(0, 50);
  const html = renderDocument(template.replace(REPOSITORY_ROBOTS_META, `<meta name="robots" content="${robots}" data-repository-robots>`), url.origin, {
    locale,
    title: repositoryPageTitle(repository.name, MESSAGES[locale]),
    description,
    canonical: `${url.origin}/repositories/${id}`,
    ogType: "article",
    body: [
      p(labels.publicRepositories),
      h1(repository.name),
      p(summary),
      originalDescription ? section(labels.repositoryOriginalDescription, `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeHTML(originalDescription)}</p>`) : "",
      text(repository.license) ? p(`${labels.licenseLabel}: ${text(repository.license)}`) : "",
      files.length ? section(labels.filesTitle, ul(files)) : "",
      `<p>${link(PUBLIC_PAGE_PATHS.repositories, labels.publicRepositories)}</p>`,
    ].join(""),
  });
  return htmlResponse(request, shell, html, 200, {
    "x-robots-tag": robots,
    "cache-control": "no-store",
    ...(explicit ? {} : { vary: "Accept-Language" }),
  });
}

// 搜索与答案引擎爬虫放行；训练爬虫整站禁止。搜索组和 * 组都只保留站点现有规则：
// 只挡 /mcp 本身，不挡 /api/（Google 渲染页面要读数据），也不挡应用页（靠 noindex）。
const SEARCH_CRAWLERS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Bingbot", "Googlebot"];
const TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "CCBot",
  "Applebot-Extended",
  "Bytespider",
  "Amazonbot",
  "Meta-ExternalAgent",
  "cohere-ai",
  "Diffbot",
];

function robotsGroup(agents: string[], rules: string[]): string {
  return [...agents.map((agent) => `User-agent: ${agent}`), ...rules].join("\n");
}

function robotsTxt(origin: string, previewHost: boolean): Response {
  const body = previewHost
    ? // workers.dev 预览地址整站不收录，免得和正式域名抢 canonical
      "User-agent: *\nDisallow: /\n"
    : [
        robotsGroup(SEARCH_CRAWLERS, ["Disallow: /mcp$"]),
        "",
        robotsGroup(TRAINING_CRAWLERS, ["Disallow: /"]),
        "",
        // 不挡 /api/：Google 渲染页面时同样遵守 robots.txt，挡了之后仓库页、价格页
        // 的数据请求全部失败，渲染结果是报错态。应用页也不在这里挡：被 Disallow 的
        // 页面爬虫看不到 noindex。不收录由响应头负责。
        // 只挡 MCP 端点本身。不加 $ 是前缀匹配，会连 /mcp/activity 一起挡住
        robotsGroup(["*"], ["Disallow: /mcp$"]),
        "",
        `Sitemap: ${origin}/sitemap.xml`,
        "",
      ].join("\n");
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=UTF-8", "cache-control": "public, max-age=3600" },
  });
}

/** sitemap 的 lastmod 只输出 W3C Datetime 的日期部分；缺失、非法或 Go 零值时间省略该字段。 */
function sitemapLastmod(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]|$)/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 2000 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return undefined;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** /changelog 的最新日期：版本标题日期与条目括注日期取最大者，解析不到时用手维护值。 */
function changelogLastmod(): string {
  let latest = "";
  for (const release of parseChangelog(CHANGELOGS.en.markdown)) {
    const dates = [
      release.date,
      ...release.sections.flatMap((section) =>
        section.entries.flatMap((entry) => entry.match(/\d{4}-\d{2}-\d{2}/g) ?? []),
      ),
    ];
    for (const date of dates) if (date && date > latest) latest = date;
  }
  return latest || PUBLIC_PAGE_LASTMOD.changelog;
}

async function sitemapXml(request: Request, env: SeoEnv): Promise<Response> {
  const origin = new URL(request.url).origin;
  const entries: string[] = [];
  const changelogDate = changelogLastmod();
  for (const [page, path] of Object.entries(PUBLIC_PAGE_PATHS) as Array<[PublicPage, string]>) {
    const lastmod = page === "changelog" ? changelogDate : PUBLIC_PAGE_LASTMOD[page];
    const alternates = [
      ...LOCALES.map(
        (locale) =>
          `<xhtml:link rel="alternate" hreflang="${HTML_LANG[locale]}" href="${escapeHTML(`${origin}${path}?lang=${locale}`)}"/>`,
      ),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeHTML(`${origin}${path}`)}"/>`,
    ].join("");
    // hreflang 组里的每个 URL 都要各自列出整组 alternates；lastmod 同一页共用
    for (const loc of [`${origin}${path}`, ...LOCALES.map((locale) => `${origin}${path}?lang=${locale}`)]) {
      entries.push(`<url><loc>${escapeHTML(loc)}</loc><lastmod>${lastmod}</lastmod>${alternates}</url>`);
    }
  }

  // 纯文本资源没有语言版本，不输出 hreflang，也不加 ?lang=。
  for (const [path, lastmod] of [
    ...Object.entries(LLMS_FILE_LASTMOD),
    ...Object.entries(AGENT_DOC_LASTMOD),
  ]) {
    entries.push(`<url><loc>${escapeHTML(`${origin}${path}`)}</loc><lastmod>${lastmod}</lastmod></url>`);
  }

  const feed = await backendJSON<{ repositories?: Array<{ workspaceId?: number; indexable?: boolean; updatedAt?: unknown }> }>(
    { env, request }, "/api/agent/repositories/sitemap?indexable=true",
  );
  const repositories = new Map<number, string | undefined>();
  if (feed?.status === 200 && Array.isArray(feed.data?.repositories)) {
    for (const entry of feed.data.repositories) {
      if (entry?.indexable === true && Number.isSafeInteger(entry.workspaceId) && entry.workspaceId! > 0) {
        // 同一 id 重复出现时保留任意一条合法日期；后端正常返回已去重
        repositories.set(entry.workspaceId!, sitemapLastmod(entry.updatedAt) ?? repositories.get(entry.workspaceId!));
      }
      if (repositories.size === 45000) break;
    }
  }
  for (const [id, lastmod] of repositories) {
    // updatedAt 缺失或非法只丢 lastmod，条目照常输出
    entries.push(`<url><loc>${escapeHTML(`${origin}/repositories/${id}`)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
`;
  return new Response(request.method === "HEAD" ? null : xml, {
    headers: { "content-type": "application/xml; charset=UTF-8", "cache-control": "no-store" },
  });
}

/**
 * 处理 GET/HEAD 的页面请求。返回 null 表示与 SEO 无关（静态资源等），
 * 由调用方继续走 ASSETS。
 */
export async function handleSeoRequest(request: Request, env: SeoEnv): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const previewHost = url.hostname.endsWith(".workers.dev");
  const response = await routeSeoRequest(request, env, url, previewHost);
  if (!response || !previewHost) return response;
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function routeSeoRequest(
  request: Request,
  env: SeoEnv,
  url: URL,
  previewHost: boolean,
): Promise<Response | null> {
  const { pathname } = url;

  if (pathname === "/llms.txt") return llmsTxt(request);
  if (pathname === "/llms-full.txt") return llmsFullTxt(request);
  if (pathname === "/agents.md") return agentsMarkdown(request);
  if (pathname === "/SKILL.md") return skillMarkdown(request);
  if (pathname === "/robots.txt") return robotsTxt(url.origin, previewHost);
  if (pathname === "/sitemap.xml") return sitemapXml(request, env);

  // /pricing/、/Pricing 与 /pricing 是同一页，301 到规范地址，避免收录出重复 URL
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
  const route = classifyPath(trimmed);
  if (route) {
    const canonical = canonicalPathFor(route, trimmed);
    if (canonical !== pathname) return Response.redirect(`${url.origin}${canonical}${url.search}`, 301);
  }
  if (route?.kind === "public") return renderPublicPage(route.page, request, env);
  if (route?.kind === "repository") return renderRepositoryPage(route.id, request, env);
  if (route?.kind === "app") return withRobots(request, env, 200);

  // 不认识且不带扩展名的路径只可能落到 SPA 兜底。剥掉条件请求头再取外壳：
  // 以前被收录的软 404 地址，爬虫复查时会带旧 ETag，直接转发会拿到 304，
  // 收录永远清不掉。
  if (!/\.[A-Za-z0-9]+$/.test(pathname)) {
    const shell = await fetchShell(request, env);
    if (!shell.ok) return shell;
    return notFoundResponse(request, shell, await shell.text());
  }

  // 带扩展名的可能是真实静态文件（public/ 下的图片等），原样转发，条件请求照常 304；
  // 不存在时 SPA 兜底返回的 index.html 改成 404
  const asset = await env.ASSETS.fetch(request);
  const type = asset.headers.get("content-type") ?? "";
  const isShell = type.includes("text/html");
  if (isShell && asset.ok) return notFoundResponse(request, asset, await asset.text());

  // Keep fingerprinted Vite scripts and styles. Plain assets can change at
  // the same URL, and missing assets may have received the SPA shell above.
  const hashed = /^\/assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8}\.(js|css)$/.exec(pathname);
  const matchesType = hashed?.[1] === "css" ? type.startsWith("text/css") : /^(?:text|application)\/javascript\b/.test(type);
  if (
    !hashed || request.headers.has("authorization") || request.headers.has("range") ||
    asset.headers.has("set-cookie") ||
    (asset.status !== 304 && !(asset.status === 200 && matchesType))
  ) return asset;

  const headers = new Headers(asset.headers);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(asset.body, { status: asset.status, headers });
}
