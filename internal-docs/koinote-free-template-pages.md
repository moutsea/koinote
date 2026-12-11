# 模板详情页补齐（R5）：免费模板 daily-note / table 公开页 + 会员模板公开页评估

> 内部文档，仅放 `internal-docs/`，不得进入 `docs/`、`public/`、文档 bundle 或 `/api/docs`。

- Kandev 卡：20c86ce9-039f-4211-b90d-d57d3e86ac56
- 仓库：moutsea/koinote；基线分支 `main`（评估时 HEAD 92a413b）；工作分支 `feature/koinote-9ox`
- 需求来源：`~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md`（R5）。文档在 nuc 主机上，不在本机。用户已在 nuc 上核对，校验值与本地一致，并提供了 R5 原文：“先补 2 个免费模板（每日记录、通用表格）详情页；再评估 10 个会员模板是否建公开页（只评估，不建）。验收：2 页 200 进 sitemap，评估结论写进卡面。”与卡面描述一致。

## 1. 需求

1. 为 2 个免费模板补公开详情页：每日记录 `daily-note`、通用表格 `table`。
2. 评估 10 个会员（`tier: "lifetime"`）模板是否建公开页：只评估，不建。

卡面验收：2 页返回 200 且进入 sitemap；评估结论写进卡面。

## 2. 现状（已读代码）

- 模板定义：`spa/src/documentTemplates.ts` 共 15 个模板。免费 5 个：meeting-notes、daily-note、weekly-review、todo-list、table；会员 10 个：daily-report、weekly-report、okr、kpi、article-outline、research-paper、project-readme、product-requirements、decision-record、technical-design。
- 已有公开页 3 个：`/templates/meeting-notes`、`/templates/weekly-review`、`/templates/todo-list`。公开页用的示例正文是 `spa/src/publicTemplates.ts` 里 `templateGallery[locale].examples[id]` 的独立示例（zh/en/fr/ja），不是编辑器里的模板正文。
- 一个公开模板页涉及的注册点（新增 2 页逐一照做，复用现有实现，不新建机制）：
  | 层 | 文件 | 现状 |
  |---|---|---|
  | 公开模板 ID / 路径 / 文案 | `spa/src/publicTemplates.ts` | `PUBLIC_TEMPLATE_IDS`、`PUBLIC_TEMPLATE_PATHS`、`TEMPLATE_PAGE_IDS`、4 语言 `examples` |
  | SPA 路由 | `spa/src/main.tsx` | 每页一个 `createRoute` + routeTree 注册 |
  | 页面组件 | `spa/src/pages/PublicTemplatesPage.tsx` | `XxxTemplatePage = () => <PublicTemplateExample id=... />` |
  | 公开页注册与 meta | `spa/src/seoMeta.ts` | `PublicPage` 联合类型、`PUBLIC_PAGE_PATHS`、`publicPageMeta` 的 case |
  | Worker 预渲染与 sitemap | `worker/seo.ts` | 静态正文 case（`<h1>`+描述+`<pre>`示例）；sitemap 由 `PUBLIC_PAGE_PATHS` 自动生成（含 4 语言 + x-default hreflang） |
  | 增长埋点白名单 | `backend/internal/server/browser_analytics.go` `validGrowthAction` | `template_try` 只接受 3 个路径 |
  | 注册归因路径白名单 | `backend/internal/server/registration_attribution.go`；`spa/src/registrationAttribution.ts` | 两侧各自硬编码 3 个模板路径 |
  | 测试 | `scripts/_check_seo.mjs`、`scripts/_check_registration_attribution.mjs`、`browser_analytics_test.go`、`registration_attribution_test.go` | 断言只覆盖 3 页 |
- 不涉及：计费、权限、数据库迁移。`canUseDocumentTemplate` 对 free 模板本就放行；“用这份内容开始写作”走 `/editor?create=true&template=<id>`，开发时需确认编辑器对 `daily-note` / `table` 的 `publicDraft` 恢复链路（`DocumentTemplateDialog` 的 `publicDraft.id: PublicTemplateId`）随类型扩展后正常。

## 3. 原子性判定

