import type { Locale } from "./i18n/types";

// /compare 的公开内容。与 publicQuestions.ts 同一套做法：Worker 首屏与 SPA
// 共用这份四语文案，页面正文和元数据都从这里生成，避免两边各写一份后悄悄不一致。
// 竞品价格与能力只写官网可核对的事实，每格都带来源；核查日期见 checkedAt。
export const COMPARE_CHECKED_AT = "2026-12-12";

export const PUBLIC_COMPARE_IDS = ["notion", "obsidian", "logseq"] as const;

export const COMPARE_DIMENSIONS = ["pricing", "mcp", "localCloud", "export"] as const;

export type PublicCompareId = (typeof PUBLIC_COMPARE_IDS)[number];

export function isPublicCompareId(value: unknown): value is PublicCompareId {
  return PUBLIC_COMPARE_IDS.some((id) => id === value);
}

export const PUBLIC_COMPARE_PATHS = Object.fromEntries(
  PUBLIC_COMPARE_IDS.map((id) => [id, `/compare/${id}`]),
) as Record<PublicCompareId, string>;

export function publicComparePath(id: PublicCompareId) {
  return `/compare/${id}` as const;
}

/** 对比页允许链接的 Koinote 站内页面。少写路径会在测试里报错。 */
export type CompareLinkPath = "/pricing" | "/docs/mcp" | "/download" | "/docs";

export type CompareCell = {
  text: string;
  /** Koinote 一侧指向站内页面；竞品一侧为空 */
  link?: { path: CompareLinkPath; label: string };
  /** 竞品一侧的官方出处；Koinote 一侧为空 */
  source?: { label: string; url: string };
};

export type CompareDimension = (typeof COMPARE_DIMENSIONS)[number];

export type CompareRow = {
  label: string;
  koinote: CompareCell;
  competitor: CompareCell;
};

export type CompareDetailCopy = {
  title: string;
  description: string;
  intro: string;
  tableCaption: string;
  columns: { dimension: string; koinote: string };
  rows: Record<CompareDimension, CompareRow>;
  back: string;
  /** 例如「核查于」；与 checkedAt 一起渲染成完整日期说明 */
  checkedLabel: string;
  checkedAt: string;
  note: string;
};

export type CompareIndexCopy = {
  title: string;
  description: string;
  intro: string;
  /** 首页和 /pricing 的内链文字，保持同一句 */
  linkLabel: string;
  items: Record<PublicCompareId, { name: string; summary: string; cta: string }>;
  koinoteLinks: Array<{ path: CompareLinkPath; label: string }>;
  footer: string;
};

type DetailInput = {
  title: string;
  description: string;
  intro: string;
  tableCaption: string;
  dimensionLabel: string;
  koinoteLabel: string;
  labels: Record<CompareDimension, string>;
  koinote: Record<CompareDimension, CompareCell>;
  competitor: Record<CompareDimension, CompareCell>;
  back: string;
  checkedLabel: string;
  note: string;
};

/** 四个维度固定，防止某个语言漏掉一行还通过类型检查。 */
function detailCopy(input: DetailInput): CompareDetailCopy {
  return {
    title: input.title,
    description: input.description,
    intro: input.intro,
    tableCaption: input.tableCaption,
    columns: { dimension: input.dimensionLabel, koinote: input.koinoteLabel },
    rows: {
      pricing: { label: input.labels.pricing, koinote: input.koinote.pricing, competitor: input.competitor.pricing },
      mcp: { label: input.labels.mcp, koinote: input.koinote.mcp, competitor: input.competitor.mcp },
      localCloud: {
        label: input.labels.localCloud,
        koinote: input.koinote.localCloud,
        competitor: input.competitor.localCloud,
      },
      export: { label: input.labels.export, koinote: input.koinote.export, competitor: input.competitor.export },
    },
    back: input.back,
    checkedLabel: input.checkedLabel,
    checkedAt: COMPARE_CHECKED_AT,
    note: input.note,
  };
}

// 竞品官网与官方文档。核查日期统一为 COMPARE_CHECKED_AT。
const NOTION_PRICING = "https://www.notion.com/pricing";
const NOTION_MCP = "https://developers.notion.com/guides/mcp/tools-faqs";
const NOTION_EXPORT = "https://www.notion.com/help/export-your-content";
const OBSIDIAN_PRICING = "https://obsidian.md/pricing";
const OBSIDIAN_PLUGINS = "https://obsidian.md/plugins";
const OBSIDIAN_HOME = "https://obsidian.md/";
const LOGSEQ_HOME = "https://logseq.com/";
const LOGSEQ_SYNC = "https://github.com/logseq/docs/blob/master/pages/Logseq%20Sync.md";
const LOGSEQ_MCP = "https://github.com/logseq/docs/blob/master/db-version.md#mcp-server";
const LOGSEQ_EXPORT = "https://github.com/logseq/docs/blob/master/pages/Export.md";

