# Koinote 首页与指南的检索型问答

## 交付与责任

2026-12-08 需求评估。当前顶层卡 `65122091-d0b6-4fe7-afe1-8c19937de47d` 交付一个 PR。目标是让访客和读取初始 HTML 的客户端，在首页、MCP 总览和站内 AI 助手指南看到与页面主题相关的问答，并从结构化数据读到相同答案。三处复用同一套四语内容与渲染规则，可一次评审并整体回退。

- **规模与风险**：中等。主要工作是四语文案核对和两套页面渲染的回归。最可能影响用户的是误写收费或授权门槛，以及浏览器切换页面后留下上一页的问答。
- **PR 负责人**：本卡「开发中」阶段的 Codex（看板配置档案 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`），负责四语内容、实现、验证证据和一个面向 `main` 的 PR。交付上限为开 PR，合并与部署不在授权内。
- **分支与依赖**：沿用 `feature/koinote-mcp-faqpage-zjl`，目标分支 `main`。评估时本地 HEAD、`main` 和 `origin/main` 均为 `f9fc2af`。首页定位、定价、MCP 中心、助手指南及 Hub 收录规则均已在该基线，无待完成的前驱卡。后续若需回滚，回退本 PR 即可，无数据迁移或配置恢复。
- **文件冲突面**：三页组件、四语词条、`worker/seo.ts`、`spa/src/seoMeta.ts`、`AppShell.tsx` 的 head 同步和现有 SEO 测试。共用文件按已合入的首页（#17）、MCP（#14）、助手（#20）和 Hub（#22）版本增量修改。若仍在评审的管理端统计卡（`1e774638-d8a0-4596-af96-65a1a4d8e585`）也改同一语言文件，以其先合入后的 main 为冲突处理基线，保留管理端词条。各卡可独立开发。

## 现状与范围

卡面记录的 12 月 8 日线上抽查显示，首页及 MCP 总览初始 HTML 的 FAQPage 数量均为 0。仓库中 `worker/seo.ts` 的 `pageBody` 为这两页生成介绍和操作说明，`structuredData` 分别生成首页实体和文档面包屑。助手指南已有四条本地化问答，Worker 将问题渲染为 H3，SPA 在 `AIOptimizationGuidePage.tsx` 中使用折叠摘要，两端均缺少 FAQPage。

开发时每页每种语言最终保留 **5–10 条**。问题用 H2，紧随的答案首句直接回答问题。复用 `aiGuide.faqs` 和现有中、英、法、日文案结构，每份问答同时供 Worker 正文、SPA 正文及 FAQPage 使用。沿用脚本序列化与 head 更新机制，保留原有实体。无需新服务、文档生成器或运行时 MCP 调用。

| 页面 | 本页主要回答的问题 |
| --- | --- |
| 首页 `/` | Koinote 是什么？与单纯的 Markdown 编辑器有何区别？哪些功能免费？使用网页编辑器是否要注册或登录？哪些能力需要终身会员？ |
| MCP 总览 `/docs/mcp` | 如何连接兼容的 Agent？需要哪种会员和令牌？只读与读写权限怎样选择？能否用 OAuth？标题和正文如何检索，是否使用向量或 RAG？ |
| 助手指南 `/docs/ai-assistant` | 保留已有的使用资格、切换文章、拒绝或撤销后的费用、参考文档权限四题，补足“站内 AI 助手可以帮我做什么”等本页问题。按需微调问句和答案首句，保留原有使用限制。 |

范围外包括已有 Title、Meta Description、H1、首页定位重写、定价规则、MCP 协议、客户端子页、助手案例页、Hub 索引策略、GA4 和外链提交。沿用已排名的产品词，四语分别维护并逐语阅读校对，内部名“Koi AI”不得作为首句主语或进入标题。上述题目为选题，可按各语言习惯措辞。

## 文案的事实依据

- **账号与费用**。公开指南可匿名阅读。网页编辑器的未登录分支显示登录入口，登录后可免费创建、编辑和同步文档。文档 MCP、仓库 MCP 和云端站内 AI 助手需要终身会员。配置同步采用独立的临时授权，免费账号也能授权自己的配置快照。使用范围应写明对应产品。核对 `EditorPage.tsx`、`PricingPage.tsx` 与 `spa/src/i18n/mcpKnowledge.ts`。
- **价格与 credits**。终身会员一次性付费，站内助手的平台模型按实际用量消耗 credits。具体币种、售价以读取 `/api/billing/pricing` 的定价页为准。FAQ 可直接说明免费与付费边界并沿用本语言定价入口，避免在静态问答中另存售价。凡出现额度或赠送数字，逐项对照当期定价页和 `/llms.txt` 的对应说明，不使用历史案例中的数字。
- **连接与检索**。文档 MCP 使用 Streamable HTTP，端点为 `https://koinote.app/mcp`，以文档 PAT 作 Bearer 凭证，可从只读令牌开始。仅支持 OAuth 且无法设置 Bearer 的客户端不能直连。按 `backend/internal/server/mcp.go` 及 `document_search.go`，在账号有权访问的文档标题和正文中做不区分大小写的子串匹配。FAQ 不得承诺语义/向量检索、RAG、双链、自带外部图床或 BYOK 免扣 credits。