当前卡是原子任务：只做“新增 2 个免费模板公开页”这一件事，一个 PR。前后端白名单的改动是这 2 个新路径能正常埋点和归因的必要部分，不属于另一个模块，不单独拆卡。
会员模板评估只产出结论（写进本文档和卡面），没有代码，不建卡、不出 PR。

## 4. 范围

做：
- 按第 2 节注册点新增 `/templates/daily-note`、`/templates/table`，提供 zh/en/fr/ja 示例标题、描述、示例 Markdown（`table` 示例需含 GFM 表格；预览白名单已含 table 元素）。
- `/templates` 列表页自动展示 5 个免费模板（由 `PUBLIC_TEMPLATE_IDS` 驱动，无需改布局）。
- 后端 `template_try` 白名单和注册归因白名单（前后端两份）加入 2 个新路径。
- 补齐上述测试断言。

不做：
- 不建任何会员模板公开页，不把会员模板路径放进 sitemap。
- 不改首页、Hub、页脚、llms.txt 等入口文案或内链（现有入口只指向 meeting-notes 和 `/templates`）。
- 不重构白名单为共享常量，不新增配置、迁移或框架。
- 不部署，不合并 PR。

## 5. 验收标准

1. `GET`/`HEAD` `https://koinote.app/templates/daily-note` 和 `/templates/table` 返回 200，`?lang=zh|en|fr|ja` 均 200；Worker 预渲染正文含对应语言的 `<h1>`、描述和示例；canonical 与 hreflang 和现有模板页一致。
2. `/sitemap.xml` 中两条路径各含 x-default + 4 语言共 5 条 `<url>`，每条带完整 alternates；sitemap 不含任何会员模板 ID 路径。
3. `/templates` 列表显示 5 个免费模板并链到各自详情页；`/templates/okr` 等未公开路径仍为 404。
4. 新页面试写触发 `template_try` 并被后端接受；从新页面注册的归因路径记为 `/templates/daily-note` 或 `/templates/table`，不再落空。
5. 未登录点“用这份内容开始写作”时，登录后能恢复试写内容并按对应模板创建文档。
6. 检查通过：`scripts/_check_seo.mjs`、`scripts/_check_registration_attribution.mjs`、`scripts/_check_document_templates.mjs`、`go test ./internal/server/...`（至少 browser_analytics、registration_attribution）、SPA 类型检查与构建。重活串行执行，开工前看 load 和 MemAvailable。
7. 验证记录需区分：本地 Worker 模拟请求验证、Go 单测（不连真实库的部分）、生产验收（不在本卡范围，由上线后另行确认）。

## 6. 风险

风险级别：低到中。
- SEO：新增公开 URL 和 sitemap 条目，示例内容过薄会成为低质页面。缓解：示例与描述按现有 3 页的完整度写，4 种语言都要有真实示例。
- 白名单漏改：前后端路径白名单是两份硬编码，漏一处会导致埋点或归因静默丢失。验收第 4 条覆盖。
- 会员内容泄露：公开页只用 `publicTemplates.ts` 的独立示例，不得直接渲染 `documentTemplates.ts` 中的模板正文。本卡两个都是免费模板，无此风险。

## 7. 依赖、分支与负责人

- 依赖：无前驱卡。
- 分支：从 `main` 切出（当前 `feature/koinote-9ox`），一个 PR 合回 `main`。
- 文件冲突面：`spa/src/publicTemplates.ts`、`spa/src/seoMeta.ts`、`worker/seo.ts`、`spa/src/main.tsx`、两个 Go 白名单文件。如果同期有其他 SEO 卡改这些文件，以先合并者为基线，后者 rebase。
- PR 负责人：MoutLiang（2026-12-11 用户确认）。

## 8. 会员模板公开页评估（只评估，不建）

结论（2026-12-11 用户确认，已写入卡面）：**本期不建 10 个会员模板的公开详情页**；如果后续要做，只挑搜索意图强的 2～3 个单独立卡，用独立的公开示例，不暴露付费正文。

