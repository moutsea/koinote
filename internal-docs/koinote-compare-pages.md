# Koinote 对比页 /compare（R4）

## 交付与责任

2026-12-12 需求评估。顶层卡 `4b78132c-af9a-4ad7-9479-c25f30e85e96`（外部编号 R4）交付一个 PR：新增公开聚合页 `/compare` 和 3 个对比子页（Koinote vs Notion / Obsidian / Logseq），并在首页和 `/pricing` 各补一条内链。卡里只新增一类公开页面，首页和定价页只各加一条链接，可以一次评审、整体回退，判定为原子任务，不拆卡。

- **需求来源**：`~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md` 的 R4（本机实际路径 `/var/lib/kandev/workspace/koinote/docs/dev-requirements/`）。原文：聚合页 `/compare` 加三页 koinote vs Notion / Obsidian / Logseq，比较定价、MCP、本地与云端、导出四个维度；价格以对方官网为准并标核查日期；首页与 `/pricing` 补内链。验收：4 页 200，价格数字有来源与核查日期，进 sitemap。
- **规模与风险**：中等规模、中风险。代码完全复用现有公开页机制，工作量集中在 3 个竞品 × 4 个维度 × 四语（zh/en/fr/ja）的事实核对。风险依次是：
  1. 竞品价格、套餐或能力写错，或写成贬损性比较（对外事实与商标风险，最高）。
  2. Koinote 自身写错收费、会员门槛，或承诺不存在的能力。
  3. 首页和定价页的 title、description、H1、FAQPage、Offer 回归。
  4. 某语言缺译或串语言。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责四语文案、事实核对记录、实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，不合并、不部署、不做生产变更，这一限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-compare-beu`，目标分支 `main`。评估时本地 HEAD、`main` 和 `origin/main` 都是 `a52b8cf`（已含 R1 `/questions` 和 R5 模板页）。没有数据迁移和配置变更，回滚时回退本 PR 即可。
- **依赖**：没有前驱卡，`blocked_by` 为空。

## 现状与可复用实现

- 线上 `https://koinote.app/compare` 实查返回 404（2026-12-12 curl），代码中没有 compare 页面。
- 公开页唯一注册表是 `spa/src/seoMeta.ts` 的 `PublicPage` 和 `PUBLIC_PAGE_PATHS`。Worker 的 `classifyPath`、canonical 和 `sitemapXml` 都遍历它，每页自动产出无参数版和 `?lang=zh|en|fr|ja` 共 5 个 URL，以及完整 hreflang（含 x-default）。未注册的路径继续返回 404。
- 直接照搬 R1 的程序化子页先例：`spa/src/publicQuestions.ts`（ID 列表、路径表、四语文案集中在一个文件）、`spa/src/pages/PublicQuestionsPage.tsx`（索引页加子页），以及 `worker/seo.ts` 里的 `pageBody`、meta 和 `structuredData` 分支。本卡新增 `spa/src/publicCompare.ts` 和 `spa/src/pages/PublicComparePage.tsx`，文案不写进四个大语言文件。
- 首页内链位置：`worker/seo.ts` 的 `case "home"`（CTA 行）和 `spa/src/pages/HomePage.tsx`。定价页内链位置：`worker/seo.ts` 的 `case "pricing"` 末尾和 `spa/src/pages/PricingPage.tsx`。
- Koinote 价格的真值在后端 `/api/billing/pricing`。对比页不硬编码 Koinote 的币种和售价，统一写“终身会员一次性付费，价格见 /pricing”并链接过去。

## 范围

1. **聚合页 `/compare`**：四语标题、简介，以及 3 个对比子页的卡片或列表，每项附一句话差异摘要并链接到子页，显式语言下保留 `?lang=`。底部写明“竞品信息核查日期 YYYY-MM-DD，以对方官网为准”。保留现有文档类页面的 BreadcrumbList 规则。
2. **3 个子页**：`/compare/notion`、`/compare/obsidian`、`/compare/logseq`。slug 一经发布就是公开 URL，开发时如需改名，须在 PR 中说明。每页包含：
   - H1，例如“Koinote 与 Notion 对比”。首段用 1–2 句说明各自适合谁。
   - 一张四维对比表（定价、MCP / Agent 接入、本地与云端、导出），四语一致，每个单元格都有依据。
   - 竞品的每个价格数字后面都要附官网来源链接（`rel="nofollow noopener"`，新窗口可选）和核查日期，两者在页面上可见。
   - 至少一个内链指向 Koinote 对应页面（`/pricing`、`/docs/mcp`、`/download`、`/docs`）。