const ZH_KOINOTE: Record<CompareDimension, CompareCell> = {
  pricing: {
    text: "免费版可编辑、同步、图床、导出和只读分享，并保存 1 份加密配置快照；文档 MCP、仓库 MCP 与站内 AI 助手需要一次性付费的终身会员。",
    link: { path: "/pricing", label: "查看 Koinote 价格" },
  },
  mcp: {
    text: "官方 Streamable HTTP 端点 https://koinote.app/mcp，使用文档 PAT 作为 Bearer 凭证，提供只读、读写、仅发布三种令牌；只支持 OAuth 的客户端不能直连。",
    link: { path: "/docs/mcp", label: "阅读 MCP 接入文档" },
  },
  localCloud: {
    text: "Web 端走云端同步；桌面端（macOS / Windows）支持本地优先和完全本地加密模式。联网 Agent、云同步与发布需要云端模式。",
    link: { path: "/download", label: "下载桌面端" },
  },
  export: {
    text: "可导出 Markdown、HTML、DOCX、PDF，并用只读链接分享文档。",
    link: { path: "/docs", label: "查看文档中心" },
  },
};

const ZH_LABELS: Record<CompareDimension, string> = {
  pricing: "定价",
  mcp: "MCP 与 Agent 接入",
  localCloud: "本地与云端",
  export: "导出",
};

const ZH_PAGES: Record<PublicCompareId, CompareDetailCopy> = {
  notion: detailCopy({
    title: "Koinote 与 Notion 对比",
    description:
      "Koinote 与 Notion 在定价、MCP、本地与云端、导出上的差异：Notion 偏团队协作与数据库，Koinote 面向个人写作与 Agent 协作。",
    intro:
      "Notion 适合需要团队协作、数据库和一体化工作区的团队；Koinote 面向个人写作者，把 Markdown 文档、公众号排版和 MCP 接入放在一个更轻的流程里。",
    tableCaption: "Koinote 与 Notion 四维对比",
    dimensionLabel: "维度",
    koinoteLabel: "Koinote",
    labels: ZH_LABELS,
    koinote: ZH_KOINOTE,
    competitor: {
      pricing: {
        text: "Free $0、Plus $10、Business $20，均为每席位每月（Notion 定价页默认显示年付价）；Enterprise 为定制报价。AI 额度含在套餐内：Free 与 Plus 为有限试用，Business 每席位每月 1,500 standard credits。",
        source: { label: "Notion 定价页", url: NOTION_PRICING },
      },
      mcp: {
        text: "官方托管 Notion MCP（https://mcp.notion.com/mcp），支持 OAuth 连接；所有套餐可用，MCP 令牌仅 Business 和 Enterprise 工作区可创建。",
        source: { label: "Notion MCP 文档", url: NOTION_MCP },
      },
      localCloud: {
        text: "以云端工作区为主；桌面端和移动端可把页面下载到本地离线查看，付费套餐会自动下载最近访问和收藏的页面。",
        source: { label: "Notion 定价页（Offline）", url: NOTION_PRICING },
      },
      export: {
        text: "可导出 PDF、HTML、Markdown & CSV（数据库导出为 CSV），也能导出整个工作区。",
        source: { label: "Notion 导出说明", url: NOTION_EXPORT },
      },
    },
    back: "全部对比",
    checkedLabel: "核查于",
    note: "本页竞品信息核查于 2026-12-12，价格与套餐以 Notion 官网为准。",
  }),
  obsidian: detailCopy({
    title: "Koinote 与 Obsidian 对比",
    description:
      "Koinote 与 Obsidian 在定价、MCP、本地与云端、导出上的差异：Obsidian 把 Markdown 留在本机，Koinote 提供云同步与托管 MCP。",
    intro:
      "Obsidian 适合希望笔记完全留在本机、用插件自行搭建工作流的用户；Koinote 提供开箱即用的 Markdown 编辑、云同步、网页发布和托管 MCP 接入。",
    tableCaption: "Koinote 与 Obsidian 四维对比",
    dimensionLabel: "维度",
    koinoteLabel: "Koinote",
    labels: ZH_LABELS,
    koinote: ZH_KOINOTE,
    competitor: {
      pricing: {
        text: "个人使用免费，无需注册。Sync $4 / 用户 / 月（年付）或 $5 / 用户 / 月（月付）；Publish $8 / 站点 / 月（年付）或 $10 / 站点 / 月（月付）；Commercial 授权 $50 / 用户 / 年；Catalyst $25 一次性。",
        source: { label: "Obsidian 定价页", url: OBSIDIAN_PRICING },
      },
      mcp: {
        text: "官网未提供官方 MCP；插件目录中的相关插件由社区维护，不属于官方支持。",
        source: { label: "Obsidian 插件目录", url: OBSIDIAN_PLUGINS },
      },
      localCloud: {
        text: "笔记以纯文本 Markdown 文件保存在本机，不需要账号；Sync 与 Publish 是可选服务，Sync 使用端到端加密。",
        source: { label: "Obsidian 官网", url: OBSIDIAN_HOME },
      },
      export: {
        text: "笔记本身就是本机的 Markdown 文件，无需转换即可用其他工具打开。",
        source: { label: "Obsidian 官网", url: OBSIDIAN_HOME },
      },
    },
    back: "全部对比",
    checkedLabel: "核查于",
    note: "本页竞品信息核查于 2026-12-12，价格与服务以 Obsidian 官网为准。",
  }),
  logseq: detailCopy({
    title: "Koinote 与 Logseq 对比",
    description:
      "Koinote 与 Logseq 在定价、MCP、本地与云端、导出上的差异：Logseq 是本地优先的开源大纲工具，Koinote 侧重长文写作与托管 MCP。",
    intro:
      "Logseq 适合喜欢大纲笔记、双向链接和开源本地工具的用户；Koinote 侧重 Markdown 长文写作、公众号排版和托管式 MCP，桌面端同样提供本地模式。",
    tableCaption: "Koinote 与 Logseq 四维对比",
    dimensionLabel: "维度",
    koinoteLabel: "Koinote",
    labels: ZH_LABELS,
    koinote: ZH_KOINOTE,
    competitor: {
      pricing: {
        text: "应用开源，个人使用免费。Logseq Sync 仍是 Beta 的付费功能：官方文档写明面向 Open Collective 赞助者，Backer $5 / 月、Sponsor $15 / 月，并支持自托管。",
        source: { label: "Logseq Sync 文档", url: LOGSEQ_SYNC },
      },
      mcp: {
        text: "官方 DB 版文档提供可选的本地 MCP 服务，可在桌面端或 CLI 对当前图谱开启，通过本机 HTTP 端点 127.0.0.1:12315/mcp 和 Bearer 令牌连接，不是托管云端点。",
        source: { label: "Logseq MCP 文档", url: LOGSEQ_MCP },
      },
      localCloud: {
        text: "本地优先，笔记以 Markdown 文件保存在本机；跨设备同步使用可选的 Logseq Sync（Beta，付费）。",
        source: { label: "Logseq 官网", url: LOGSEQ_HOME },
      },
      export: {
        text: "图谱可导出为 Standard Markdown、EDN、JSON、OPML 和 HTML；单页还可导出文本、OPML、HTML 或 PNG。",
        source: { label: "Logseq 导出文档", url: LOGSEQ_EXPORT },
      },
    },
    back: "全部对比",
    checkedLabel: "核查于",
    note: "本页竞品信息核查于 2026-12-12，价格与功能以 Logseq 官网为准。",
  }),
};

