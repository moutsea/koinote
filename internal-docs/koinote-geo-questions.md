# Koinote GEO 问答程序化页面 /questions

## 交付与责任

2026-12-11 需求评估。顶层卡 `160c7af7-e9ea-4aa4-81d3-249af9ac6b1e`（外部编号 `koinote-seo-geo-2026-12-10-01`，R1）交付一个 PR：新增公开索引页 `/questions` 与首批 10 个“一问一答”子页，每个子页带 FAQPage，并进入 sitemap 与 `/llms.txt`。只新增一类公开页面及其发现入口，可一次评审、整体回退，判定为原子任务，不拆卡。

- **规模与风险**：中等规模、低到中风险。主要工作量是 10 题 × 四语（zh/en/fr/ja）的文案和事实核对，代码复用现有公开页机制。最可能伤到用户的是：问答里写错收费或会员门槛、承诺产品没有的能力、某个语言版本缺译或串语言。其次是给已有公开页的 title/canonical/hreflang 或定价、首页 FAQPage 带来回归。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责四语文案、实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-geo-yzq`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `92a413b`。无数据迁移和配置变更，回滚时回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。
- **需求来源缺口**：卡面引用的 `~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md`（R1）在本机不存在，按文件名全盘查找也无结果。本文以卡面描述为准：首批约 10 页，覆盖 MCP 接入、会员权益、模板、导出、版本历史、桌面端；每页一问一答，加 FAQPage 和回 /docs 的内链；验收为索引页和首批页 200、带 FAQPage、进入 sitemap 与 llms.txt。若 R1 原文另有题目或 URL 约定，开发前由负责人补充，本文同步更新。

## 现状与可复用实现

- `/questions` 当前没有注册，Worker 返回 404，代码中没有相关词条。
- 公开页唯一注册表是 `spa/src/seoMeta.ts` 的 `PublicPage` 与 `PUBLIC_PAGE_PATHS`。Worker 的 `classifyPath`、canonical 和 `sitemapXml` 都遍历它：每页自动产出无参数版加 `?lang=zh|en|fr|ja` 共 5 个 URL 和完整 hreflang（含 x-default）。未注册的路径继续 404。
- 程序化子页已有先例：`spa/src/publicTemplates.ts` 的 `PUBLIC_TEMPLATE_PATHS` / `TEMPLATE_PAGE_IDS` 和四语 `templateGallery`，由 `seoMeta.ts` 展开注册，Worker `pageBody` 渲染正文，SPA 由 `PublicTemplatesPage.tsx` 渲染。本卡按同一模式新增 `spa/src/publicQuestions.ts`：放题目 ID、路径和四语文案。文案不写进四个大语言文件，以减少与其他卡的冲突。
- 问答渲染复用现有函数：`seoMeta.ts` 的 `faqStructuredData(entries)` 生成 FAQPage，Worker `renderFaq` 生成可见问答，SPA 用 `components/PublicFaq.tsx` 的 `PublicFaq` / `useFaqStructuredData`。数据类型为 `FaqEntry`。可见正文与 FAQPage 必须来自同一份数据。
- `worker/llms.ts` 是固定的公开索引，只能写公开文案，不能读账号数据或仓库内部文档。

## 范围

1. **索引页 `/questions`**：四语标题、简介和 10 题列表。每题链接到对应子页，链接保留显式 `?lang=`。索引页不放 FAQPage，避免同一问题在两个 FAQPage 中重复。保留现有文档类页面的 BreadcrumbList 规则。
2. **10 个子页 `/questions/<slug>`**：H1 为问题，答案首句直接回答，正文 2–4 段。每页一个 FAQPage，`mainEntity` 只有本题一个 `Question`，`name` 与 `acceptedAnswer.text` 和可见文本逐字一致。正文至少一个内链指向对应的 `/docs` 页，必要时再加产品页（如 `/pricing`、`/templates`、`/download`）。
3. **注册与路由**：`PublicPage` 与 `PUBLIC_PAGE_PATHS` 加入索引页和 10 个子页（sitemap 随之自动覆盖）。`worker/seo.ts` 的 `pageBody`、title/description 和 `structuredData` 补齐对应分支。`spa/src/main.tsx` 加路由；未发布的 slug 在 Worker 和 SPA 两端都是 404。
4. **发现入口**：`/llms.txt` 的 Public pages 新增 `/questions` 和 10 个子页 URL（英文标题）。文档中心 `/docs` 的深入阅读列表加一条指向 `/questions` 的链接，Worker 正文和 `DocsPage.tsx` 两端都要加。这只是一处内链文案，并入本卡。
5. **测试**：扩展 `scripts/_check_seo.mjs`：`publicPaths` 清单加 11 个路径；为 4 种语言加无参数入口检查索引页和子页的 200、canonical、5 条 hreflang 和 FAQPage 一致性；未发布 slug 返回 404；llms.txt 含 11 个 URL。`scripts/_check_i18n.mjs` 增加四语题数一致和无空串的断言。

### 首批题目（选题，按各语言习惯措辞）

| slug | 问题（zh 选题） | 主内链 | 辅助链接 |
| --- | --- | --- | --- |
| `connect-mcp-agent` | 如何把 Agent 通过 MCP 连接到 Koinote？ | `/docs/mcp` | — |
| `mcp-supported-clients` | Koinote MCP 支持哪些客户端？ | `/docs/mcp` 及 4 个客户端子页 | — |
| `mcp-token-permissions` | MCP 令牌的只读、读写、仅发布有什么区别？ | `/docs/mcp` | — |
| `free-vs-lifetime` | 免费账号能做什么，哪些功能需要终身会员？ | `/docs` | `/pricing` |
| `ai-assistant-credits` | 站内 AI 助手如何计费？ | `/docs/ai-assistant` | `/pricing` |
| `markdown-templates` | Koinote 有哪些免费 Markdown 模板，怎么用？ | `/docs` | `/templates` |
| `export-formats` | Koinote 能导出哪些格式？ | `/docs` | — |
| `version-history-restore` | 如何查看和恢复文档的历史版本？ | `/docs/version-history` | — |
| `desktop-local-mode` | 桌面客户端支持离线或完全本地模式吗？ | `/docs` | `/download` |
| `wechat-draft-push` | 能把文章推送到微信公众号草稿箱吗？ | `/docs/wechat-official-account` | `/docs/wechat-markdown-formatting` |

开发时可以合并或替换个别题目，但须覆盖卡面列出的六类主题，总数保持 10 题左右，并在 PR 中说明理由。slug 一经发布即为公开 URL，不能使用内部名（如“Koi AI”）。

## 不做范围

- 独立聚合页 `/faq`（R6，卡 `3ff8173b`）、`/llms-full.txt`（R2，卡 `3a310bff`）、`/agents.md` 与 `/SKILL.md`（R3，卡 `5f5d5cf0`）、compare 对比页（R4，卡 `4b78132c`）、sitemap `lastmod` 及首页/页脚的 llms.txt 入口（R7，卡 `ef7289f8`）。
- 不改首页、定价页、MCP 总览、助手指南已有的 FAQPage、Title、Meta Description、H1 和正文。不改首页定位、定价规则、MCP 协议和 Hub 索引策略。
- 不新增服务、后端接口、CMS、Markdown 生成器或运行时数据加载；不做 GSC 提交、IndexNow 或外链。
- 页脚和首页的新入口不在本卡；本卡只在 `/docs` 文档中心和 llms.txt 加入口。

## 文案事实依据

- 每条答案都要能在现有代码或公开文案里找到依据，优先复用这些四语词条：`spa/src/i18n/{zh,en,fr,ja}.ts`（docsCenter、pricing.faqs、home、aiGuide.faqs）、`spa/src/i18n/mcpKnowledge.ts`、`spa/src/mcpKnowledge.ts`，以及已发布的 `/docs/*` 页面正文。
- **会员与费用**：免费版支持编辑、同步、图床、导出（Markdown / HTML / DOCX / PDF）、只读分享及 1 份加密配置快照。文档 MCP、仓库 MCP 和站内 AI 助手需要终身会员，平台模型按实际用量扣 credits。静态问答不写币种、售价或赠送额度，价格一律链接到 `/pricing`（实时读取 `/api/billing/pricing`）。
- **MCP**：Streamable HTTP，端点 `https://koinote.app/mcp`，用文档 PAT 作 Bearer 凭证，可从只读令牌开始。只支持 OAuth、无法设置 Bearer 的客户端不能直连。“仅发布”令牌可读取文档、维护 GEO 摘要并推送公众号草稿。检索是标题和正文的不区分大小写子串匹配。不得承诺语义/向量检索、RAG、双链、BYOK 免扣 credits 或自带外部图床。
- **桌面端**：支持本地优先和完全本地加密模式；联网 Agent、云同步和发布需要云端模式。
- **GEO 边界**：页面不承诺被 AI 引擎收录、引用或排名。

## 文件冲突面

本卡改动的共用文件：`spa/src/seoMeta.ts`、`worker/seo.ts`、`worker/llms.ts`、`spa/src/main.tsx`、`spa/src/pages/DocsPage.tsx`、`scripts/_check_seo.mjs`、`scripts/_check_i18n.mjs`。新增 `spa/src/publicQuestions.ts` 和 `spa/src/pages/PublicQuestionsPage.tsx`。

评估时（2026-12-11），R2/R3/R4/R6/R7 各卡在本地和远端都没有未合并提交，相对 `main@92a413b` 无差异。本卡最先开工，以 `main@92a413b` 为基线开发。本卡先合并后，上述各卡在改同一批文件（`PUBLIC_PAGE_PATHS`、`pageBody`、`structuredData`、llms.txt 正文、sitemap 测试清单）时以合并后的 `main` 为冲突处理基线，保留 `/questions` 的条目。若其中某卡先于本卡合并，本卡就 rebase 到新的 `main`，保留对方的条目。各卡可并行开发，不设 `blocked_by`。

## 开发验收

1. **HTTP**：用本地 Worker（Wrangler，运行构建产物），以 curl 请求 `/questions` 和 10 个子页，每个都覆盖无参数入口和 `?lang=zh|en|fr|ja`，共 55 个响应。全部为 200，禁用 JS 的原始 HTML 中能读到 H1 问题和答案首句。`/questions/not-published` 与大小写或尾斜杠变体按现有规则处理（未发布为 404）。HEAD 与 GET 一致。
2. **结构化数据**：每个子页恰有一个 `FAQPage`，`mainEntity` 只有一个 `Question`，`name` 和 `acceptedAnswer.text` 与可见问答一致，无空项、跨语言内容或 HTML 残留。索引页没有 FAQPage。canonical 指向带当前语言参数的规范 URL，hreflang 5 条（含 x-default）。
3. **sitemap 与 llms.txt**：`/sitemap.xml` 包含 11 个新路径各 5 个 URL，且有完整 alternates。`/llms.txt` 包含 11 个新 URL，原有断言（定位句、四语段落、客户端路径、OAuth/RAG 等术语）仍然通过。
4. **内链**：每个子页至少有一个可点击的 `/docs` 内链；在显式语言下链接保留 `?lang=`。`/docs` 文档中心可点进 `/questions`，`/questions` 可点进 10 个子页。
5. **SPA**：在真实浏览器中验证首屏接管、语言切换、从 `/docs` → `/questions` → 子页 → 其他公开页的站内跳转和历史返回。正文与 head（title、description、canonical、JSON-LD）同步，离开子页后没有残留 FAQPage。
6. **回归**：同 URL、同语言对照改前改后，已有公开页的 Title、Meta Description、H1、canonical 和 hreflang 不变。首页、定价、MCP、助手指南的 FAQPage 及首页实体、定价 Offer 和 BreadcrumbList 输出不变（`/docs` 深入阅读新增的一条链接除外）。
7. **文案审核**：四语逐题核对首句、会员边界、费用和产品用词，结果不得违反“文案事实依据”；四语题数相同、无空串、无缺译。
8. **公开边界**：公开 HTML、SPA 产物、Worker bundle、`/llms.txt` 和 `/api/docs` 都不含本文件名、任务 ID 或内部正文。本文件只存于仓库根的 `internal-docs/`。
9. **自动检查**：开工前看负载和 MemAvailable，全量测试和构建串行执行，有其他重活或可用内存低于 2 GiB 时等待。至少运行 `npm run test:seo`、`npm run test:docs-center`、`npm run test:i18n`、`npm run test:mcp`、`npm run typecheck`、`npm run build`，以及修改脚本的 `node --check` 和 `git diff --check`，记录实际命令和结果。

## 证据与上线后观察

本次评估核对了源码、本地和远端分支、相邻卡描述和公开资源入口，没有修改业务代码，也没有运行测试或构建。实现、运行时 HTML 和浏览器回归由开发阶段验证。Worker 测试中模拟的后端响应须标明；本卡不涉及数据库。

上线后（由获授权的发布方执行）2–4 周，在 GSC 按“查询 × 页面”观察 `/questions/*` 的曝光和点击，在已有 Cloudflare Web Analytics 的 AI 来源口径下观察来自 AI 引擎的引荐。排名、富结果、AI 引用都不作为合入前的通过条件。

## 关闭记录（开发阶段填写）

每个 review 问题关闭时，逐项记录根因、实际改动、受影响链路、验证结果和剩余限制，并区分本地 HTTP、真实浏览器、外部服务模拟验证和生产验收。跳过的测试、设计说明或测试原型不能当作真实实现已验证。

### 2026-12-11 初始实现

- **基线**：`main@92a413b`（本地、`main`、`origin/main` 一致），未 rebase 其他卡。
- **改动文件**：
  - 新增 `spa/src/publicQuestions.ts`（10 题 × 四语，题目、答案、正文、内链、索引文案）和 `spa/src/pages/PublicQuestionsPage.tsx`（索引页与 10 个 SPA 页面）。
  - `spa/src/seoMeta.ts` 注册 `/questions` 与 10 个子页；`worker/seo.ts` 渲染正文、FAQPage、BreadcrumbList；`worker/llms.ts` 增加 11 个 URL。
  - `spa/src/main.tsx` 增加 11 条路由；`spa/src/pages/DocsPage.tsx` 的深入阅读新增问答入口，并让指南链接保留显式 `?lang=`。
  - `scripts/_check_seo.mjs` 覆盖 11 个路径、55 个语言 URL、FAQPage 内容、404、llms.txt、文档入口；`scripts/_check_i18n.mjs` 覆盖四语题数、非空、内链与未复制。
- **本地 HTTP（Wrangler 运行构建产物）**：`/questions` 与 10 个子页 × 无参数 + `zh/en/fr/ja` 共 55 个响应全部 200；索引页无 FAQPage，子页恰有一个且 `mainEntity` 仅 1 项；`/questions/not-published` 为 404；`/llms.txt` 含 11 个新 URL。脚本输出 `responses=55, failures=0`。
- **真实浏览器（本地 Chromium）**：从 `/docs` 点击进入 `/questions`，再进入子页、`/docs/mcp` 并历史返回；语言菜单切到日语后标题、描述、canonical、FAQPage 同步更新；离开子页后旧 FAQPage 被替换或移除，索引页无 FAQPage。首屏静态正文在 React 接管前可见，接管后 `#root > .seo-static` 消失。
- **回归对照（改前/改后同 URL 同语言）**：用 `main@92a413b` 与当前 Worker 分别渲染 24 个既有公开页 × 5 种语言入口，共 120 个响应，比较 title、description、H1、canonical、5 条 hreflang、OG 标题/描述、BreadcrumbList 与 FAQPage；输出 `compared=120 failures=0`。`/docs` 仅有约定的新增内链差异，head 与结构化数据不变。
- **自动检查**：`node --check scripts/_check_seo.mjs`、`node --check scripts/_check_i18n.mjs`、`git diff --check` 通过；`npm run typecheck`、`npm run test:seo`、`npm run test:docs-center`（16 通过）、`npm run test:i18n`（1748 通过）、`npm run test:mcp`（28 通过）、`npm run build` 全部通过。
- **公开边界**：对 `spa/dist`、Worker bundle 和 `/llms.txt` 检索本文件名、任务 ID 与内部正文标记，均无命中；`internal-docs/` 不进入公开树、文档 bundle 或 `/api/docs`。
- **验证性质**：本地 Wrangler HTTP 与真实 Chromium 浏览器为实际运行验证；Worker 测试中的 `/pricing`、仓库接口为模拟后端响应，不代表生产后端验收；未执行合并、部署、GSC/IndexNow 或生产环境验证，这些属于后续发布阶段。
- **剩余限制**：卡面引用的 R1 原始需求文档本机不存在，本实现按卡面描述与本文选题执行；若 R1 另有题目或 URL 约定，需要负责人补充后再评估。