3. **注册与路由**：`PublicPage` 和 `PUBLIC_PAGE_PATHS` 加入 4 个路径（sitemap 自动覆盖）。`worker/seo.ts` 补齐 `pageBody`、title、description 和 BreadcrumbList。`spa/src/main.tsx` 加路由。未发布的 slug（如 `/compare/evernote`）在 Worker 和 SPA 两端都返回 404。
4. **内链（并入本卡的两处小改动，验收时单独点名）**：
   - 首页加一条指向 `/compare` 的链接，Worker 首屏和 `HomePage.tsx` 两端都加。
   - `/pricing` 加一条指向 `/compare` 的链接，Worker 首屏和 `PricingPage.tsx` 两端都加。
   - 只加链接，不改两页已有的 title、description、H1、FAQPage、Offer 和正文。
5. **测试**：扩展 `scripts/_check_seo.mjs`：`publicPaths` 清单加 4 个路径；四语加无参数入口共 20 个响应检查 200、canonical 和 5 条 hreflang；检查每个子页都有价格来源链接和核查日期文本；未发布 slug 返回 404；sitemap 含 4 × 5 个 URL；首页和 `/pricing` 的 HTML 含 `/compare` 链接。`scripts/_check_i18n.mjs` 增加四语子页数、维度数一致和无空串的断言。

## 不做范围

- 不改 `/llms.txt`（R4 验收没有要求；需要时另开卡，或由 R2/R7 统一处理）。不改页脚和顶部导航。
- 不加 FAQPage、Product、Offer 或 Review 结构化数据，不给竞品打分或排名，不写“最好”“替代”之类的绝对化措辞。
- 不改首页、定价页已有的 Title、Meta Description、H1、FAQPage、Offer 和正文。不改定价规则、MCP 协议和 Hub 索引策略。
- 不在运行时抓取竞品价格，不新增服务、后端接口、定时任务或配置。竞品信息是带核查日期的静态文案，过期由人工复核更新。
- 不做 GSC 提交、IndexNow 或外链建设。
- 其他需求卡的内容（R2 `/llms-full.txt`、R3 `agents.md`/`SKILL.md`、R6 `/faq`、R7 lastmod 与 llms.txt 入口、R8 changelog）不在本卡。

## 文案事实依据与核查规则

**总规则**：每个单元格都要能指到出处。竞品的出处必须是对方官网或官方文档；Koinote 的出处是现有代码或已发布的公开文案。找不到官方依据时，单元格写“官网未公布”或“未提供官方支持”并附核查日期，不能推测，也不能编数字。核查日期统一写开发时实际 curl 或浏览器核对的日期，不沿用本文的评估日期。

**评估时的预核查（2026-12-12 curl，仅作开发起点，开发时必须重新核对并以页面实际文字为准）**：

| 竞品 | 来源 | 评估时读到的价格文本 | 开发时待确认 |
| --- | --- | --- | --- |
| Notion | `https://www.notion.com/pricing` | Free $0 / seat / month；Plus $10 / seat / month；Business $20 / seat / month；Enterprise 联系销售 | 页面同时有年付和月付两种价格，必须写明所引数字对应的计费周期。AI 功能是否单独收费。官方 MCP（托管服务）是否存在，以及适用的套餐 |
| Obsidian | `https://obsidian.md/pricing` | 应用个人使用免费；Sync $4 / user / month（年付）；Publish $8 / site / month（年付）；Commercial $50 / user / year；Catalyst $25 一次性 | 月付价格；Sync 的其他档位（页面上另有 $10 档，要确认它对应哪个档位）；是否有官方 MCP（目前所知只有社区插件，社区插件不算官方能力） |
| Logseq | `https://logseq.com/`（SPA，curl 读不到正文） | 未读到价格 | 必须用浏览器核对官网或官方文档：应用本身免费开源；Sync 是否公开售价，未公开就写“官网未公布”。是否有官方 MCP |

**Koinote 一侧**（与 R1 `internal-docs/koinote-geo-questions.md` 的“文案事实依据”一致，并复用 `spa/src/i18n/{zh,en,fr,ja}.ts` 的 pricing 和 home 词条，以及 `spa/src/mcpKnowledge.ts`）：

- **定价**：免费版支持编辑、同步、图床、导出、只读分享和 1 份加密配置快照。终身会员一次性付费，解锁文档 MCP、仓库 MCP、站内 AI 助手等。平台模型按实际用量扣 credits。售价不写数字，链接到 `/pricing`。
- **MCP**：官方 Streamable HTTP 端点 `https://koinote.app/mcp`，用文档 PAT 作 Bearer 凭证，有只读、读写、仅发布三种令牌。只支持 OAuth 的客户端不能直连。不得承诺语义检索、RAG、双链或 BYOK 免扣 credits。
- **本地与云端**：Web 端走云端同步；桌面端（macOS / Windows）支持本地优先和完全本地加密模式；联网 Agent、云同步和发布需要云端模式。
- **导出**：Markdown / HTML / DOCX / PDF（以现有导出代码和文案为准）。
- **语气**：写事实，不贬损对方，在合适处说明对方擅长的场景（例如 Notion 的团队协作和数据库）。页面不承诺被 AI 引擎收录或引用。

## 文件冲突面