const EN_KOINOTE: Record<CompareDimension, CompareCell> = {
  pricing: {
    text: "The free plan covers editing, sync, image hosting, export, read-only sharing and one encrypted config snapshot. Document MCP, repository MCP and the built-in AI assistant require the one-time lifetime membership.",
    link: { path: "/pricing", label: "See Koinote pricing" },
  },
  mcp: {
    text: "Official Streamable HTTP endpoint https://koinote.app/mcp with a document PAT as the Bearer credential. Read-only, read-write and publish tokens are available; clients that only support OAuth cannot connect.",
    link: { path: "/docs/mcp", label: "Read the MCP guide" },
  },
  localCloud: {
    text: "The web app syncs to the cloud. The desktop apps (macOS and Windows) support local-first use and a fully local encrypted mode. Online agents, cloud sync and publishing need cloud mode.",
    link: { path: "/download", label: "Download the desktop app" },
  },
  export: {
    text: "Export Markdown, HTML, DOCX and PDF, and share documents with read-only links.",
    link: { path: "/docs", label: "Browse the documentation" },
  },
};

const EN_LABELS: Record<CompareDimension, string> = {
  pricing: "Pricing",
  mcp: "MCP and agent access",
  localCloud: "Local and cloud",
  export: "Export",
};

const EN_PAGES: Record<PublicCompareId, CompareDetailCopy> = {
  notion: detailCopy({
    title: "Koinote vs. Notion",
    description:
      "Koinote and Notion compared on pricing, MCP access, local and cloud use, and export: Notion for team databases, Koinote for personal writing and agents.",
    intro:
      "Notion suits teams that need collaboration, databases and an all-in-one workspace. Koinote targets individual writers who want Markdown documents, WeChat formatting and MCP access in a lighter workflow.",
    tableCaption: "Koinote and Notion at a glance",
    dimensionLabel: "Dimension",
    koinoteLabel: "Koinote",
    labels: EN_LABELS,
    koinote: EN_KOINOTE,
    competitor: {
      pricing: {
        text: "Free $0, Plus $10 and Business $20 per seat per month (the Notion pricing page shows yearly billing by default); Enterprise is custom-priced. AI allowances are included: Free and Plus get a limited trial, Business gets 1,500 standard credits per seat per month.",
        source: { label: "Notion pricing", url: NOTION_PRICING },
      },
      mcp: {
        text: "Official hosted Notion MCP (https://mcp.notion.com/mcp) with OAuth connections. It works on every plan, but only Business and Enterprise workspaces can create MCP tokens.",
        source: { label: "Notion MCP docs", url: NOTION_MCP },
      },
      localCloud: {
        text: "Primarily a cloud workspace. The desktop and mobile apps can download pages for offline use, and paid plans automatically download recent and favourite pages.",
        source: { label: "Notion pricing (Offline)", url: NOTION_PRICING },
      },
      export: {
        text: "Export PDF, HTML, Markdown & CSV (databases as CSV) or the entire workspace.",
        source: { label: "Notion export guide", url: NOTION_EXPORT },
      },
    },
    back: "All comparisons",
    checkedLabel: "Checked",
    note: "Notion details on this page were checked on 2026-12-12; refer to Notion's official site for current prices and plans.",
  }),
  obsidian: detailCopy({
    title: "Koinote vs. Obsidian",
    description:
      "Koinote and Obsidian compared on pricing, MCP, local and cloud use, and export: Obsidian keeps Markdown local; Koinote adds sync and hosted MCP.",
    intro:
      "Obsidian suits users who want their notes entirely on their own device and a workflow built from plugins. Koinote provides Markdown editing, cloud sync, web publishing and hosted MCP access out of the box.",
    tableCaption: "Koinote and Obsidian at a glance",
    dimensionLabel: "Dimension",
    koinoteLabel: "Koinote",
    labels: EN_LABELS,
    koinote: EN_KOINOTE,
    competitor: {
      pricing: {
        text: "Free for personal use, with no sign-up. Sync $4 per user per month billed yearly or $5 billed monthly; Publish $8 per site per month billed yearly or $10 billed monthly; Commercial licence $50 per user per year; Catalyst $25 one-time.",
        source: { label: "Obsidian pricing", url: OBSIDIAN_PRICING },
      },
      mcp: {
        text: "No official MCP is offered; related plugins in the directory are maintained by the community and are not officially supported.",
        source: { label: "Obsidian plugin directory", url: OBSIDIAN_PLUGINS },
      },
      localCloud: {
        text: "Notes are stored locally as plain-text Markdown files and need no account. Sync and Publish are optional services; Sync uses end-to-end encryption.",
        source: { label: "Obsidian website", url: OBSIDIAN_HOME },
      },
      export: {
        text: "Notes are already Markdown files on your device, so other tools can open them without conversion.",
        source: { label: "Obsidian website", url: OBSIDIAN_HOME },
      },
    },
    back: "All comparisons",
    checkedLabel: "Checked",
    note: "Obsidian details on this page were checked on 2026-12-12; refer to Obsidian's official site for current prices and services.",
  }),
  logseq: detailCopy({
    title: "Koinote vs. Logseq",
    description:
      "Koinote and Logseq compared on pricing, MCP, local and cloud use, and export: Logseq is a local-first open-source outliner; Koinote focuses on writing.",
    intro:
      "Logseq suits users who like outliner notes, bidirectional links and open-source local tools. Koinote focuses on long-form Markdown writing, WeChat formatting and hosted MCP, with a local mode on desktop.",
    tableCaption: "Koinote and Logseq at a glance",
    dimensionLabel: "Dimension",
    koinoteLabel: "Koinote",
    labels: EN_LABELS,
    koinote: EN_KOINOTE,
    competitor: {
      pricing: {
        text: "The app is open source and free for personal use. Logseq Sync is still a paid beta: the official docs list it for Open Collective contributors, Backer $5 per month and Sponsor $15 per month, and it can also be self-hosted.",
        source: { label: "Logseq Sync docs", url: LOGSEQ_SYNC },
      },
      mcp: {
        text: "The official docs for the DB version offer an optional local MCP server, enabled in the desktop app or CLI for the current graph; clients connect to the local HTTP endpoint 127.0.0.1:12315/mcp with a Bearer token. It is not a hosted cloud endpoint.",
        source: { label: "Logseq MCP docs", url: LOGSEQ_MCP },
      },
      localCloud: {
        text: "Local-first: notes are stored on your device as Markdown files. Cross-device sync uses optional Logseq Sync (beta, paid).",
        source: { label: "Logseq website", url: LOGSEQ_HOME },
      },
      export: {
        text: "Export a graph as Standard Markdown, EDN, JSON, OPML or HTML; a page can also be exported as text, OPML, HTML or PNG.",
        source: { label: "Logseq export docs", url: LOGSEQ_EXPORT },
      },
    },
    back: "All comparisons",
    checkedLabel: "Checked",
    note: "Logseq details on this page were checked on 2026-12-12; refer to Logseq's official site for current prices and features.",
  }),
};