## 开发验收

1. 逐页测试 `/`、`/docs/mcp`、`/docs/ai-assistant`，覆盖 `?lang=zh|en|fr|ja` 四个有效值以及无参数入口。对本地 Worker 使用 curl 获取原始 200 HTML，在禁用 JavaScript 的正文里能读到本页问题的 H2 及答案首句。每个语言版本有 5–10 对不同问答。
2. 解析初始 HTML 的 JSON-LD。每个目标页只有一个 `FAQPage` 实体，`mainEntity` 中每项为 `Question`，其 `name` 和 `acceptedAnswer`（`Answer.text`）与该页可见问答逐条一致，无空项、重复或跨语言内容。用实际 SPA 页面检查接管、切换语言、站内跳转和离开目标页后，正文与 head 同步且无残留 FAQ。
3. 按相同 URL 和语言对照改前与改后的 Title、Meta Description、H1、canonical、完整 hreflang（含 x-default）。保留首页 WebSite / SoftwareApplication、文档 BreadcrumbList，回归定价 Offer、客户端子页与助手案例页的既有输出。既有测试中枚举首页实体的断言需显式纳入 FAQPage，继续校验原有实体字段。
4. 逐语审核上表选题、首句、价格、会员边界及产品用词。复用现有页面内链，检查显式语言目标。核对公开页、文档 bundle、`/llms.txt` 和 `/api/docs` 不含本需求文件名、任务 ID 或内部正文。此文件只存于仓库根的 `internal-docs/`。
5. 实现与回归测试同 PR 交付。优先运行现有 `npm run test:seo`、`npm run test:docs-center`、`npm run test:i18n`、`npm run typecheck`，记录实际命令与结果。开工前查看负载与 MemAvailable；全量测试和构建串行，有其他重活或可用内存低于 2 GiB 时等待。

## 证据与上线后观察

本次评估完成源码、分支、卡依赖和公开资源入口核对。Vite 从 `public/` 复制静态资源，`worker/llms.ts` 使用显式的公开文案，`/api/*` 经 Worker 转发到后端。功能实现、运行时 HTML 与浏览器回归由开发阶段验证。Worker 测试模拟的后端响应应标明；本次没有实际数据库或外部客户端验证，也未复测生产或 GSC。

由获授权的发布方上线后 2–4 周在 GSC 按“查询 × 页面”观察首页与 MCP 总览是否出现“个人 AI 知识文档库”“MCP 读写笔记”等定位查询，并按同一口径对比非 Hub 曝光占比。卡面基线为 12 月 5 日当周 Hub 约占 64%。记录趋势与查询样本，排名、富结果及曝光变化不作为合入前的通过条件。

### 开发验收记录（2026-12-08）