本卡改动的共用文件：`spa/src/seoMeta.ts`、`worker/seo.ts`（新增分支，加上 `case "home"` 和 `case "pricing"` 各一行内链）、`spa/src/main.tsx`、`spa/src/pages/HomePage.tsx`、`spa/src/pages/PricingPage.tsx`、`scripts/_check_seo.mjs`、`scripts/_check_i18n.mjs`。新增 `spa/src/publicCompare.ts` 和 `spa/src/pages/PublicComparePage.tsx`。

评估时相邻卡的状态：

- R3（`agents.md`/`SKILL.md`，分支 `feature/koinote-skill-md-age-k84`，提交 `7815450`）未合入 `main`。它同样修改 `worker/seo.ts` 的 `case "home"` CTA 区域、`HomePage.tsx`、`scripts/_check_seo.mjs` 和 `worker/llms.ts`，与本卡在首页内链处有行级冲突。
- R2（`feature/koinote-llms-full-tx-iff`）在评估时相对 `92a413b` 没有提交。

各卡可并行开发，不设 `blocked_by`。冲突处理基线是“谁先合并谁就是基线”：如果 R3 先合并，本卡 rebase 到新的 `main`，首页上保留 R3 的 agents.md 行，把 `/compare` 链接放在其相邻的独立一行；如果本卡先合并，R3 rebase 时保留本卡的 `/compare` 链接和测试条目。

## 开发验收

1. **HTTP**：用本地 Worker（Wrangler，运行构建产物），以 curl 请求 `/compare` 和 3 个子页，每页覆盖无参数入口和 `?lang=zh|en|fr|ja`，共 20 个响应。全部为 200，禁用 JS 的原始 HTML 中能读到 H1 和对比表。未发布 slug，以及大小写和尾斜杠变体，按现有规则处理（未发布返回 404）。HEAD 与 GET 一致。
2. **价格来源与核查日期**：3 个子页四语中的每个竞品价格数字，都在可见正文里有官网来源链接和核查日期，日期是开发时实际核对的日期。PR 描述附核对记录：URL、核对方式（curl 或浏览器）、日期和原文摘录。没有官方价格的项写“官网未公布”。
3. **sitemap**：`/sitemap.xml` 包含 4 个新路径各 5 个 URL，alternates 完整。原有 URL 集合不变。
4. **head**：canonical 指向带当前语言参数的规范 URL，hreflang 5 条（含 x-default）。四语 title 和 description 互不相同，也不与已有页重复。没有 FAQPage、Product 或 Offer。
5. **内链（点名验收）**：首页和 `/pricing` 两端（Worker 首屏和 SPA）都能点进 `/compare`，显式语言下保留 `?lang=`。`/compare` 能点进 3 个子页，每个子页至少有一个 Koinote 站内链接。
6. **SPA**：在真实浏览器中验证首屏接管、语言切换，以及首页 → `/compare` → 子页 → `/pricing` 的站内跳转和历史返回。正文与 head（title、description、canonical、JSON-LD）同步。
7. **回归**：同 URL、同语言对照改前改后，已有公开页的 Title、Meta Description、H1、canonical、hreflang、FAQPage、Offer 和 BreadcrumbList 不变。首页和 `/pricing` 正文只多出约定的那一条链接。
8. **文案审核**：四语逐页核对 Koinote 一侧的事实不违反“文案事实依据”，竞品一侧每格都有出处。四语子页数和维度数相同，无空串、无缺译，没有贬损或绝对化措辞。
9. **公开边界**：公开 HTML、SPA 产物、Worker bundle、`/llms.txt` 和 `/api/docs` 都不含本文件名、任务 ID 或内部正文。本文件只存放在仓库根的 `internal-docs/`。
10. **自动检查**：开工前看负载和 MemAvailable，全量测试和构建串行执行，有其他重活或可用内存低于 2 GiB 时等待。至少运行 `npm run typecheck`、`npm run test:seo`、`npm run test:i18n`、`npm run test:docs-center`、`npm run build`，以及对改过的脚本运行 `node --check` 和 `git diff --check`，记录实际命令和结果。

## 证据与上线后观察

本次评估核对了需求原文、源码、本地和远端分支、相邻卡的分支差异、线上 `/compare` 状态，并用 curl 预读了 Notion 和 Obsidian 的定价页（Logseq 首页是 SPA，curl 读不到正文）。评估阶段没有修改业务代码，也没有运行测试或构建。

上线后（由获授权的发布方执行）2–4 周，在 GSC 按“查询 × 页面”观察 `/compare/*` 的曝光和点击。竞品价格建议每季度人工复核一次，复核时更新核查日期。排名、富结果和 AI 引用都不作为合入前的通过条件。

## 关闭记录（开发阶段填写）

每个 review 问题关闭时，逐项记录根因、实际改动、受影响链路、验证结果和剩余限制，并区分本地 HTTP、真实浏览器、外部服务模拟验证和生产验收。跳过的测试、设计说明或测试原型不能当作真实实现已验证。