const FR_KOINOTE: Record<CompareDimension, CompareCell> = {
  pricing: {
    text: "L’offre gratuite couvre l’édition, la synchronisation, l’hébergement d’images, l’export, le partage en lecture seule et un instantané de configuration chiffré. Le MCP documents, le MCP dépôts et l’assistant IA intégré nécessitent l’adhésion à vie, en paiement unique.",
    link: { path: "/pricing", label: "Voir les tarifs Koinote" },
  },
  mcp: {
    text: "Point d’accès officiel Streamable HTTP https://koinote.app/mcp avec un PAT de document comme identifiant Bearer. Des jetons lecture seule, lecture-écriture et publication sont disponibles ; les clients qui n’acceptent qu’OAuth ne peuvent pas se connecter.",
    link: { path: "/docs/mcp", label: "Lire le guide MCP" },
  },
  localCloud: {
    text: "L’application web synchronise dans le cloud. Les applications de bureau (macOS et Windows) prennent en charge le local d’abord et un mode entièrement local chiffré. Les agents en ligne, la synchronisation cloud et la publication nécessitent le mode cloud.",
    link: { path: "/download", label: "Télécharger l’application de bureau" },
  },
  export: {
    text: "Export Markdown, HTML, DOCX et PDF, et partage de documents par lien en lecture seule.",
    link: { path: "/docs", label: "Parcourir la documentation" },
  },
};

const FR_LABELS: Record<CompareDimension, string> = {
  pricing: "Tarifs",
  mcp: "MCP et accès agent",
  localCloud: "Local et cloud",
  export: "Export",
};