- **根因与改动**。改前首页和 MCP 总览没有问答数据，助手指南的四条现有问答仅用于正文。现在三页分别在中、英、法、日词条中维护五条问答。Worker 与 React 从同一数组生成可见的 H2 和答案，并使用同一函数生成独立的 FAQPage。浏览器接管首屏脚本，语言切换时更新，离页时移除。默认展开的原生折叠控件支持键盘操作。
- **分支与依赖**。开工时本卡的 `blocked_by` 为空，功能分支、`main` 和本地 `origin/main` 均指向 `f9fc2af001a56e30af92fee54b57978379540a06`。变更只涉及公开问答及相关页面链接、渲染、测试和本内部记录。
- **真实本地 HTTP**。用 curl 请求运行构建产物的 Wrangler 本地 Worker，三页 ×（四种显式语言 + 默认入口）共 15 个响应，每页都有一个 FAQPage、五个 Question 和五个与可见段落相同的 Answer。以同源 URL 对照改前基线 Worker 的输出，15 组标题、描述、H1、canonical 和五条 hreflang（含 x-default）的快照逐字节相同。
- **真实浏览器**。无头 Chromium 加载同一组 15 个页面，逐项比对 SPA 接管后的语言、可见问答和 JSON-LD。鼠标收起、Enter 展开，以及法语首页 → MCP → 定价 → 历史返回均通过。导航保留显式语言，定价页清除 FAQ。浏览器测试拦截了外部请求，本地 `/api/*` 使用模拟响应。
- **自动回归**。`npm run test:seo` 通过，包含 60 次首页语言渲染、107 次公开页 head 检查、助手与定价回归。`npm run test:docs-center` 为 16 通过、0 失败，`npm run test:i18n` 为 1147 通过、0 失败，`npm run test:mcp` 为 28 通过、0 失败，并核对了 49 个工具、5 种 PAT scope 和 4 种语言。上述 MCP 检查针对接线和文案，未使用线上凭证。
- **公开边界**。定向 Go 测试 `go test ./internal/server -run '^TestInternalAssistantGuideNotPublished$' -count=1 -v` 通过。真实路由对 9 个路径的 GET 和 HEAD 均返回 404，包含 `/api/docs` 和本文件的路径探针，测试未连接数据库。扫描 136 个 SPA 产物和 Worker bundle，未发现本卡内部标识；Worker 的 34 个打包输入也未引用 `internal-docs/`。公开 HTML 与 `/llms.txt` 的隔离断言通过。
- **静态检查与构建**。`npm run typecheck` 通过，Wrangler 类型已是最新。`npm run build` 转换 2770 个模块，Vite 成功完成构建，提示部分分块超过 500 kB、KaTeX 字体在运行时解析。仓库未配置独立 lint 命令；本次修改的五个 JS 测试脚本通过 `node --check`，Go 测试文件通过 `gofmt -l` 检查，补丁通过 `git diff --check`。

本地验收覆盖匿名公开页面。生产响应、搜索引擎收录和流量变化留给部署与验收阶段观察。

### 首次评审返工：参考文档的检索范围

- **根因与修复**。四语答案将检索范围写成用户指定的文档。实际按名称查找时，`search_documents` 匹配同账号笔记的标题或正文，并返回匹配笔记的标题和正文开头。已在共用的 `aiGuide.faqs` 词条说明其他匹配笔记的标题和正文片段也可能交给云端模型，保留文章侧栏的修改范围。Worker、SPA 和 FAQPage 均使用这四条修订后的答案。
- **回归**。新增的参考文档披露断言在 `0bb555c` 的英文答案上失败，改后四语均通过。用本地 Wrangler 和移动视口 Chromium 复测三页的 15 个入口，首屏及 SPA 可见问答与 FAQPage 逐条一致。SEO、文档中心、i18n、MCP、类型检查和构建均通过。仓库无独立 lint 脚本，已运行 `node --check scripts/_check_seo.mjs` 及 `git diff --check`。
- **数据与外部边界**。在临时 PostgreSQL 16 上通过文章会话的 MCP 工具检索“产品规划”，返回《产品规划》及《周会记录》的标题和正文片段；文章写入范围集成测试通过。浏览器拦截外部请求并模拟站内 API，本次未调用远端模型或验证生产环境。
