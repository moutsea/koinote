# Koinote 独立常见问题页 /faq

## 交付与责任

2026-12-12 需求评估。顶层卡 `3ff8173b-fac4-4a95-bfd3-6ea722a671f4`（外部需求 R6，来源 `~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md`）交付一个 PR：新增公开页 `/faq`，把首页 5 问与定价页 8 问汇总成一页，带一个 FAQPage，并进入 sitemap 与 `/llms.txt`。只新增一个公开页面及其发现入口，可一次评审、整体回退，判定为原子任务，不拆卡。

与已完成卡的区别：`65122091`（PR #23）与 `a4ed781d`（PR #28）给首页和定价页内嵌 FAQPage，已上线；本卡新建独立页面，`/faq` 当前返回 404。

- **规模与风险**：小到中等规模，低风险。文案全部复用现有四语问答，新写的只有标题、描述、导语和两个分组标题。最可能影响用户的问题：汇总页与首页、定价页的问答不一致（尤其 credits 数字和会员边界）；某种语言缺译或混入其他语言；新增公开页让已有页面的 title、canonical、hreflang、FAQPage 或 sitemap 回归。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责四语文案、实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-faq-m0r`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `e312e22`。无数据迁移和配置变更，回滚时回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。R1 `/questions`、R2 llms-full、R3 agents.md、R4 `/compare`、R5 模板、R8 changelog 均已合入 `main`。

## 现状与可复用实现

- 首页问答：四语 `t.home.faqs`（5 条），Worker 用 `renderFaq` 渲染 H2，SPA 用 `components/PublicFaq.tsx` 的 `PublicFaq`。
- 定价页问答：四语 `t.pricing.faqs`（8 条）和 `t.pricing.faqTitle`，Worker 在 `pageBody` 的 pricing 分支用 h3 渲染，SPA 在 `PricingPage.tsx` 用卡片 h3 渲染，`useFaqStructuredData` 同步 head。
- FAQPage 生成：`spa/src/seoMeta.ts` 的 `faqStructuredData(entries)` 与 `FAQ_STRUCTURED_DATA_ID`；Worker 在 `worker/seo.ts` 约 1077 行按页面挑选 `faqs` 后交给 `renderDocument`。
- 公开页注册：`spa/src/seoMeta.ts` 的 `PublicPage` 与 `PUBLIC_PAGE_PATHS`。Worker 的 `classifyPath`、canonical、hreflang（含 x-default）与 `sitemapXml` 都遍历它，每页自动产出无参数与 `?lang=zh|en|fr|ja` 共 5 条 URL。未注册路径继续 404。
- 先例：`/questions`（`spa/src/publicQuestions.ts` + `PublicQuestionsPage.tsx`）把页面专属四语文案放在独立模块，不写进四个大语言文件，减少冲突。本卡沿用该做法。
- `/llms.txt` 与 `/llms-full.txt` 共用 `worker/llms.ts` 的 `shared` 开头，Public pages 列表加一行即两处都有。

## 范围

1. **页面 `/faq`**：H1 为本页标题，一段导语，两个 H2 分组：「产品与账号」放 `t.home.faqs` 5 条，「会员与计费」（沿用 `t.pricing.faqTitle` 或新词条，开发时择一并在 PR 说明）放 `t.pricing.faqs` 8 条，问题用 H3，答案紧随其后。问答文本直接引用两处现有数组，不复制、不改写，保证与首页、定价页逐字一致。分组下各放一个回到 `/`、`/pricing` 的内链，链接保留显式 `?lang=`。
2. **结构化数据**：一个 FAQPage，`mainEntity` 13 个 `Question`，顺序、`name`、`acceptedAnswer.text` 与可见文本逐字一致；另保留文档类页面的 BreadcrumbList（首页 → 常见问题）。
3. **四语页面文案**：新模块 `spa/src/publicFaq.ts`，含 zh/en/fr/ja 的 title、description、intro、分组标题。标题不超 60 字、不含 `/`；不承诺未上线能力，不出现新的价格数字。
4. **注册与路由**：`PublicPage` 与 `PUBLIC_PAGE_PATHS` 加 `faq: "/faq"`；`publicPageMeta`、Worker `pageBody`、`structuredData`、faqs 选择处补分支；`spa/src/main.tsx` 加路由与 `PublicFaqPage`，页面调用 `useFaqStructuredData`（首屏接管、切换语言更新、离页移除）。`/faq/xxx` 在 Worker 与 SPA 两端都是 404。
5. **发现入口**：`worker/llms.ts` Public pages 加 `- [Frequently asked questions](https://koinote.app/faq)`。站内入口：首页问答区末尾与定价页问答区末尾各加一条「查看全部常见问题」链接，Worker 与 SPA 两端都加。这是几处内链文案，并入本卡（见待确认问题 2）。
6. **Changelog**：四份 `CHANGELOG*.md` 的 `[Unreleased]` → Added 各补 1 条，四语条目数与分类一致，不写 PR 号、卡号或内部路径。
7. **测试**（同 PR 交付）：
   - `scripts/_check_seo.mjs`：`publicPaths` 加 `/faq`；FAQ 初始 HTML 循环加入 `/faq`，按无参数与四语 5 个入口断言 200、一个 FAQPage、13 条与可见 H3/段落逐字一致、且等于 `home.faqs` 与 `pricing.faqs` 拼接；`/faq/unknown` 404；`/llms.txt` 与 `/llms-full.txt` 含 `https://koinote.app/faq`；sitemap 含 `/faq` 5 条及完整 hreflang；首页、定价页含指向 `/faq?lang=<locale>` 的链接。
   - `scripts/_check_i18n.mjs`：`publicFaq` 四语字段齐全、无空串。
   - SPA 接管与离页：按 `_check_pricing_page.mjs` 的做法断言 `/faq` 首屏脚本被接管而不重复，切语言后重写，卸载后移除。

## 不做范围

- 不改首页、定价页现有问答文案、Title、Meta Description、H1、价格与 Offer。
- 不移除首页、定价页已有的 FAQPage，不并入 `/questions`、MCP 指南或助手指南的问答。
- 不改页脚（R7 卡 `ef7289f8` 正在改 `AppFooter.tsx`），不做 sitemap lastmod（属 R7）。
- 不新增问答条目，不做搜索、折叠筛选或新组件框架。

## 验收标准

1. 本地 Wrangler 运行构建产物，curl `/faq`、`/faq?lang=zh|en|fr|ja` 均 200；禁用 JS 的初始 HTML 可读到 H1、两个分组和 13 对问答，语言正确无串语。
2. 每个入口的 JSON-LD 恰有一个 FAQPage、13 个 Question，与可见问答及首页、定价页同语言数据逐字一致；canonical 与 5 条 hreflang（含 x-default）正确。
3. `/sitemap.xml` 含 `/faq` 的 5 条 URL；`/llms.txt`、`/llms-full.txt` 含 `/faq` 链接，llms-full 共用开头断言仍通过。
4. 首页、定价页的问答区末尾有指向 `/faq` 的链接且保留显式语言；两页原有 Title、H1、canonical、hreflang、FAQPage、Offer 输出与改前一致（测试快照或逐项对照）。
5. 真实浏览器：首页 → `/faq` → 定价页 → 历史返回，任一时刻只有当前页的一个 FAQPage；`/faq` 切换语言后正文与 head 同步。
6. `npm run typecheck`、`npm run test:seo`、`npm run test:i18n`、`npm run test:docs-center`、`npm run test:changelog`、`npm run build` 通过，记录实际命令与结果。重活串行，开工前查看 load 与 MemAvailable，可用内存低于 2 GiB 或已有重活时等待。
7. 公开页、文档 bundle、`/llms.txt`、`/api/docs` 不含本文件名、卡号或内部正文；本文件只存于仓库根 `internal-docs/`。

## 文件冲突面

`spa/src/seoMeta.ts`（`PUBLIC_PAGE_PATHS`）、`worker/seo.ts`（`pageBody`、`structuredData`、faqs 选择）、`worker/llms.ts`、`spa/src/main.tsx`、`HomePage.tsx`、`PricingPage.tsx`、`scripts/_check_seo.mjs`、`scripts/_check_i18n.mjs`、四份 `CHANGELOG*.md`。

与 R7 卡 `ef7289f8`（sitemap lastmod 与 llms.txt 入口，评估中，未开工）重叠：`worker/seo.ts`、`spa/src/seoMeta.ts`、`scripts/_check_seo.mjs`、`CHANGELOG*.md`。两卡并行，不设 `blocked_by`，先合并者为基线，后合并方 rebase。若 R7 先合并，本卡须在其 lastmod 日期表为 `/faq` 补日期（R7 文档写明类型约束会强制）。

## 证据与上线后观察

本次评估核对了需求原文 R6、`main` 源码、板面在途卡与分支。功能实现、运行时 HTML 与浏览器回归由开发阶段验证；评估阶段没有运行测试，未连接数据库，未复测生产或 GSC。上线后 2–4 周由获授权的发布方在 GSC 观察 `/faq` 收录与查询样本，不作为合入条件。

## 待确认问题与默认决定

1. **同一问答在三页都有 FAQPage**：Google 结构化数据指南建议站内重复的问答只标记一处。按卡面要求，默认保留首页、定价页现有 FAQPage，`/faq` 也输出完整 FAQPage；自 2023 年起 FAQ 富结果基本只对政府与健康类站点展示，对本站影响很小。若负责人倾向只标一处，再改为由 `/faq` 独占，需要回改 PR #23/#28 的输出，另行决定。
2. **站内入口**：默认在首页与定价页问答区末尾各加一条链接，不动页脚。