const FR_PAGES: Record<PublicCompareId, CompareDetailCopy> = {
  notion: detailCopy({
    title: "Koinote face à Notion",
    description:
      "Koinote et Notion comparés : tarifs, MCP, local et cloud, export. Notion vise les bases d’équipe, Koinote l’écriture personnelle et les agents.",
    intro:
      "Notion convient aux équipes qui ont besoin de collaboration, de bases de données et d’un espace de travail tout-en-un. Koinote s’adresse aux auteurs individuels qui veulent des documents Markdown, une mise en forme WeChat et un accès MCP dans un flux plus léger.",
    tableCaption: "Koinote et Notion en quatre points",
    dimensionLabel: "Critère",
    koinoteLabel: "Koinote",
    labels: FR_LABELS,
    koinote: FR_KOINOTE,
    competitor: {
      pricing: {
        text: "Free 0 $, Plus 10 $ et Business 20 $ par siège et par mois (la page tarifs de Notion affiche par défaut la facturation annuelle) ; Enterprise est sur devis. Les quotas d’IA sont inclus : Free et Plus ont un essai limité, Business reçoit 1 500 crédits standard par siège et par mois.",
        source: { label: "Tarifs Notion", url: NOTION_PRICING },
      },
      mcp: {
        text: "Notion MCP officiel hébergé (https://mcp.notion.com/mcp) avec connexion OAuth. Disponible sur toutes les offres, mais seuls les espaces Business et Enterprise peuvent créer des jetons MCP.",
        source: { label: "Documentation Notion MCP", url: NOTION_MCP },
      },
      localCloud: {
        text: "Espace de travail principalement cloud. Les applications de bureau et mobile permettent de télécharger des pages pour un usage hors ligne ; les offres payantes téléchargent automatiquement les pages récentes et favorites.",
        source: { label: "Tarifs Notion (Offline)", url: NOTION_PRICING },
      },
      export: {
        text: "Export PDF, HTML, Markdown & CSV (bases de données en CSV) ou de tout l’espace de travail.",
        source: { label: "Aide Notion : exporter", url: NOTION_EXPORT },
      },
    },
    back: "Toutes les comparaisons",
    checkedLabel: "Vérifié le",
    note: "Les informations sur Notion ont été vérifiées le 2026-12-12 ; les prix et offres en vigueur sont ceux du site officiel de Notion.",
  }),
  obsidian: detailCopy({
    title: "Koinote face à Obsidian",
    description:
      "Koinote et Obsidian comparés : tarifs, MCP, local et cloud, export. Obsidian garde les fichiers Markdown en local, Koinote ajoute synchronisation et MCP hébergé.",
    intro:
      "Obsidian convient aux utilisateurs qui veulent garder leurs notes entièrement en local et bâtir leur flux avec des plugins. Koinote propose l’édition Markdown, la synchronisation cloud, la publication web et un accès MCP hébergé, prêts à l’emploi.",
    tableCaption: "Koinote et Obsidian en quatre points",
    dimensionLabel: "Critère",
    koinoteLabel: "Koinote",
    labels: FR_LABELS,
    koinote: FR_KOINOTE,
    competitor: {
      pricing: {
        text: "Usage personnel gratuit, sans inscription. Sync 4 $ / utilisateur / mois en facturation annuelle ou 5 $ en mensuel ; Publish 8 $ / site / mois en annuel ou 10 $ en mensuel ; licence Commercial 50 $ / utilisateur / an ; Catalyst 25 $ en paiement unique.",
        source: { label: "Tarifs Obsidian", url: OBSIDIAN_PRICING },
      },
      mcp: {
        text: "Aucun MCP officiel n’est proposé ; les plugins associés du catalogue sont maintenus par la communauté et ne relèvent pas du support officiel.",
        source: { label: "Catalogue de plugins Obsidian", url: OBSIDIAN_PLUGINS },
      },
      localCloud: {
        text: "Les notes sont conservées localement en fichiers Markdown en texte brut, sans compte. Sync et Publish sont des services optionnels ; Sync utilise le chiffrement de bout en bout.",
        source: { label: "Site officiel Obsidian", url: OBSIDIAN_HOME },
      },
      export: {
        text: "Les notes sont déjà des fichiers Markdown locaux : aucun export n’est nécessaire pour les ouvrir dans un autre outil.",
        source: { label: "Site officiel Obsidian", url: OBSIDIAN_HOME },
      },
    },
    back: "Toutes les comparaisons",
    checkedLabel: "Vérifié le",
    note: "Les informations sur Obsidian ont été vérifiées le 2026-12-12 ; les prix et services en vigueur sont ceux du site officiel d’Obsidian.",
  }),
  logseq: detailCopy({
    title: "Koinote face à Logseq",
    description:
      "Koinote et Logseq comparés : tarifs, MCP, local et cloud, export. Logseq est un outil open source local en mode plan, Koinote privilégie l’écriture longue.",
    intro:
      "Logseq convient aux utilisateurs qui aiment les notes en mode plan, les liens bidirectionnels et les outils open source locaux. Koinote privilégie l’écriture Markdown longue, la mise en forme WeChat et un MCP hébergé, avec un mode local sur ordinateur.",
    tableCaption: "Koinote et Logseq en quatre points",
    dimensionLabel: "Critère",
    koinoteLabel: "Koinote",
    labels: FR_LABELS,
    koinote: FR_KOINOTE,
    competitor: {
      pricing: {
        text: "L’application est open source et gratuite en usage personnel. Logseq Sync reste une fonctionnalité payante en bêta : la documentation officielle l’ouvre aux contributeurs Open Collective, Backer 5 $ / mois et Sponsor 15 $ / mois, avec auto-hébergement possible.",
        source: { label: "Documentation Logseq Sync", url: LOGSEQ_SYNC },
      },
      mcp: {
        text: "La documentation officielle de la version DB propose un serveur MCP local en option, activable dans l’application de bureau ou la CLI pour le graphe courant ; les clients se connectent au point d’accès HTTP local 127.0.0.1:12315/mcp avec un jeton Bearer. Ce n’est pas un point d’accès cloud hébergé.",
        source: { label: "Documentation MCP Logseq", url: LOGSEQ_MCP },
      },
      localCloud: {
        text: "Local d’abord : les notes sont stockées en fichiers Markdown sur la machine. La synchronisation entre appareils passe par Logseq Sync (bêta, payant).",
        source: { label: "Site officiel Logseq", url: LOGSEQ_HOME },
      },
      export: {
        text: "Export du graphe en Standard Markdown, EDN, JSON, OPML et HTML ; une page peut aussi être exportée en texte, OPML, HTML ou PNG.",
        source: { label: "Documentation export Logseq", url: LOGSEQ_EXPORT },
      },
    },
    back: "Toutes les comparaisons",
    checkedLabel: "Vérifié le",
    note: "Les informations sur Logseq ont été vérifiées le 2026-12-12 ; les prix et fonctionnalités en vigueur sont ceux du site officiel de Logseq.",
  }),
};