理由：
1. 价值与付费冲突：公开页的核心是“在线试写 + 复制 Markdown”。对会员模板照搬这个交互，等于免费送出付费内容；改成“只看不试”又与现有模板页的交互不一致，需要新的页面形态和付费引导文案，超出本卡“只满足原始验收”的范围。
2. 成本：每页需 4 种语言的标题、描述和完整示例，另加路由、meta、预渲染、sitemap、两处白名单和测试。10 页约是本卡工作量的 5 倍，还要持续维护文案。
3. 质量风险：10 个同构的薄页面同时上线，容易被判为低质或重复内容，影响现有公开页。
4. 候选（如以后做）：`okr`、`product-requirements`、`weekly-report` 的关键词需求相对明确。先用 GSC 或搜索量数据验证，再决定是否立卡；具体候选需数据支持，本文不做断言。

## 9. 确认记录（2026-12-11）

1. 卡状态：用户决定开工，移到“开发中”（ce7108c3-7888-4c98-9347-512e71ef0989）。
2. R5 原文：在 nuc 主机上，用户已核对并提供原文，与卡面一致（见文首）。
3. PR 负责人：MoutLiang。
4. 会员模板评估结论（第 8 节）：用户认可，已写入卡面。

## 10. 实现与验证记录（2026-12-11）

基线调整：开工时 `origin/main` 已前进到 `666ea26`（另一张 SEO 卡先合并，改动了 `spa/src/main.tsx`、`spa/src/seoMeta.ts`、`worker/seo.ts`、`scripts/_check_seo.mjs`）。按第 7 节约定先 fast-forward 到 `666ea26`，再新增本卡提交。

改动：
- `spa/src/publicTemplates.ts`：公开模板 ID 增至 5 个；新增 `dailyNoteTemplate`、`tableTemplate` 路径与页面 ID；补齐 zh/en/fr/ja 的标题、描述和完整示例（`table` 示例含 GFM 表格）；列表页描述同步覆盖 5 个模板。
- `spa/src/seoMeta.ts`、`worker/seo.ts`、`spa/src/main.tsx`、`spa/src/pages/PublicTemplatesPage.tsx`：照现有 3 页的注册方式新增 2 页，sitemap 与路由分类由统一注册表自动生成。
- `backend/internal/server/browser_analytics.go`、`backend/internal/server/registration_attribution.go`、`spa/src/registrationAttribution.ts`：`template_try` 与注册归因白名单加入 2 个新路径。
- 测试：`scripts/_check_seo.mjs` 覆盖 5 页的列表链接、GET/HEAD 200、canonical、hreflang、预渲染标题/描述/示例、sitemap 精确 URL 与会员模板排除；`scripts/_check_registration_attribution.mjs` 及两个 Go 测试文件覆盖新路径的接受与会员路径拒绝。

验证（每项均在最后一次代码改动后执行）：
- `npm run typecheck:spa`：通过。
- `npm run typecheck:worker`：通过（`wrangler types --check` 报告类型已是最新）。
- `npm run test:seo`：通过；覆盖本地 Worker 模拟的 4 语言 GET/HEAD、sitemap 与路由同步。
- `npm run test:growth-ui`：通过；覆盖注册归因路径与入口接线。
- `npm run test:document-templates`：363 通过，0 失败；公开试写草稿的隔离、过期、容量与禁用存储检查通过。
- `cd backend && /usr/local/go/bin/go test ./internal/server/... -count=1`：`ok koinote/backend/internal/server 26.361s`。
- **数据库限制**：本机未设 `TEST_DATABASE_URL`，`TestBrowserPageviewDatabase`、`TestEmailRegistrationAttributionDatabase` 等真实数据库用例显示 SKIP；上面的 Go 结果只覆盖不连库的单测与清理函数。
- 试写恢复链路：临时脚本用真实模块校验 `daily-note`、`table` 的公开 ID 识别、草稿写入/读取和 `buildDocumentFromTemplate`，两页均通过。未做真实浏览器登录后建文档的端到端验收。
- `npm run build`：通过（Vite 生产构建完成；仅有既有的 KaTeX 字体运行时解析提示与 chunk 大小警告）。
- 生产 HTTP/浏览器与搜索引擎收录验收不在本卡范围，按第 5 节由上线后另行确认。
