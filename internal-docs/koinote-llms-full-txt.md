# koinote 新建 /llms-full.txt 需求评审（SEO/GEO R2）

本文件仅用于内部需求、开发交接与验收记录。存放于仓库根目录 `internal-docs/`，禁止复制到 `docs/`、`doc/`、`public/`，禁止加入前端或 Worker 文档 bundle、公开导入链及 `/api/docs`，`/llms-full.txt` 正文也不得引用本文件内容或卡号。

## 评审结论与责任

- 评审日期 2026-12-12（Asia/Singapore）。当前卡 `3a310bff-f256-45c4-a216-e5df1adbd4d8`，来源为 `~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md` 的 R2（medium）。
- 判定为一个原子任务，一张卡一个 PR：只新增一个公开纯文本资源 `/llms-full.txt`，并让它与 `/llms.txt` 共用同一个生成模块。可独立验收，回退本 PR 即恢复为 404。
- 优先级 P2（R2 标 medium），风险低到中等。主要风险是正文与线上页漂移、价格数字无来源、误带内部文档或账号数据，以及与并行 SEO 卡在 `worker/llms.ts` 上冲突。不涉及鉴权、计费逻辑、数据库与部署。
- PR 负责人为本卡「开发中」阶段承接的 agent，负责实现、自审、测试证据与单一 PR。「待评审」阶段独立评审。授权截至开 PR：禁止合并、禁止部署或触发生产变更，此限制传递至后续阶段。
- 本卡不拆分，不建子卡。

## 现状核实（2026-12-12）

- 基线：`origin/main` 为 `789d34e`（已含 PR #32 /questions、#33 模板页、#34 agents.md 与 SKILL.md）。本卡分支 `feature/koinote-llms-full-tx-iff` 已快进到该提交，尚无本卡提交。
- 线上 `https://koinote.app/llms.txt` 200，当前 80 行（R2 原文的 69 行是 PR #32–#34 上线前的数字）。`/llms-full.txt` 线上 404。
- `worker/llms.ts` 用 `mcpKnowledge`、`MCP_CLIENTS`、`MCP_CONNECTIONS`、`publicQuestions` 拼出固定字符串；`worker/seo.ts:1195` 按精确路径分发；`.workers.dev` 预览主机统一加 `x-robots-tag: noindex`（`handleSeoRequest`）。
- 线上 `/docs/*` 无 JS 正文由 `worker/seo.ts` 的 `pageBody()` 生成，数据全部来自 `spa/src/i18n/*`、`spa/src/i18n/mcpKnowledge`、`spa/src/mcpKnowledge`、`spa/src/publicWorkflows`、`spa/src/publicTemplates`、`spa/src/aiOptimizationCase`。这就是“同源”的源头。
- `/docs` 下 11 页（`spa/src/seoMeta.ts` 的 `PUBLIC_PAGE_PATHS`）：`/docs`、`/docs/mcp`、`/docs/mcp/codex`、`/docs/mcp/claude-code`、`/docs/mcp/opencode`、`/docs/mcp/openclaw`、`/docs/version-history`、`/docs/ai-assistant`、`/docs/ai-assistant/case`、`/docs/wechat-markdown-formatting`、`/docs/wechat-official-account`。
- 模板：`PUBLIC_TEMPLATE_IDS` 共 5 个公开模板（meeting-notes、daily-note、weekly-review、todo-list、table），文案在 `templateGallery`。
- 定价：SSR 页的价格与容量来自后端 `/api/billing/pricing`，读不到时用 `DEFAULT_FREE_STORAGE_QUOTA_BYTES`（500 MB）与 `DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES`（10 GB）。2026-12-12 线上英文定价页显示 500 MB 与 10 GB，与兜底常量一致。
- `scripts/_check_seo.mjs` 现有断言 `/llms-full.txt` 为 404，并断言 `/llms.txt` 不访问后端、不依赖 ASSETS，须同步改写。

## 原子范围