const JA_KOINOTE: Record<CompareDimension, CompareCell> = {
  pricing: {
    text: "無料プランで編集、同期、画像ホスティング、エクスポート、読み取り専用の共有、暗号化された設定スナップショット1件を利用できます。ドキュメント MCP、リポジトリ MCP、内蔵 AI アシスタントは買い切りの終身会員が必要です。",
    link: { path: "/pricing", label: "Koinote の料金を見る" },
  },
  mcp: {
    text: "公式の Streamable HTTP エンドポイント https://koinote.app/mcp に、ドキュメント PAT を Bearer 認証情報として接続します。読み取り専用、読み書き、公開用の3種類のトークンがあります。OAuth のみに対応するクライアントは直接接続できません。",
    link: { path: "/docs/mcp", label: "MCP 接続ガイドを読む" },
  },
  localCloud: {
    text: "Web 版はクラウド同期です。デスクトップ版（macOS / Windows）はローカル優先と完全ローカル暗号化モードに対応します。オンラインのエージェント、クラウド同期、公開にはクラウドモードが必要です。",
    link: { path: "/download", label: "デスクトップ版をダウンロード" },
  },
  export: {
    text: "Markdown、HTML、DOCX、PDF に書き出し、読み取り専用リンクで共有できます。",
    link: { path: "/docs", label: "ドキュメントを見る" },
  },
};

const JA_LABELS: Record<CompareDimension, string> = {
  pricing: "料金",
  mcp: "MCP とエージェント接続",
  localCloud: "ローカルとクラウド",
  export: "エクスポート",
};

