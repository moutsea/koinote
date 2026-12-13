import type { Locale } from "./i18n/types";

// /questions 的公开内容。集中放在这里，Worker 首屏与 SPA 共用同一份四语文案，
// 页面正文和 FAQPage 都从这份数据生成，避免两边各写一份后悄悄不一致。
export const PUBLIC_QUESTION_IDS = [
  "connect-mcp-agent",
  "mcp-supported-clients",
  "mcp-token-permissions",
  "free-vs-lifetime",
  "ai-assistant-credits",
  "markdown-templates",
  "export-formats",
  "version-history-restore",
  "desktop-local-mode",
  "wechat-draft-push",
  "mcp-ai-notes",
] as const;

export type PublicQuestionId = (typeof PUBLIC_QUESTION_IDS)[number];

export function isPublicQuestionId(value: unknown): value is PublicQuestionId {
  return PUBLIC_QUESTION_IDS.some((id) => id === value);
}

export const PUBLIC_QUESTION_PATHS = Object.fromEntries(
  PUBLIC_QUESTION_IDS.map((id) => [id, `/questions/${id}`]),
) as Record<PublicQuestionId, string>;

export function publicQuestionPath(id: PublicQuestionId) {
  return `/questions/${id}` as const;
}

export type QuestionLinkPath =
  | "/docs"
  | "/pricing"
  | "/templates"
  | "/download"
  | "/docs/mcp"
  | "/docs/mcp/codex"
  | "/docs/mcp/claude-code"
  | "/docs/mcp/opencode"
  | "/docs/mcp/openclaw"
  | "/docs/ai-assistant"
  | "/docs/version-history"
  | "/docs/wechat-official-account"
  | "/docs/wechat-markdown-formatting"
  | "/compare/notion"
  | "/compare/obsidian";

type QuestionLink = { path: QuestionLinkPath; label: string };
export type PublicQuestionCopy = {
  question: string;
  answer: string;
  body: string[];
  links: QuestionLink[];
};

export type QuestionsCopy = {
  title: string;
  description: string;
  intro: string;
  docs: string;
  back: string;
  items: Record<PublicQuestionId, PublicQuestionCopy>;
};