1. 新增 `GET/HEAD /llms-full.txt`：UTF-8 纯文本，响应头与 `/llms.txt` 相同（`text/plain; charset=utf-8`、`cache-control: public, max-age=3600`，经现有安全头与预览 noindex 链路）。HEAD 无正文。
2. 同源生成：在 `worker/llms.ts` 内抽出共用片段（标题、定位、公开页列表、MCP 连接、外部影响），`llms.txt` 与 `llms-full.txt` 都由它组装。`llms.txt` 现有内容保持不变，仅在页面列表加一行指向 `/llms-full.txt` 的链接。
3. `llms-full.txt` 正文（英文为主，固定内容，不按请求语言变体）：
   - 11 个 `/docs` 页各一节，含页面 URL、标题、副标题及正文要点。要点直接取自 `pageBody()` 所用的同一批 i18n 字段（如 `docsCenter` 的快速开始与工作流、`mcpKnowledge` 的连接、工具分组与 scope、边界、各客户端说明与配置块、`versionGuide` 的规则、`aiGuide` 的检查项、微信两页的步骤）。
   - `/docs/ai-assistant/case` 只给标题与说明，不内联中文原文全文。
   - 模板要点：5 个公开模板的标题、说明与详情页 URL，并说明会员另含 10 个高级模板（取 `lifetimeFeatures` 原文）。
   - 定价要点：免费版与终身会员的 `freeFeatures`、`lifetimeFeatures`（容量用兜底常量填充）、一次性付费不续费、含 1,000 credits、credits 说明与定价 FAQ。不写价格金额，给出 `/pricing` 链接，避免出现无来源或与后端不一致的数字。
   - 末尾沿用 `llms.txt` 的四语定位、会员与边界摘要。
4. 改写 `scripts/_check_seo.mjs` 中 llms 相关断言，并补 `llms-full.txt` 的测试（见验收）。
5. 线上一致性以“同一数据源 + 测试比对”保证，不在请求时抓取 HTML 或调用后端。

## 不做范围

- 不改 `/docs/*` 页面本身的文案、路由与元信息；发现正文错误另行报告，不在本卡修。
- 不把 `llms.txt`、`llms-full.txt` 加入 sitemap，也不加首页或页脚入口（属 R7）；不建 `/faq`（R6）。
- 不做多语言版 `llms-full.txt`，不做 Markdown 全量导出，不新增构建期生成脚本、缓存层或后端接口。
- 不改计费、会员权益、MCP 工具行为与价格；不碰部署、wrangler 配置和 DNS。

## 验收标准

1. 本地 Worker 测试：`GET /llms-full.txt` 返回 200、`text/plain; charset=utf-8`；`HEAD` 返回 200 且正文为空；ASSETS 抛错和后端不可用时正文不变（不依赖后端与资源）；`.workers.dev` 预览带 `x-robots-tag: noindex`。
2. 行数显著多于 `llms.txt`：测试断言 `llms-full.txt` 行数至少为 `llms.txt` 的 3 倍（当前 `llms.txt` 80 行，以测试实测为准）。
3. 11 个 `/docs` 路径全部以 `https://koinote.app<path>` 出现在正文；5 个模板详情页 URL 与 `/pricing` 出现在正文。
4. 内容一致：测试对每个 docs 页取 SSR 英文页（`?lang=en`）的 `<h1>` 文本，断言其出现在 `llms-full.txt` 中；抽查 MCP 工具注册名、`1,000 credits`、`500 MB`、`10 GB` 存在。
5. 同源：`llms.txt` 与 `llms-full.txt` 开头共用段落逐字相同；`llms.txt` 除新增的 `/llms-full.txt` 链接行外与改动前一致（测试或 PR 中给出 diff 证据）。
6. 安全：正文不含 `<html`、`internal-docs`、卡号、邮箱、令牌示例以外的凭证值；不出现价格金额数字（`$`、`¥`、`€` 后跟数字）。
7. `npm run test:seo` 与 `npm run typecheck` 通过；PR 中附本地 `curl` 或测试输出截取的行数对比。
8. 生产验收（不由本卡执行）：用户部署后 `curl -s https://koinote.app/llms-full.txt` 返回 200 且行数达标。PR 描述须写明此项未验证。

## 依赖、冲突面与分支策略

- 无前置阻塞。基线分支 `main`（`789d34e`），工作分支 `feature/koinote-llms-full-tx-iff`，开 PR 前 rebase 到最新 `origin/main`。
- 文件冲突面：`worker/llms.ts`、`worker/seo.ts`（路由一行）、`scripts/_check_seo.mjs`。R6（/faq 进 llms.txt）与 R7（llms.txt 进 sitemap、首页入口）也会改这几处。约定先合并者为基线，后合并方 rebase 解决冲突；若 R6 先合并，`/faq` 链接应同时出现在两份文件（共用列表天然满足）。
- 资源：仅 `npm run test:seo`、`npm run typecheck` 两项重活，串行执行，开工前查 load 与 MemAvailable。

## 已作出的判断与剩余问题

- 价格金额不写入文本：后端价格可能随币种与配置变化，写死数字违反“价格须有来源与核查日期”的全局约束。若用户希望写入 `$3.99`，需确认是否接受注明“以 /pricing 为准，核查日期 2026-12-12”的固定数字。
- 容量使用兜底常量：与 2026-12-12 线上页一致；若后端配置改动，文本与页面会短暂不一致，属已知限制，写入 PR 剩余限制。
- 仅英文正文：与 `llms.txt` 的“英文为主 + 四语摘要”口径一致。