const JA_PAGES: Record<PublicCompareId, CompareDetailCopy> = {
  notion: detailCopy({
    title: "Koinote と Notion の比較",
    description:
      "料金、MCP、ローカルとクラウド、エクスポートで Koinote と Notion を比較。Notion はチームとデータベース、Koinote は個人の執筆とエージェント向けです。",
    intro:
      "Notion はチーム共同作業、データベース、オールインワンのワークスペースを必要とするチームに向いています。Koinote は Markdown 文書、WeChat 向け整形、MCP 接続をより軽い流れで使いたい個人の書き手向けです。",
    tableCaption: "Koinote と Notion の4項目比較",
    dimensionLabel: "項目",
    koinoteLabel: "Koinote",
    labels: JA_LABELS,
    koinote: JA_KOINOTE,
    competitor: {
      pricing: {
        text: "Free $0、Plus $10、Business $20（いずれもシートあたり月額。Notion の料金ページは既定で年払い表示）、Enterprise は個別見積もり。AI 枠はプランに含まれ、Free と Plus は限定トライアル、Business はシートあたり月 1,500 standard credits です。",
        source: { label: "Notion の料金ページ", url: NOTION_PRICING },
      },
      mcp: {
        text: "公式のホスト型 Notion MCP（https://mcp.notion.com/mcp）で OAuth 接続に対応します。すべてのプランで利用できますが、MCP トークンを作成できるのは Business と Enterprise のワークスペースのみです。",
        source: { label: "Notion MCP ドキュメント", url: NOTION_MCP },
      },
      localCloud: {
        text: "クラウドのワークスペースが中心です。デスクトップ版とモバイル版ではページを端末にダウンロードしてオフラインで閲覧でき、有料プランでは最近開いたページとお気に入りが自動でダウンロードされます。",
        source: { label: "Notion の料金ページ（Offline）", url: NOTION_PRICING },
      },
      export: {
        text: "PDF、HTML、Markdown & CSV（データベースは CSV）に書き出せ、ワークスペース全体のエクスポートにも対応します。",
        source: { label: "Notion のエクスポート説明", url: NOTION_EXPORT },
      },
    },
    back: "比較一覧",
    checkedLabel: "確認日",
    note: "このページの競合情報は 2026-12-12 に確認しました。最新の料金とプランは Notion の公式サイトをご確認ください。",
  }),
  obsidian: detailCopy({
    title: "Koinote と Obsidian の比較",
    description:
      "料金、MCP、ローカルとクラウド、エクスポートで Koinote と Obsidian を比較。Obsidian は Markdown をローカルに置き、Koinote は同期とホスト型 MCP を提供します。",
    intro:
      "Obsidian は、ノートを完全にローカルに置き、プラグインで自分のワークフローを組みたいユーザーに向いています。Koinote は Markdown 編集、クラウド同期、Web 公開、ホスト型 MCP 接続をすぐに使える形で提供します。",
    tableCaption: "Koinote と Obsidian の4項目比較",
    dimensionLabel: "項目",
    koinoteLabel: "Koinote",
    labels: JA_LABELS,
    koinote: JA_KOINOTE,
    competitor: {
      pricing: {
        text: "個人利用は無料で、登録も不要です。Sync は $4 / ユーザー / 月（年払い）または $5（月払い）、Publish は $8 / サイト / 月（年払い）または $10（月払い）、Commercial ライセンスは $50 / ユーザー / 年、Catalyst は $25 の買い切りです。",
        source: { label: "Obsidian の料金ページ", url: OBSIDIAN_PRICING },
      },
      mcp: {
        text: "公式 MCP は提供されていません。プラグインディレクトリの関連プラグインはコミュニティが維持しており、公式サポートの対象外です。",
        source: { label: "Obsidian プラグインディレクトリ", url: OBSIDIAN_PLUGINS },
      },
      localCloud: {
        text: "ノートはローカルのプレーンテキスト Markdown ファイルとして保存され、アカウントは不要です。Sync と Publish は任意のサービスで、Sync はエンドツーエンド暗号化を使用します。",
        source: { label: "Obsidian 公式サイト", url: OBSIDIAN_HOME },
      },
      export: {
        text: "ノート自体がローカルの Markdown ファイルなので、変換なしで他のツールから開けます。",
        source: { label: "Obsidian 公式サイト", url: OBSIDIAN_HOME },
      },
    },
    back: "比較一覧",
    checkedLabel: "確認日",
    note: "このページの競合情報は 2026-12-12 に確認しました。最新の料金とサービスは Obsidian の公式サイトをご確認ください。",
  }),
  logseq: detailCopy({
    title: "Koinote と Logseq の比較",
    description:
      "料金、MCP、ローカルとクラウド、エクスポートで Koinote と Logseq を比較。Logseq はローカル優先のオープンソース、Koinote は長文執筆とホスト型 MCP 重視です。",
    intro:
      "Logseq はアウトライナー形式のノート、双方向リンク、オープンソースのローカルツールを好むユーザーに向いています。Koinote は Markdown の長文執筆、WeChat 向け整形、ホスト型 MCP を重視し、デスクトップ版ではローカルモードも利用できます。",
    tableCaption: "Koinote と Logseq の4項目比較",
    dimensionLabel: "項目",
    koinoteLabel: "Koinote",
    labels: JA_LABELS,
    koinote: JA_KOINOTE,
    competitor: {
      pricing: {
        text: "アプリはオープンソースで、個人利用は無料です。Logseq Sync はベータの有料機能で、公式ドキュメントでは Open Collective の支援者向けとされ、Backer は月 $5、Sponsor は月 $15、セルフホストも可能です。",
        source: { label: "Logseq Sync ドキュメント", url: LOGSEQ_SYNC },
      },
      mcp: {
        text: "公式の DB 版ドキュメントでは、任意でローカル MCP サーバーを有効にできます。デスクトップ版または CLI で現在のグラフに対して起動し、ローカルの HTTP エンドポイント 127.0.0.1:12315/mcp と Bearer トークンで接続します。ホスト型のクラウドエンドポイントではありません。",
        source: { label: "Logseq MCP ドキュメント", url: LOGSEQ_MCP },
      },
      localCloud: {
        text: "ローカル優先で、ノートは端末上の Markdown ファイルとして保存されます。端末間の同期には任意の Logseq Sync（ベータ、有料）を使います。",
        source: { label: "Logseq 公式サイト", url: LOGSEQ_HOME },
      },
      export: {
        text: "グラフは Standard Markdown、EDN、JSON、OPML、HTML に書き出せます。ページ単位ではテキスト、OPML、HTML、PNG への書き出しにも対応します。",
        source: { label: "Logseq エクスポートドキュメント", url: LOGSEQ_EXPORT },
      },
    },
    back: "比較一覧",
    checkedLabel: "確認日",
    note: "このページの競合情報は 2026-12-12 に確認しました。最新の料金と機能は Logseq の公式サイトをご確認ください。",
  }),
};