export const publicQuestions: Record<Locale, QuestionsCopy> = {
  zh: {
    title: "Koinote 常见问答",
    description:
      "关于 MCP 接入、会员权益、模板、导出、版本历史、桌面端和公众号推送的常见问题，每题给出简短回答并链接到完整文档。",
    intro:
      "这里集中回答使用 Koinote 时最常见的问题。点击题目查看简短回答和相关文档；需要完整步骤时，继续阅读对应指南。",
    docs: "返回文档中心",
    back: "全部问答",
    items: {
      "connect-mcp-agent": {
        question: "如何把 Agent 通过 MCP 连接到 Koinote？",
        answer:
          "在 Koinote 设置中创建文档令牌，把 https://koinote.app/mcp 作为 Streamable HTTP MCP 地址填入支持 Bearer 请求头的客户端，凭证使用该令牌。",
        body: [
          "先确认账号已开通终身会员，再创建只读令牌试用。把令牌放在客户端的环境变量或安全存储中，不要写进仓库或公开配置。",
          "连接完成后可调用 list_documents 检查授权。需要让 Agent 修改文档时，再改用读写令牌；每次修改都会校验文档版本，旧版本不会静默覆盖新内容。",
        ],
        links: [{ path: "/docs/mcp", label: "阅读 MCP 接入指南" }],
      },
      "mcp-supported-clients": {
        question: "Koinote MCP 支持哪些客户端？",
        answer:
          "支持 Codex、Claude Code、OpenCode、OpenClaw，以及任何支持远程 Streamable HTTP 和 Authorization 请求头的 MCP 客户端。",
        body: [
          "Codex、Claude Code、OpenCode 和 OpenClaw 都有对应的配置示例，分别使用各自的环境变量或配置文件保存 Bearer 令牌。",
          "要求 OAuth、且无法自定义 Bearer 请求头的网页版客户端不能直接连接。",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP 接入指南" },
          { path: "/docs/mcp/codex", label: "Codex 配置" },
          { path: "/docs/mcp/claude-code", label: "Claude Code 配置" },
          { path: "/docs/mcp/opencode", label: "OpenCode 配置" },
          { path: "/docs/mcp/openclaw", label: "OpenClaw 配置" },
        ],
      },
      "mcp-token-permissions": {
        question: "MCP 令牌的只读、读写、仅发布有什么区别？",
        answer:
          "只读令牌可以列出、搜索和读取文档及历史；读写令牌还能创建、修改、恢复版本和移入回收站；仅发布令牌可以读取文档、维护 GEO 摘要并推送公众号草稿，但不能修改 Koinote 文档。",
        body: [
          "三种令牌都可以设置有效期并单独撤销。只读适合检索和审阅，读写适合日常协作，仅发布适合只操作公众号草稿的流程。",
          "读写和仅发布令牌都能生成或维护公众号 GEO 摘要；生成摘要会调用平台模型并消耗 credits。",
          "任何令牌都不能永久删除文档，永久删除仍需在网页回收站中确认。",
        ],
        links: [{ path: "/docs/mcp", label: "查看令牌权限说明" }],
      },
      "free-vs-lifetime": {
        question: "免费账号能做什么，哪些功能需要终身会员？",
        answer:
          "免费账号可以编辑与同步文档、上传图片、导出 Markdown、HTML、DOCX、PDF，并创建只读分享链接；文档 MCP、仓库 MCP 和站内 AI 助手需要终身会员。",
        body: [
          "免费账号还可以保存并更新 1 份加密配置快照，用于让 Agent 在限定时间内读取配置。",
          "终身会员为一次性购买，没有自动续费，包含 MCP 文档访问、可配置的版本历史和更多配置快照。",
          "站内 AI 助手按实际模型用量消耗 credits；具体价格与当前容量以价格页实时显示为准。",
        ],
        links: [
          { path: "/docs", label: "阅读文档中心" },
          { path: "/pricing", label: "查看会员与价格" },
        ],
      },
      "ai-assistant-credits": {
        question: "站内 AI 助手如何计费？",
        answer:
          "站内 AI 助手需要终身会员和联网，平台模型按实际用量扣 credits；拒绝或撤销已完成的模型调用不会退还已产生的费用。",
        body: [
          "在文章侧栏或底部对话中下达指令，审阅差异后决定应用、拒绝或撤销。",
          "封面生成和 GEO 摘要生成等操作按现有规则单独计费，具体以任务计费记录和价格页为准。",
          "完全本地模式无法使用需要云端模型的助手功能。",
        ],
        links: [
          { path: "/docs/ai-assistant", label: "阅读站内 AI 助手指南" },
          { path: "/pricing", label: "查看 credits 与价格" },
        ],
      },
      "markdown-templates": {
        question: "Koinote 有哪些免费 Markdown 模板，怎么用？",
        answer:
          "Koinote 公开提供会议纪要、周复盘和任务清单三份免费 Markdown 模板，可以在线试写、预览、复制，或登录后保存为自己的文档。",
        body: [
          "模板页给出完整示例，包含负责人、截止日期和复选框等常用结构，可以直接替换成自己的内容。",
          "试写内容默认只保留在当前标签页；登录后由你确认是否保存为新文档。",
          "也可以从文档中心进入模板列表，再把模板内容粘贴到编辑器继续写。",
        ],
        links: [
          { path: "/docs", label: "阅读文档中心" },
          { path: "/templates", label: "浏览免费模板" },
        ],
      },
      "export-formats": {
        question: "Koinote 能导出哪些格式？",
        answer:
          "免费账号即可把文档导出为 Markdown、HTML、DOCX 和 PDF，也可以把全部文档和图片导出为迁移 ZIP。",
        body: [
          "单篇导出适合分享或归档，迁移 ZIP 适合换设备或长期备份，图片会随文档一起打包。",
          "网页版和桌面端都提供导出入口，导出操作不会改变云端文档。",
          "公众号、知乎和 X 的发布格式有单独的排版与发布流程，不等同于文件导出。",
        ],
        links: [{ path: "/docs", label: "查看导出与迁移说明" }],
      },
      "version-history-restore": {
        question: "如何查看和恢复文档的历史版本？",
        answer:
          "在文档的版本历史中可以看到按时间排列的版本，打开任意版本对比差异并恢复为当前内容。",
        body: [
          "版本历史是终身会员权益。每篇文档可保留 1–100 个版本，账号内全部文档合计最多 100 个版本，超出时优先淘汰最旧记录。",
          "关闭 MCP 完整历史后，MCP 写入仍会保留最近的安全快照；恢复旧版本前会先保存当前状态，因此恢复操作本身可以回退。",
          "读写令牌可以读取和恢复版本；永久删除文档只能在网页回收站确认。",
        ],
        links: [{ path: "/docs/version-history", label: "阅读版本历史指南" }],
      },
      "desktop-local-mode": {
        question: "桌面客户端支持离线或完全本地模式吗？",
        answer:
          "桌面客户端支持离线编辑，也支持不登录、不联网的完全本地加密模式；在线 Agent、云同步和发布需要云端模式。",
        body: [
          "本地模式的文档、文件夹名称和图片会在写入本机 SQLite 前用本地密码加密。",
          "离线模式是已登录但暂时断网，文档和图片先留在设备上，联网后再上传和同步。",
          "登录后验证本地密码，可以把本地模式的数据复制到账号；复制后的两份内容相互独立。",
        ],
        links: [
          { path: "/docs", label: "阅读文档中心" },
          { path: "/download", label: "下载桌面客户端" },
        ],
      },
      "wechat-draft-push": {
        question: "能把文章推送到微信公众号草稿箱吗？",
        answer:
          "可以。绑定公众号并使用有 publish 权限的 MCP 令牌后，Agent 可以把指定文档推送到公众号草稿箱；推送会创建外部草稿并可能上传图片。",
        body: [
          "推送和可选的 AI 封面按现有规则消耗 credits，是否减免以实际授权为准。",
          "GEO 摘要可由 Agent 生成或维护；生成摘要会调用平台模型并消耗 credits，推送时默认不附带，需要明确要求。",
          "推送前建议先用公众号 Markdown 排版指南检查格式，绑定与授权步骤见公众号指南。",
        ],
        links: [
          { path: "/docs/wechat-official-account", label: "公众号绑定与推送指南" },
          { path: "/docs/wechat-markdown-formatting", label: "公众号 Markdown 排版" },
        ],
      },
      "mcp-ai-notes": {
        question: "有哪些支持 MCP 的 AI 笔记工具？Koinote 支持吗？",
        answer:
          "Koinote 支持。Koinote 提供官方托管的 MCP 端点 https://koinote.app/mcp，使用文档 PAT 作为 Bearer 凭证，并通过只读、读写或仅发布令牌控制 Agent 的访问范围。",
        body: [
          "MCP 使用 Streamable HTTP 传输，不提供 OAuth 授权流程。要求 OAuth 且无法设置 Bearer 请求头的客户端不能直接连接；文档 MCP 需要终身会员。",
          "Claude Code 和 Codex 有可直接复制的配置示例。Grok Build 的 Agents Window 官方 MCP 指南（https://docs.grok.com/build/agents-window/mcp）展示了如何在 mcp.json 中设置远程 url 和自定义 headers。支持远程 Streamable HTTP 和 Authorization 请求头的客户端可接入同一端点。",
          "Koinote 的托管 MCP 使用 Bearer 令牌，Notion 的官方托管 MCP 则使用 OAuth；Obsidian 没有官方 MCP，只有社区插件。具体差异见对比页。",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP 接入指南" },
          { path: "/docs/mcp/claude-code", label: "Claude Code 配置" },
          { path: "/docs/mcp/codex", label: "Codex 配置" },
          { path: "/compare/notion", label: "Koinote 与 Notion 对比" },
          { path: "/compare/obsidian", label: "Koinote 与 Obsidian 对比" },
        ],
      },
    },
  },
  en: {
    title: "Koinote questions and answers",
    description:
      "Short answers about MCP setup, membership, templates, exports, version history, the desktop app, and WeChat drafts, with links to the full guides.",
    intro:
      "Find concise answers to common Koinote questions. Open a question for a short answer and links to the relevant documentation.",
    docs: "Browse the documentation",
    back: "All questions",
    items: {
      "connect-mcp-agent": {
        question: "How do I connect an agent to Koinote through MCP?",
        answer:
          "Create a document token in Koinote settings, then add https://koinote.app/mcp as a Streamable HTTP MCP endpoint in a client that supports a Bearer header, using that token as the credential.",
        body: [
          "First confirm that lifetime membership is active, then start with a read-only token. Keep the token in the client’s environment variables or secure storage, never in a repository or public configuration.",
          "After connecting, call list_documents to verify access. Switch to a read/write token when the agent needs to edit. Every update checks the document revision, so stale content cannot silently replace newer work.",
        ],
        links: [{ path: "/docs/mcp", label: "Read the MCP setup guide" }],
      },
      "mcp-supported-clients": {
        question: "Which clients does Koinote MCP support?",
        answer:
          "Codex, Claude Code, OpenCode, OpenClaw, and any MCP client that supports remote Streamable HTTP and an Authorization header.",
        body: [
          "Each of these four clients has a configuration example that keeps the Bearer token in its own environment variable or configuration file.",
          "Web clients that require OAuth and cannot set a custom Bearer header cannot connect directly.",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP setup guide" },
          { path: "/docs/mcp/codex", label: "Codex setup" },
          { path: "/docs/mcp/claude-code", label: "Claude Code setup" },
          { path: "/docs/mcp/opencode", label: "OpenCode setup" },
          { path: "/docs/mcp/openclaw", label: "OpenClaw setup" },
        ],
      },
      "mcp-token-permissions": {
        question: "What is the difference between read-only, read/write, and publish-only MCP tokens?",
        answer:
          "Read-only tokens can list, search, and read documents and history. Read/write tokens can also create, update, restore versions, and move documents to the trash. Publish-only tokens can read documents, maintain GEO summaries, and push WeChat drafts, but cannot modify Koinote documents.",
        body: [
          "All three can have an expiry date and be revoked individually. Use read-only for search and review, read/write for everyday editing, and publish-only for workflows that touch only WeChat drafts.",
          "Read/write and publish-only tokens can generate or maintain WeChat GEO summaries; generation calls the platform model and consumes credits.",
          "No token can permanently delete documents. Permanent deletion still requires confirmation in the web trash.",
        ],
        links: [{ path: "/docs/mcp", label: "Review token permissions" }],
      },
      "free-vs-lifetime": {
        question: "What can I do with a free account, and which features require lifetime membership?",
        answer:
          "A free account can edit and sync documents, upload images, export Markdown, HTML, DOCX, and PDF, and create read-only share links. Document MCP, repository MCP, and the built-in AI assistant require lifetime membership.",
        body: [
          "Free accounts can also save and update one encrypted configuration snapshot so an agent can read the configuration for a limited time.",
          "Lifetime membership is a one-time purchase with no automatic renewal. It includes MCP document access, configurable version history, and multiple configuration snapshots.",
          "The built-in AI assistant consumes credits based on actual model usage. See the pricing page for current prices and storage allowances.",
        ],
        links: [
          { path: "/docs", label: "Read the documentation" },
          { path: "/pricing", label: "View membership and pricing" },
        ],
      },
      "ai-assistant-credits": {
        question: "How is the built-in AI assistant billed?",
        answer:
          "The built-in AI assistant requires lifetime membership and an internet connection. Platform models consume credits based on actual usage, and completed model calls are not refunded when you reject or undo the result.",
        body: [
          "Give instructions in the article sidebar or bottom chat, then review the differences and apply, reject, or undo them.",
          "Cover generation and GEO summary generation are billed separately under the existing rules. Check the task’s billing record and the pricing page for details.",
          "The assistant is unavailable in fully local mode because it needs a cloud model.",
        ],
        links: [
          { path: "/docs/ai-assistant", label: "Read the built-in assistant guide" },
          { path: "/pricing", label: "View credits and pricing" },
        ],
      },
      "markdown-templates": {
        question: "Which free Markdown templates does Koinote offer, and how do I use them?",
        answer:
          "Koinote publishes three free Markdown templates: meeting notes, a weekly review, and a task list. You can draft and preview them online, copy the Markdown, or sign in to save one as your own document.",
        body: [
          "Each template page includes a complete example with owners, deadlines, and checkboxes that you can replace with your own content.",
          "Drafts stay in the current tab by default. After signing in, you decide whether to save the draft as a new document.",
          "You can also open the template list from the documentation and paste the template into the editor.",
        ],
        links: [
          { path: "/docs", label: "Read the documentation" },
          { path: "/templates", label: "Browse free templates" },
        ],
      },
      "export-formats": {
        question: "Which formats can Koinote export?",
        answer:
          "Even a free account can export documents as Markdown, HTML, DOCX, and PDF, or export all documents and images as a migration ZIP.",
        body: [
          "Single-document exports suit sharing or archiving. The migration ZIP suits moving devices or long-term backups, with images packaged alongside documents.",
          "Both the web app and the desktop app provide export options. Exporting does not change the cloud document.",
          "Publishing formats for WeChat, Zhihu, and X follow separate layout and publishing flows; they are not the same as file export.",
        ],
        links: [{ path: "/docs", label: "Read about exports and migration" }],
      },
      "version-history-restore": {
        question: "How do I view and restore a document’s version history?",
        answer:
          "Open Version history from the document toolbar to see retained versions in chronological order, compare any version, and restore it as the current content.",
        body: [
          "Version history is a lifetime benefit. Each document can retain 1–100 versions, with a shared account cap of 100; the oldest entries are pruned first.",
          "With full MCP history off, MCP writes still keep the latest safety snapshot. The current state is saved before a restore, so the restore itself can be undone.",
          "Read/write tokens can read and restore versions. Permanent deletion still requires confirmation in the web trash.",
        ],
        links: [{ path: "/docs/version-history", label: "Read the version history guide" }],
      },
      "desktop-local-mode": {
        question: "Does the desktop app work offline or in a fully local mode?",
        answer:
          "The desktop app supports offline editing and a fully local encrypted mode with no sign-in and no network access. Online agents, cloud sync, and publishing require cloud mode.",
        body: [
          "In local mode, documents, folder names, and images are encrypted with a local password before being stored in SQLite on this device.",
          "Offline mode means you are signed in but temporarily disconnected. Documents and images stay on the device and upload when the connection returns.",
          "After signing in and verifying the local password, you can copy local-mode data into your account. The copies remain independent.",
        ],
        links: [
          { path: "/docs", label: "Read the documentation" },
          { path: "/download", label: "Download the desktop app" },
        ],
      },
      "wechat-draft-push": {
        question: "Can I push articles to the WeChat Official Account draft box?",
        answer:
          "Yes. After linking an Official Account and using an MCP token with the publish scope, an agent can push a named document to the draft box. The push creates an external draft and may upload images.",
        body: [
          "Pushes and optional AI covers consume credits under the existing rules; any waiver depends on the actual authorization.",
          "Agents can generate or maintain the GEO summary. Generation calls the platform model and consumes credits, and drafts omit the summary unless you request it explicitly.",
          "Before pushing, check the formatting with the WeChat Markdown guide. The Official Account guide covers linking and authorization.",
        ],
        links: [
          { path: "/docs/wechat-official-account", label: "WeChat Official Account guide" },
          { path: "/docs/wechat-markdown-formatting", label: "WeChat Markdown formatting" },
        ],
      },
      "mcp-ai-notes": {
        question: "Which AI note-taking apps support MCP? Does Koinote?",
        answer:
          "Yes. Koinote offers an official hosted MCP endpoint at https://koinote.app/mcp. A document PAT is used as the Bearer credential, with read-only, read/write, or publish-only tokens controlling what an agent can access.",
        body: [
          "MCP uses Streamable HTTP transport and has no OAuth authorization flow. Clients that require OAuth and cannot set a Bearer header cannot connect directly; document MCP requires lifetime membership.",
          "Claude Code and Codex have copy-ready configuration examples. The official MCP guide for Grok Build’s Agents Window (https://docs.grok.com/build/agents-window/mcp) shows how to set a remote url and custom headers in mcp.json. Clients that support remote Streamable HTTP and an Authorization header can connect to the same endpoint.",
          "Koinote’s hosted MCP uses Bearer tokens, while Notion’s official hosted MCP uses OAuth. Obsidian has no official MCP, only community plugins. The comparison pages cover the differences.",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP setup guide" },
          { path: "/docs/mcp/claude-code", label: "Claude Code setup" },
          { path: "/docs/mcp/codex", label: "Codex setup" },
          { path: "/compare/notion", label: "Koinote vs Notion" },
          { path: "/compare/obsidian", label: "Koinote vs Obsidian" },
        ],
      },
    },
  },
  fr: {
    title: "Questions et réponses Koinote",
    description:
      "Réponses courtes sur la connexion MCP, l’adhésion, les modèles, les exports, l’historique des versions, l’application de bureau et les brouillons WeChat, avec des liens vers les guides complets.",
    intro:
      "Retrouvez ici des réponses concises aux questions fréquentes sur Koinote. Ouvrez une question pour lire une réponse courte et accéder à la documentation correspondante.",
    docs: "Consulter la documentation",
    back: "Toutes les questions",
    items: {
      "connect-mcp-agent": {
        question: "Comment connecter un agent à Koinote via MCP ?",
        answer:
          "Créez un jeton de document dans les paramètres de Koinote, puis ajoutez https://koinote.app/mcp comme point d’accès MCP Streamable HTTP dans un client qui accepte un en-tête Bearer, en utilisant ce jeton comme identifiant.",
        body: [
          "Vérifiez d’abord que l’adhésion à vie est active, puis commencez par un jeton en lecture seule. Gardez le jeton dans les variables d’environnement ou le stockage sécurisé du client, jamais dans un dépôt ni dans une configuration publique.",
          "Après la connexion, appelez list_documents pour vérifier l’autorisation. Passez à un jeton en lecture-écriture lorsque l’agent doit modifier des documents. Chaque mise à jour vérifie la révision du document : un contenu ancien ne peut pas remplacer silencieusement une version plus récente.",
        ],
        links: [{ path: "/docs/mcp", label: "Lire le guide de connexion MCP" }],
      },
      "mcp-supported-clients": {
        question: "Quels clients Koinote MCP prend-il en charge ?",
        answer:
          "Codex, Claude Code, OpenCode, OpenClaw, ainsi que tout client MCP prenant en charge le MCP HTTP distant (Streamable HTTP) et un en-tête Authorization.",
        body: [
          "Ces quatre clients disposent d’un exemple de configuration qui conserve le jeton Bearer dans leur variable d’environnement ou leur fichier de configuration.",
          "Les clients web qui exigent OAuth et ne permettent pas de définir un en-tête Bearer personnalisé ne peuvent pas se connecter directement.",
        ],
        links: [
          { path: "/docs/mcp", label: "Guide de connexion MCP" },
          { path: "/docs/mcp/codex", label: "Configuration Codex" },
          { path: "/docs/mcp/claude-code", label: "Configuration Claude Code" },
          { path: "/docs/mcp/opencode", label: "Configuration OpenCode" },
          { path: "/docs/mcp/openclaw", label: "Configuration OpenClaw" },
        ],
      },
      "mcp-token-permissions": {
        question:
          "Quelle est la différence entre les jetons MCP en lecture seule, en lecture-écriture et en publication seule ?",
        answer:
          "Un jeton en lecture seule peut lister, rechercher et lire les documents et l’historique. Un jeton en lecture-écriture peut aussi créer, modifier, restaurer des versions et déplacer des documents vers la corbeille. Un jeton en publication seule peut lire les documents, gérer les résumés GEO et envoyer des brouillons WeChat, mais ne peut pas modifier les documents Koinote.",
        body: [
          "Les trois types peuvent avoir une date d’expiration et être révoqués séparément. Utilisez la lecture seule pour la recherche et la relecture, la lecture-écriture pour l’édition quotidienne et la publication seule pour les flux qui ne touchent qu’aux brouillons WeChat.",
          "Les jetons en lecture-écriture et en publication seule peuvent générer ou gérer les résumés GEO WeChat ; la génération appelle le modèle de la plateforme et consomme des credits.",
          "Aucun jeton ne peut supprimer définitivement des documents. La suppression définitive exige toujours une confirmation dans la corbeille web.",
        ],
        links: [{ path: "/docs/mcp", label: "Voir les permissions des jetons" }],
      },
      "free-vs-lifetime": {
        question: "Que permet un compte gratuit et quelles fonctions nécessitent l’adhésion à vie ?",
        answer:
          "Un compte gratuit peut rédiger et synchroniser des documents, importer des images, exporter en Markdown, HTML, DOCX et PDF et créer des liens de partage en lecture seule. Le MCP documentaire, le MCP des dépôts et l’assistant IA intégré nécessitent l’adhésion à vie.",
        body: [
          "Un compte gratuit peut aussi enregistrer et mettre à jour un instantané de configuration chiffré, afin qu’un agent puisse lire la configuration pendant une durée limitée.",
          "L’adhésion à vie est un paiement unique sans renouvellement automatique. Elle inclut l’accès MCP aux documents, un historique des versions configurable et plusieurs instantanés de configuration.",
          "L’assistant IA intégré consomme des credits selon l’usage réel du modèle. La page des tarifs indique les prix et les capacités actuelles.",
        ],
        links: [
          { path: "/docs", label: "Lire la documentation" },
          { path: "/pricing", label: "Voir l’adhésion et les tarifs" },
        ],
      },
      "ai-assistant-credits": {
        question: "Comment l’assistant IA intégré est-il facturé ?",
        answer:
          "L’assistant IA intégré nécessite l’adhésion à vie et une connexion Internet. Les modèles de la plateforme consomment des credits selon l’usage réel, et un appel terminé n’est pas remboursé si vous refusez ou annulez le résultat.",
        body: [
          "Donnez vos instructions dans le panneau latéral de l’article ou le chat inférieur, puis examinez les différences et choisissez d’appliquer, de refuser ou d’annuler.",
          "La génération de couverture et celle du résumé GEO sont facturées séparément selon les règles existantes. Consultez le relevé de facturation de la tâche et la page des tarifs.",
          "L’assistant est indisponible en mode entièrement local, car il utilise un modèle cloud.",
        ],
        links: [
          { path: "/docs/ai-assistant", label: "Lire le guide de l’assistant IA intégré" },
          { path: "/pricing", label: "Voir les credits et les tarifs" },
        ],
      },
      "markdown-templates": {
        question: "Quels modèles Markdown gratuits Koinote propose-t-il et comment les utiliser ?",
        answer:
          "Koinote propose trois modèles Markdown gratuits : compte rendu de réunion, bilan hebdomadaire et liste de tâches. Vous pouvez les essayer et les prévisualiser en ligne, copier le Markdown ou vous connecter pour l’enregistrer comme document.",
        body: [
          "Chaque page de modèle contient un exemple complet avec responsables, échéances et cases à cocher, à remplacer par votre propre contenu.",
          "Le brouillon reste dans l’onglet courant par défaut. Après connexion, vous choisissez de l’enregistrer ou non comme nouveau document.",
          "Vous pouvez aussi ouvrir la liste des modèles depuis la documentation et coller le modèle dans l’éditeur.",
        ],
        links: [
          { path: "/docs", label: "Lire la documentation" },
          { path: "/templates", label: "Parcourir les modèles gratuits" },
        ],
      },
      "export-formats": {
        question: "Quels formats Koinote peut-il exporter ?",
        answer:
          "Même un compte gratuit peut exporter des documents en Markdown, HTML, DOCX et PDF, ou exporter tous les documents et images dans un ZIP de migration.",
        body: [
          "L’export d’un document convient au partage ou à l’archivage. Le ZIP de migration convient au changement d’appareil ou à une sauvegarde durable, avec les images incluses.",
          "L’application web et l’application de bureau proposent toutes deux l’export. L’opération ne modifie pas le document dans le cloud.",
          "Les formats de publication pour WeChat, Zhihu et X suivent des flux de mise en forme et de publication distincts ; ils ne correspondent pas à un export de fichier.",
        ],
        links: [{ path: "/docs", label: "Lire les instructions d’export et de migration" }],
      },
      "version-history-restore": {
        question: "Comment consulter et restaurer l’historique d’un document ?",
        answer:
          "Ouvrez l’historique des versions depuis la barre d’outils du document pour voir les versions conservées par ordre chronologique, comparer une version et la restaurer comme contenu actuel.",
        body: [
          "L’historique des versions est un avantage de l’adhésion à vie. Chaque document peut conserver 1 à 100 versions, avec un plafond partagé de 100 pour le compte ; les plus anciennes sont supprimées en premier.",
          "Même si l’historique MCP complet est désactivé, les écritures MCP conservent le dernier instantané de sécurité. L’état actuel est enregistré avant une restauration, qui peut donc être annulée.",
          "Les jetons en lecture-écriture peuvent lire et restaurer les versions. La suppression définitive exige toujours une confirmation dans la corbeille web.",
        ],
        links: [{ path: "/docs/version-history", label: "Lire le guide de l’historique des versions" }],
      },
      "desktop-local-mode": {
        question: "L’application de bureau fonctionne-t-elle hors ligne ou en mode entièrement local ?",
        answer:
          "L’application de bureau permet l’édition hors ligne et un mode entièrement local chiffré, sans connexion ni accès réseau. Les agents en ligne, la synchronisation cloud et la publication nécessitent le mode cloud.",
        body: [
          "En mode local, les documents, noms de dossiers et images sont chiffrés avec un mot de passe local avant d’être stockés dans SQLite sur cet appareil.",
          "Le mode hors ligne correspond à une session connectée mais temporairement déconnectée. Les documents et images restent sur l’appareil puis sont envoyés au retour du réseau.",
          "Après connexion et vérification du mot de passe local, vous pouvez copier les données du mode local dans votre compte. Les deux copies restent indépendantes.",
        ],
        links: [
          { path: "/docs", label: "Lire la documentation" },
          { path: "/download", label: "Télécharger l’application de bureau" },
        ],
      },
      "wechat-draft-push": {
        question: "Peut-on envoyer des articles dans la boîte de brouillons d’un compte officiel WeChat ?",
        answer:
          "Oui. Après avoir associé un compte officiel et utilisé un jeton MCP disposant du scope publish, un agent peut envoyer un document nommé dans la boîte de brouillons. L’envoi crée un brouillon externe et peut téléverser des images.",
        body: [
          "L’envoi et la couverture IA facultative consomment des credits selon les règles existantes ; une éventuelle exonération dépend de l’autorisation accordée.",
          "Un agent peut générer ou gérer le résumé GEO. La génération appelle le modèle de la plateforme et consomme des credits ; le brouillon l’omet sauf demande explicite.",
          "Avant l’envoi, vérifiez la mise en forme avec le guide Markdown WeChat. Le guide du compte officiel décrit l’association et l’autorisation.",
        ],
        links: [
          { path: "/docs/wechat-official-account", label: "Guide du compte officiel WeChat" },
          { path: "/docs/wechat-markdown-formatting", label: "Mise en forme Markdown pour WeChat" },
        ],
      },
      "mcp-ai-notes": {
        question: "Quelles applications de prise de notes IA prennent en charge MCP ? Koinote est-il compatible ?",
        answer:
          "Oui. Koinote propose un point d’accès MCP officiel hébergé à l’adresse https://koinote.app/mcp. Un jeton de document (PAT) sert d’identifiant Bearer, avec un jeton en lecture seule, en lecture-écriture ou en publication seule pour délimiter l’accès de l’agent.",
        body: [
          "Le transport est Streamable HTTP, sans flux d’autorisation OAuth. Les clients qui exigent OAuth et ne peuvent pas définir d’en-tête Bearer ne peuvent pas se connecter directement ; le MCP documentaire nécessite l’adhésion à vie.",
          "Claude Code et Codex disposent d’exemples de configuration à copier. Le guide MCP officiel de Grok Build pour Agents Window (https://docs.grok.com/build/agents-window/mcp) montre comment définir une URL distante et des en-têtes personnalisés dans mcp.json. Les clients qui prennent en charge Streamable HTTP à distance et un en-tête Authorization peuvent se connecter au même point d’accès.",
          "Le MCP hébergé de Koinote utilise des jetons Bearer, tandis que le MCP officiel hébergé de Notion utilise OAuth. Obsidian ne propose pas de MCP officiel, seulement des plugins communautaires. Les pages de comparaison détaillent ces différences.",
        ],
        links: [
          { path: "/docs/mcp", label: "Guide de connexion MCP" },
          { path: "/docs/mcp/claude-code", label: "Configuration Claude Code" },
          { path: "/docs/mcp/codex", label: "Configuration Codex" },
          { path: "/compare/notion", label: "Koinote et Notion" },
          { path: "/compare/obsidian", label: "Koinote et Obsidian" },
        ],
      },
    },
  },
  ja: {
    title: "Koinote よくある質問",
    description:
      "MCP 接続、会員資格、テンプレート、エクスポート、バージョン履歴、デスクトップ版、WeChat 下書きについての短い回答と、詳しいガイドへのリンクをまとめました。",
    intro:
      "Koinote のよくある質問に簡潔に回答します。質問を開くと短い回答と関連するドキュメントへのリンクが表示されます。",
    docs: "ドキュメントを読む",
    back: "質問一覧",
    items: {
      "connect-mcp-agent": {
        question: "Agent を MCP で Koinote に接続するには？",
        answer:
          "Koinote の設定で文書トークンを作成し、https://koinote.app/mcp を Streamable HTTP の MCP エンドポイントとして、Bearer ヘッダーに対応したクライアントに追加し、そのトークンを認証情報として使います。",
        body: [
          "終身会員が有効であることを確認し、まず読み取り専用トークンで試します。トークンはクライアントの環境変数または安全なストレージに保存し、リポジトリや公開設定には書かないでください。",
          "接続後は list_documents を呼び出して権限を確認します。Agent に文書の編集を許可するときは読み書きトークンに切り替えます。更新時は文書のリビジョンを検証するため、古い内容が新しい内容を無言で上書きすることはありません。",
        ],
        links: [{ path: "/docs/mcp", label: "MCP 接続ガイドを読む" }],
      },
      "mcp-supported-clients": {
        question: "Koinote MCP はどのクライアントに対応していますか？",
        answer:
          "Codex、Claude Code、OpenCode、OpenClaw に加え、リモートの Streamable HTTP と Authorization ヘッダーに対応する MCP クライアントで利用できます。",
        body: [
          "4 つのクライアントにはそれぞれ設定例があり、Bearer トークンを環境変数または設定ファイルに保存します。",
          "OAuth が必須で、Bearer ヘッダーを設定できない Web クライアントは直接接続できません。",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP 接続ガイド" },
          { path: "/docs/mcp/codex", label: "Codex の設定" },
          { path: "/docs/mcp/claude-code", label: "Claude Code の設定" },
          { path: "/docs/mcp/opencode", label: "OpenCode の設定" },
          { path: "/docs/mcp/openclaw", label: "OpenClaw の設定" },
        ],
      },
      "mcp-token-permissions": {
        question: "MCP トークンの読み取り専用・読み書き・公開専用はどう違いますか？",
        answer:
          "読み取り専用トークンは文書と履歴の一覧・検索・閲覧ができます。読み書きトークンは作成、更新、履歴の復元、ゴミ箱への移動もできます。公開専用トークンは文書の閲覧、GEO 要約の管理、WeChat 下書きの送信ができますが、Koinote 文書は変更できません。",
        body: [
          "3 種類とも有効期限を設定でき、個別に取り消せます。検索や確認には読み取り専用、日常の編集には読み書き、WeChat 下書きだけを扱う流れには公開専用を使います。",
          "読み書きと公開専用のトークンは WeChat の GEO 要約を生成・管理できます。生成はプラットフォームのモデルを呼び出し、credits を消費します。",
          "どのトークンも文書を完全削除できません。完全削除は Web のゴミ箱で確認が必要です。",
        ],
        links: [{ path: "/docs/mcp", label: "トークンの権限を確認する" }],
      },
      "free-vs-lifetime": {
        question: "無料アカウントでできることと、終身会員が必要な機能は？",
        answer:
          "無料アカウントでは文書の編集と同期、画像のアップロード、Markdown・HTML・DOCX・PDF へのエクスポート、読み取り専用リンクでの共有ができます。文書 MCP、リポジトリ MCP、内蔵 AI アシスタントには終身会員が必要です。",
        body: [
          "無料アカウントでも暗号化された設定スナップショットを 1 件保存・更新でき、Agent が期間限定で設定を読むことができます。",
          "終身会員は買い切りで自動更新はありません。MCP による文書アクセス、設定可能なバージョン履歴、複数の設定スナップショットが含まれます。",
          "内蔵 AI アシスタントは実際のモデル利用量に応じて credits を消費します。現在の価格と容量は料金ページで確認できます。",
        ],
        links: [
          { path: "/docs", label: "ドキュメントを読む" },
          { path: "/pricing", label: "会員資格と料金を見る" },
        ],
      },
      "ai-assistant-credits": {
        question: "内蔵 AI アシスタントの料金はどう計算されますか？",
        answer:
          "内蔵 AI アシスタントには終身会員とインターネット接続が必要です。プラットフォームのモデルは実際の利用量に応じて credits を消費し、完了した呼び出しは結果を拒否・取り消ししても返金されません。",
        body: [
          "記事のサイドバーまたは下部のチャットで指示し、差分を確認して適用・拒否・取り消しを選びます。",
          "カバー生成や GEO 要約の生成は既存のルールで別途課金されます。タスクの課金記録と料金ページを確認してください。",
          "完全ローカルモードではクラウドモデルが必要なため、アシスタントは利用できません。",
        ],
        links: [
          { path: "/docs/ai-assistant", label: "内蔵 AI アシスタントガイドを読む" },
          { path: "/pricing", label: "credits と料金を見る" },
        ],
      },
      "markdown-templates": {
        question: "Koinote の無料 Markdown テンプレートと使い方は？",
        answer:
          "Koinote は議事録、週次振り返り、タスクリストの 3 種類の無料 Markdown テンプレートを公開しています。オンラインで試し書きとプレビューができ、Markdown をコピーするか、ログインして自分の文書として保存できます。",
        body: [
          "各テンプレートには担当者、期限、チェックボックスを含む完全な記入例があり、そのまま自分の内容に置き換えられます。",
          "試し書きは既定では現在のタブにだけ残ります。ログイン後、新しい文書として保存するか選べます。",
          "ドキュメントセンターからテンプレート一覧を開き、エディターに貼り付けて続けることもできます。",
        ],
        links: [
          { path: "/docs", label: "ドキュメントを読む" },
          { path: "/templates", label: "無料テンプレートを見る" },
        ],
      },
      "export-formats": {
        question: "Koinote はどの形式でエクスポートできますか？",
        answer:
          "無料アカウントでも Markdown、HTML、DOCX、PDF にエクスポートでき、すべての文書と画像を移行用 ZIP として書き出すこともできます。",
        body: [
          "単一文書のエクスポートは共有や保存向けです。移行用 ZIP は機器の変更や長期バックアップ向けで、画像も文書と一緒に含まれます。",
          "Web 版とデスクトップ版のどちらにもエクスポート機能があります。エクスポートしてもクラウド上の文書は変更されません。",
          "WeChat、知乎、X への公開形式は別の整形・公開手順で、ファイルのエクスポートとは異なります。",
        ],
        links: [{ path: "/docs", label: "エクスポートと移行の説明を読む" }],
      },
      "version-history-restore": {
        question: "文書のバージョン履歴を確認・復元するには？",
        answer:
          "文書のツールバーからバージョン履歴を開くと、保持されている版が時系列で表示されます。任意の版を比較し、現在の内容として復元できます。",
        body: [
          "バージョン履歴は終身会員の特典です。文書ごとに 1〜100 版、アカウント全体で合計 100 版まで保持し、上限を超えると古いものから削除されます。",
          "MCP の完全な履歴を無効にしても、MCP による書き込みでは直近の安全スナップショットを保持します。復元前の状態も保存されるため、復元操作自体を取り消せます。",
          "読み書きトークンは履歴の閲覧と復元ができます。文書の完全削除は Web のゴミ箱で確認が必要です。",
        ],
        links: [{ path: "/docs/version-history", label: "バージョン履歴ガイドを読む" }],
      },
      "desktop-local-mode": {
        question: "デスクトップ版はオフラインまたは完全ローカルモードに対応していますか？",
        answer:
          "デスクトップ版はオフライン編集と、ログインもネットワーク接続も不要な完全ローカルの暗号化モードに対応しています。オンラインの Agent、クラウド同期、公開にはクラウドモードが必要です。",
        body: [
          "ローカルモードでは、文書、フォルダー名、画像をローカルパスワードで暗号化してからこの端末の SQLite に保存します。",
          "オフラインモードはログイン済みのまま一時的に切断した状態です。文書と画像は端末に残り、接続が戻るとアップロードして同期します。",
          "ログイン後にローカルパスワードを確認すると、ローカルモードのデータをアカウントへコピーできます。コピー後はそれぞれ独立しています。",
        ],
        links: [
          { path: "/docs", label: "ドキュメントを読む" },
          { path: "/download", label: "デスクトップ版をダウンロード" },
        ],
      },
      "wechat-draft-push": {
        question: "記事を WeChat 公式アカウントの下書きへ送信できますか？",
        answer:
          "はい。公式アカウントを連携し、publish 権限を持つ MCP トークンを使うと、Agent が指定した文書を下書きへ送信できます。送信すると外部の下書きが作成され、画像がアップロードされる場合があります。",
        body: [
          "送信と任意の AI カバーは既存のルールで credits を消費します。免除の有無は実際の認可によります。",
          "GEO 要約は Agent が生成・管理できます。生成はプラットフォームのモデルを呼び出して credits を消費し、下書きには明示しない限り含まれません。",
          "送信前に WeChat の Markdown 整形ガイドで形式を確認してください。連携と認可の手順は公式アカウントガイドにあります。",
        ],
        links: [
          { path: "/docs/wechat-official-account", label: "WeChat 公式アカウントガイド" },
          { path: "/docs/wechat-markdown-formatting", label: "WeChat 向け Markdown 整形" },
        ],
      },
      "mcp-ai-notes": {
        question: "MCP に対応した AI ノートアプリはどれですか？Koinote は対応していますか？",
        answer:
          "はい。Koinote は公式のホスト型 MCP エンドポイント https://koinote.app/mcp を提供しています。文書用 PAT を Bearer 認証情報として使い、読み取り専用・読み書き・公開専用のいずれかのトークンで Agent のアクセス範囲を決めます。",
        body: [
          "MCP の通信方式は Streamable HTTP で、OAuth 認可フローは提供していません。OAuth が必須で Bearer ヘッダーを設定できないクライアントは直接接続できません。文書 MCP には終身会員が必要です。",
          "Claude Code と Codex にはそのまま使える設定例があります。Grok Build の Agents Window 向け公式 MCP ガイド（https://docs.grok.com/build/agents-window/mcp）には、mcp.json にリモート URL とカスタムヘッダーを設定する例があります。リモートの Streamable HTTP と Authorization ヘッダーに対応するクライアントは、同じエンドポイントに接続できます。",
          "Koinote のホスト型 MCP は Bearer トークンを使い、Notion の公式ホスト型 MCP は OAuth を使います。Obsidian は公式 MCP を提供しておらず、コミュニティ製プラグインのみです。詳しい違いは比較ページをご覧ください。",
        ],
        links: [
          { path: "/docs/mcp", label: "MCP 接続ガイド" },
          { path: "/docs/mcp/claude-code", label: "Claude Code の設定" },
          { path: "/docs/mcp/codex", label: "Codex の設定" },
          { path: "/compare/notion", label: "Koinote と Notion の比較" },
          { path: "/compare/obsidian", label: "Koinote と Obsidian の比較" },
        ],
      },
    },
  },
};