export const publicCompare: Record<Locale, { index: CompareIndexCopy; pages: Record<PublicCompareId, CompareDetailCopy> }> = {
  en: {
    index: {
      title: "Koinote vs. Notion, Obsidian and Logseq",
      description:
        "Koinote compared with Notion, Obsidian and Logseq on pricing, MCP, local and cloud, and export, with official sources and check dates.",
      intro:
        "These three pages compare Koinote with Notion, Obsidian and Logseq across pricing, MCP and agent access, local and cloud, and export. Competitor details come from their official sites; each item lists its source and check date. Prices and plans change, so their official sites remain authoritative.",
      linkLabel: "Compare with Notion, Obsidian and Logseq",
      items: {
        notion: {
          name: "Notion",
          summary: "Strong for team collaboration and databases; priced per seat.",
          cta: "Read the Koinote vs. Notion comparison",
        },
        obsidian: {
          name: "Obsidian",
          summary: "Local Markdown files and a plugin ecosystem; free for personal use.",
          cta: "Read the Koinote vs. Obsidian comparison",
        },
        logseq: {
          name: "Logseq",
          summary: "Open-source outliner; Sync is a paid beta.",
          cta: "Read the Koinote vs. Logseq comparison",
        },
      },
      koinoteLinks: [
        { path: "/pricing", label: "Koinote pricing" },
        { path: "/docs/mcp", label: "MCP setup guide" },
        { path: "/download", label: "Download the desktop app" },
        { path: "/docs", label: "Documentation" },
      ],
      footer: "Competitor details checked on 2026-12-12; refer to their official sites.",
    },
    pages: EN_PAGES,
  },
  zh: {
    index: {
      title: "Koinote 与 Notion、Obsidian、Logseq 对比",
      description:
        "从定价、MCP、本地与云端、导出四个维度对比 Koinote 与 Notion、Obsidian、Logseq，竞品信息标注官网来源与核查日期。",
      intro:
        "这三页按定价、MCP 与 Agent 接入、本地与云端、导出四个维度，分别对比 Koinote 与 Notion、Obsidian、Logseq。竞品信息取自对方官网，每项都标注来源和核查日期；价格与套餐可能调整，请以官网为准。",
      linkLabel: "与 Notion、Obsidian、Logseq 对比",
      items: {
        notion: {
          name: "Notion",
          summary: "团队协作与数据库见长，按席位订阅。",
          cta: "查看 Koinote 与 Notion 对比",
        },
        obsidian: {
          name: "Obsidian",
          summary: "本地 Markdown 文件与插件生态，个人使用免费。",
          cta: "查看 Koinote 与 Obsidian 对比",
        },
        logseq: {
          name: "Logseq",
          summary: "开源大纲笔记，Sync 仍是有偿 Beta。",
          cta: "查看 Koinote 与 Logseq 对比",
        },
      },
      koinoteLinks: [
        { path: "/pricing", label: "Koinote 价格" },
        { path: "/docs/mcp", label: "MCP 接入文档" },
        { path: "/download", label: "下载桌面端" },
        { path: "/docs", label: "文档中心" },
      ],
      footer: "竞品信息核查日期 2026-12-12，以对方官网为准。",
    },
    pages: ZH_PAGES,
  },
  fr: {
    index: {
      title: "Koinote face à Notion, Obsidian et Logseq",
      description:
        "Koinote comparé à Notion, Obsidian et Logseq : tarifs, MCP, local et cloud, export, avec sources officielles et dates de vérification.",
      intro:
        "Ces trois pages comparent Koinote à Notion, Obsidian et Logseq sur les tarifs, l’accès MCP et agent, le local et le cloud, ainsi que l’export. Les informations sur les concurrents viennent de leurs sites officiels ; chaque élément indique sa source et sa date de vérification. Les prix et les offres évoluent : leur site fait foi.",
      linkLabel: "Comparer avec Notion, Obsidian et Logseq",
      items: {
        notion: {
          name: "Notion",
          summary: "Fort pour la collaboration d’équipe et les bases de données, facturé par siège.",
          cta: "Lire la comparaison Koinote / Notion",
        },
        obsidian: {
          name: "Obsidian",
          summary: "Fichiers Markdown locaux et écosystème de plugins ; gratuit en usage personnel.",
          cta: "Lire la comparaison Koinote / Obsidian",
        },
        logseq: {
          name: "Logseq",
          summary: "Outil open source en mode plan ; Sync reste une bêta payante.",
          cta: "Lire la comparaison Koinote / Logseq",
        },
      },
      koinoteLinks: [
        { path: "/pricing", label: "Tarifs Koinote" },
        { path: "/docs/mcp", label: "Guide MCP" },
        { path: "/download", label: "Télécharger l’application de bureau" },
        { path: "/docs", label: "Documentation" },
      ],
      footer: "Informations sur les concurrents vérifiées le 2026-12-12 ; se référer à leurs sites officiels.",
    },
    pages: FR_PAGES,
  },
  ja: {
    index: {
      title: "Koinote と Notion・Obsidian・Logseq の比較",
      description:
        "料金、MCP、ローカルとクラウド、エクスポートの4項目で Koinote と Notion・Obsidian・Logseq を比較。競合情報には公式サイトへの出典と確認日を記載しています。",
      intro:
        "この3ページでは、料金、MCP とエージェント接続、ローカルとクラウド、エクスポートの4項目で Koinote と Notion・Obsidian・Logseq を比較します。競合情報は各社の公式サイトに基づき、項目ごとに出典と確認日を表示します。料金やプランは変更される場合があるため、最新情報は公式サイトをご確認ください。",
      linkLabel: "Notion・Obsidian・Logseq と比較",
      items: {
        notion: {
          name: "Notion",
          summary: "チーム共同作業とデータベースに強み。シート単位の課金。",
          cta: "Koinote と Notion の比較を読む",
        },
        obsidian: {
          name: "Obsidian",
          summary: "ローカルの Markdown ファイルとプラグイン体系。個人利用は無料。",
          cta: "Koinote と Obsidian の比較を読む",
        },
        logseq: {
          name: "Logseq",
          summary: "オープンソースのアウトライナー。Sync は有料ベータ。",
          cta: "Koinote と Logseq の比較を読む",
        },
      },
      koinoteLinks: [
        { path: "/pricing", label: "Koinote の料金" },
        { path: "/docs/mcp", label: "MCP 接続ガイド" },
        { path: "/download", label: "デスクトップ版をダウンロード" },
        { path: "/docs", label: "ドキュメント" },
      ],
      footer: "競合情報の確認日は 2026-12-12。最新情報は各社公式サイトをご確認ください。",
    },
    pages: JA_PAGES,
  },
};
