# 站内 AI 助手公开命名与指南路径

## 评审结论与责任

需求评审日期为 2026-11-30，开发验证日期为 2026-12-01。本需求对应任务 `bb994c21-91aa-4ce6-b8fb-932e69d86e5e`，标题为「koinote 统一站内 AI 助手的公开命名与指南路径」，仓库为 `moutsea/koinote`。

维持当前一张顶层原子卡，交付一个 PR。改动围绕同一件事展开，让访客从公开入口找到名称一致、内容属实、旧链接仍可访问的助手指南。SPA 路由、Worker SEO、四语文案和来源路径白名单共同构成这条链路，可在一个 PR 中完整评审与独立回退。规模为中等，不按文件数量拆卡。

风险级别为中等，优先级沿用 P1。主要风险是旧指南变成 404、浏览器与 Worker 的规范地址不一致、公开说明误述权限或费用，以及新路径丢失既有注册首触来源。

开发与 PR 负责人为本卡开发会话，沿用工作流配置的 agent profile `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。该负责人完成实现、回归、自审与证据记录，开 PR 步骤维护本卡唯一 PR。最终完整 diff 由「待评审」独立会话评审。每个实现提交包含完整卡号，并逐个自审，再对最终 HEAD 做整卡评审。

本次用户明确要求评审完成后进入「开发中」，据此解除原卡在上一会话沿用的暂缓状态。后续交付上限为开放 PR，合并与部署继续禁止。

## 基线与前次工作

- 原始对照基线为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`。实际开发基线 BASE_SHA 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`。任务分支已通过 fast-forward 更新至此基线。
- 当前分支为 `feature/koinote-ai-1s6`。本轮开始时工作区干净，上一会话仅留下阅读结论，未生成需求文档、计划或实现提交。
- 开发前用 `git ls-remote origin refs/heads/main` 核对的远端 main 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，与本地 `origin/main` 相同。原始分支落后 21 个提交，已继承这些主分支改动。
- 现状盘点以该远端 SHA 为准，开发中再次按实际源码核对。PR base 为 `main`，本卡改动仅从实际开发基线累加，最终提交见交付记录。
- 本轮 GitHub 查询返回开放 PR 数量为 0。该结果是本次评审快照，开 PR 前需按工作流重新检查重叠文件。
- 原任务引用的 `/workspace/seo-reports/2026-11-26/koinote-audit/` 报告在本机不存在。原卡 GSC 数字仅作为历史背景，本次没有重新测量流量或生产行为。

已合入的相关工作直接继承，以下顺序均已满足。

| 先合并的工作 | 任务 ID | 已合入提交 | 本卡重叠文件与处理 |
| --- | --- | --- | --- |
| Hub 仓库页 noindex，PR #6 | `4b542254-bf8a-4106-b763-216b82bbddbf` | `201df9a26308a143e8021ec341aba34a42256514` | `worker/seo.ts`、SEO 测试，以该卡结果为基线 |
| 注册首触归因，PR #5 | 交付卡 `d43ace76-4048-4092-92f2-7eb3beb5257d`，原始卡 `4ff7da07-07a5-4184-838d-667c10661baf` | `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc` | 前后端来源路径白名单，仅补入本次新路径并保留旧值 |
| 定价 SSR 与权益说明，PR #7 | `30bf01a3-9121-4bea-97d0-6014cb0ab6a5` | `863c86c99f79e556b36e53049658edabbbe67280` | 四语文件、`worker/seo.ts`、SEO 测试，以其价格、权益和 FAQ 为基线 |
| Hub 目录说明，PR #8 | `f3c51766-bee5-4e33-8e70-489641c16d41` | `1c358755effd0c3545cbfe4cbb41ce278543b154` | Hub 指南链接、SEO 测试，继承现有安装资格和名称解释 |
| MCP 知识中心，PR #14 | `c29e20c7-ef73-400a-aad7-98351f081d79` | `79c37c0c35236fd576214e576abf5f8cc7d5bed2` | `main.tsx`、`seoMeta.ts`、导航、文档中心、SEO 测试，以已合入 main 为基线 |
| 首页定位，PR #17 | `7f4a905b-3418-4e7e-b688-4d2273f3119a` | `6df06ac9ccd4e13daac45e6a3be501ae65728229` | 四语文件、`seoMeta.ts`、`worker/seo.ts`，保留已落地定位 |

上述提交均已在实际基线中，GitHub 合并状态已核对。#5、#6、#7、#14、#17 的最终独立 PASS 已查证。#8 在变基前有 PASS，变基后 `e200d83307b239206f4e13fafd47e65fa66ef283` 缺少独立复审记录，随后已由用户合入 main。本卡无显式 blocked_by，该缺口作为已继承基线的历史证据限制记录，本卡对涉及的 Hub 指南入口继续回归。当前没有待完成的线性前驱，因此无需新增依赖边或顶层卡。P0 Cloudflare Analytics 卡 `5f2448cd-ea52-42f8-aa1b-ad5d8b064b5e` 与本需求无功能依赖。已有 P0 卡的描述、范围和评论不在本次操作范围。

## 原因与名称盘点

根因是旧版「AI 优化」升级为指令式助手后，公开文案与路径常量未同步收敛。页面组件、SEO、导航和来源白名单分别持有旧路径，旧功能说明也残留在文档中心。

| 页面或链路 | 当前 main 的表现 | 本次交付 |
| --- | --- | --- |
| 顶部导航、移动导航与页脚 | `nav.aiGuide` 为 Koi AI，`footer.aiGuide` 为 Koi AI 指南，链接旧地址 | 使用统一对外名称和新地址 |
| 指南正文 | `aiGuide` 只展示当前文章改稿步骤与两条 FAQ，标题未包含助手名称 | H1、简介和正文统一名称，补全底部对话、整理、权限与费用 |
| 文档中心概览与工作流 | `docsCenter.subtitle`、AI workflow 使用 AI 优化，并承诺标题评分、候选标题和旧式逐条建议 | 替换为当前指令式助手说明，与现有交互对应 |
| 文档中心专项入口 | `docsCenter.aiTitle` 为 Koi AI，`aiDescription` 只讲文章侧栏 | 用统一名称概括写作与整理，链到规范地址 |
| 案例归档包装 | `caseOriginalEyebrow`、返回链接仍写 AI 优化，路径为旧 `/case` | 包装与返回链接统一命名，明确历史归档性质 |
| title、description、OG 与结构化数据 | `seoMeta.ts`、Worker 共用 i18n，但路径和面包屑仍落在旧指南 | 共用新路径和新文案，首屏与客户端一致 |
| sitemap | 从 `PUBLIC_PAGE_PATHS` 枚举旧地址及四语地址 | 只枚举新规范地址及四语地址 |
| Hub 目录 | 已解释 Koi AI 是站内助手，但 JSX 的指南链接仍是旧地址 | 更新这一处内链，纳入本卡验收 |
| 首页与定价页 | PR #17、#7 已写入站内助手和会员边界，英语存在 built-in 与 in-app 同义写法 | 仅需对外名称对齐时做最小词组替换，继承现有正文和权益 |
| 编辑器、设置与整理按钮 | Koi AI 是产品内名称，AI 整理是动作名称 | 在公开指南中解释二者关系，界面名称沿用 |
| 注册首触 | `registrationAttribution.ts` 与 Go `registration_attribution.go` 仅列旧路径 | 前后端均补入两个新路径，继续接受旧路径 |

主要证据位置为 `spa/src/i18n/{zh,en,fr,ja}.ts`、`spa/src/pages/AIOptimizationGuidePage.tsx`、`spa/src/pages/AIOptimizationCasePage.tsx`、`spa/src/pages/DocsPage.tsx`、`spa/src/components/AppShell.tsx`、`spa/src/components/AppFooter.tsx`、`spa/src/pages/AgentPublicRepositoriesPage.tsx`、`spa/src/seoMeta.ts` 和 `worker/seo.ts`。

## 对外用语定稿

| 语言 | 对外名称 | 指南标题 | 产品内名称解释 |
| --- | --- | --- | --- |
| 简体中文 zh | 站内 AI 助手 | 站内 AI 助手指南 | 产品内称为 Koi AI |
| 英文 en | built-in AI assistant | Built-in AI assistant guide | Called Koi AI in the app |
| 法文 fr | assistant IA intégré | Guide de l’assistant IA intégré | Appelé Koi AI dans l’application |
| 日文 ja | 内蔵 AI アシスタント | 内蔵 AI アシスタントガイド | アプリ内では Koi AI と呼びます |

指南 H1 与导航名称采用上表。简介先说明用户可做的事，再解释 Koi AI。title、description、OG 与 Twitter 元数据使用同一对外名称，避免以用户尚不认识的内部名称开头。文章改稿与文档整理作为该助手的具体用途描述。

定价页只对齐可见名称，既有价格、赠送额度、权益项与 BYOK FAQ 沿用 PR #7。历史案例的文章标题、原文、图片键和过去的审阅数值作为归档内容保留，新增明确的历史说明，不能把旧评分流程写成今天仍有的产品入口。

## 路径与兼容策略

规范地址定为 `/docs/ai-assistant` 与 `/docs/ai-assistant/case`。

1. Worker 对 `/docs/ai-optimization` 与 `/docs/ai-optimization/case` 返回 301，分别落到对应新地址。复用现有 `publicPageForPath` 分类和 `routeSeoRequest` 的规范跳转，优先通过少量显式别名完成，避免新建路由框架。
2. SPA 注册新路由，同时保留两个旧路由的客户端跳转。直接刷新、站内点击、浏览器前进后退和旧书签都能到达同一页面。客户端跳转采用替换历史记录，并保留查询参数和片段。
3. Worker 的 GET、HEAD 都支持旧地址。迁移保留原查询串，包括 `lang` 与已有来源参数。服务器仅能处理其收到的 URL，浏览器片段保留需通过浏览器验证。
4. 对四语参数 `lang=zh|en|fr|ja`，canonical、og:url 与 hreflang 使用相同语言的新规范地址。无语言参数继续沿用现有 x-default 与 Accept-Language 规则。无效 lang 继续沿用现有过滤行为。
5. 大小写与尾斜杠沿用现有规范化，避免旧地址绕进 404 或出现重定向循环。只匹配两个已知旧路径，未知子路径沿用 404。
6. 导航、页脚、文档中心、Hub 指南链接、案例返回链接、Worker 站点导航、面包屑和 sitemap 全部指向新地址。案例的实际图片仍使用现有 `/images/cases/ai-optimization/` 键。
7. 新指南继续链接 `/pricing`。历史案例可通过一个明确标为历史归档的链接访问，并在 SPA 与 Worker 中保持一致。
8. 复用 `PUBLIC_PAGE_PATHS` 表达规范地址。若复用页面作为兼容入口，必须检查 AppShell 的 canonical 不会被当前旧 pathname 覆盖。
9. 来源归因白名单仅新增两个新路径，保留旧路径对本地缓存和历史提交的兼容。继续剥离查询和片段，按既有规则清洗来源参数。

## 指南内容与实现证据

下表记录的是现有源码约束，运行验收仍需开发阶段完成。

| 主题 | 必须说明的用户行为 | 源码依据 |
| --- | --- | --- |
| 使用资格 | 登录的终身会员联网使用云端助手。免费功能包括编辑、同步、图床、导出和分享，MCP 也需要终身会员 | `agent_article.go` 的 `requireLifetimeMember`，`agent_sessions.go` 的 `agentUser`，现有首页与定价文案 |
| 文章侧栏 | 在编辑器打开 Koi AI，给出要求，可参考有权限的其他文档。会话绑定当前文章，只能为该文章及其封面、GEO 摘要提出变更 | `agent_article.go`、`ArticleAgentPanel.tsx` |
| 审阅与撤销 | 展示差异后批准或拒绝，已应用修改支持撤销。文档后续又有变更时可能拒绝直接撤销，需要查看版本或重新生成提案 | `ArticleAgentPanel.tsx` 的 `decide` 与 `staleUndo`，`agent_operations.go` 的版本校验 |
| 底部对话 | 可在会话中检索、读取、提出文档与文件夹操作，说明其作用范围区别于文章专属侧栏 | `AgentBottomPanel.tsx`、`agent_sessions.go`、`agent_operations.go` |
| 文档与文件夹整理 | 整理菜单打开底部对话并预填整理指令，用户发送后形成计划。集合整理允许建立文件夹和移动归档，审阅及应用按当前会话权限处理 | `DocumentList.tsx`、`AgentBottomPanel.tsx`、`agent_task_scope.go`、`agent_operations.go` |
| 每次审批 review | 各项修改先展示差异或清单，由用户批准。文章专属会话固定使用此档 | `agentPanel.ts`、`agent_sessions.go`、`agent_article.go` |
| 帮我批准 assist | 仅受现有执行校验允许的单项轻微修正或新建草稿可自动应用，重要或不确定改动继续审批 | `agent_operations.go` 的 `agentOperationMinor` 与 `auto` 条件 |
| 完全授权 full | 在本会话任务范围内直接落实允许的改动，保留恢复记录，仍受文档权限、意图及版本校验约束 | `agent_operations.go`、`agentPanel.ts` |
| 文本 credits | 平台模型按实际用量结算，任务预留金额与最终扣费分别展示，费用状态以任务记录为准 | `writing_agent_worker.go` 的结算，`agentTaskBilling.ts` |
| 封面 | 当前网页客户端支持，成功生成每张额外 20 Credits，文本费用另计。生成和应用封面是两个动作，应用已有图像不重复收生图费 | `agent_cover.go`、`agent_cover_apply.go`、`agentPanel.ts`、`agentSessions.ts` 的能力头 |
| GEO 摘要 | 当前客户端支持微信公众号隐藏摘要，生成草稿按实际 tokens 另计费用，批准、拒绝或撤销不新增生成费用，也不退还已产生的生成费。仅 full 可以直接应用，其他档位审批 | `agent_geo.go`、`agent_geo_operations.go`、`agentPanel.ts`、客户端能力头 |
| 访问与隐私 | 引用用户有权访问的文档，按任务请求使用模型。描述真实权限与会员边界，文案不应承诺所有处理均在本机完成 | `agentUser`、文章作用域校验、平台模型调用 |

旧评分 API 已由 `agent_article.go` 的 `retiredAgentReview` 返回 Gone。文档中心的标题评分、自动候选标题和旧逐条建议操作说明需要一并纠正。历史案例仍可保留真实原文及历史日期，正文说明应让读者知道它记录了旧版审阅。

指南不承诺语义检索、RAG、全库自动记忆、双向链接、知识图谱、标签系统或个人模型 Key 免费用量。GEO 不承诺收录或排名，介绍以现有生成与应用行为为准。

## 范围与文件冲突面

交付范围包含四语名称、指南正文、两个规范路由与旧路由兼容、公开入口和 SEO、两处来源路径白名单，以及这些改动所需的回归测试。正文优先扩充现有 `aiGuide.checks` 与 FAQ 数据结构，SPA 和 Worker 读取同一内容。浏览器复现文档中心跳入助手后 hreflang 残留上一页，补充 `aiAssistantMeta.ts`，只在指南及案例路由同步并清理该页 alternate 与 JSON-LD，复用 `seoMeta.ts` 的助手面包屑内容。

不做范围包括模型更换、权限算法、计费金额或扣费规则、会员权益、支付渠道、MCP 授权、Skills 灰度、首页实体重写、定价 FAQ 重写、数据库迁移、通用路由或文档框架、队列、重试系统，以及生产发布。

| 文件组 | 预期改动 | 冲突处理 |
| --- | --- | --- |
| `spa/src/i18n/{zh,en,fr,ja}.ts` | 公开名称、指南、文档中心 AI 工作流、案例包装 | #7、#17 已先合入，以最新 main 为基线逐字段修改 |
| `spa/src/main.tsx`、`spa/src/seoMeta.ts`、`spa/src/aiAssistantMeta.ts`、`worker/seo.ts` | 新路径、旧别名、SSR、元数据与结构化数据 | #6、#8、#14、#17 已先合入，完整保留这些既有路由与 SEO 约束 |
| `AppShell.tsx`、`AppFooter.tsx`、`DocsPage.tsx`、两个 AI 指南页面、`AgentPublicRepositoriesPage.tsx` | 全部现有入口与返回链，必要的正文结构 | #8、#14 已先合入，禁止从旧 HEAD 整文件覆盖 |
| `spa/src/registrationAttribution.ts`、`backend/internal/server/registration_attribution.go` | 新路径加入允许清单，保留旧值 | #5 已先合入，只做本次 URL 迁移的兼容适配 |
| `scripts/_check_seo.mjs`、`_check_docs_center.mjs`、`_check_layout.mjs`、`_check_registration_attribution.mjs`、Go 归因清洗测试和 `public_docs_test.go` | 新旧路径、四语与来源兼容回归 | 随功能提交，保留已合入首页、Hub、MCP 与隐私断言 |
| `internal-docs/ai-assistant-public-naming-and-guide.md` | 需求与最终验收记录 | 本卡独有文件 |

如果开发期间出现新的同文件非 draft PR，先以那张 PR 合入后的 main 为基线，再开本卡 PR，并在文档中补充对方卡号和提交。当前无此阻塞。

## 验收标准

- [x] A1 四语指南 H1、title、description、OG 与导航用词符合名称表，正文解释 Koi AI。文档中心停止把旧评分流程当作当前能力。
- [x] A2 两个新规范路径在无语言参数及四语参数下均返回 200，首屏正文包含对应指南或案例内容，HEAD 状态正确且无响应正文。
- [x] A3 两个旧路径的 GET、HEAD 返回 301 并准确定位对应新地址，跟随后为 200。语言与来源参数保留，常见尾斜杠和大小写变体正常，浏览器片段与历史导航不丢失。
- [x] A4 每种语言的 canonical、og:url、hreflang 和 JSON-LD 面包屑相互一致。sitemap 中出现新路径及四语变体，旧路径不作为规范条目。
- [x] A5 桌面及收起后的导航菜单、手机文档中心和页脚、Hub 指南链接、案例返回链接均可到达新地址。浏览器直接打开、刷新与 SPA 内跳转都没有闪回首页、软 404 或循环。
- [x] A6 指南覆盖文章侧栏、底部对话、文档与文件夹整理、差异审阅、批准、拒绝、撤销和冲突限制。文章侧栏固定审批与底部三档权限的关系准确。
- [x] A7 指南说明终身会员、联网要求、免费功能、文本用量、封面额外费用与 GEO 生成费用。不会把拒绝或撤销描述成退回所有已消耗 credits。
- [x] A8 保留案例原文、历史日期和五条图片引用，页面说明其历史归档性质，历史数值作为当次记录。四张历史图片加载成功，第五张既有 404 按 2026-12-01 收尾指示记录为基线限制，详见下文。
- [x] A9 前后端首触清洗接受两个新路径，也接受旧路径和既有存储记录。来源参数沿用现有清洗，完整查询串与私有路径不会新增进入归因记录。
- [x] A10 已有首页定位、定价金额与权益、MCP 中心及四客户端入口、Hub 仓库 noindex 和来源归因行为通过相关回归。
- [x] A11 内部需求文件位于仓库根 `internal-docs/`，公共源码没有导入它，SPA/Worker 产物和公开文档响应不包含其文件名、卡号或特有内部文字。
- [ ] A12 同一 PR 包含实现、四语内容和必要测试，记录最终 base/head SHA、各项验证方式、实际结果和剩余限制。开发证据已备，当前分支 PR 查询为空，按最新指示等待后续协调。

GSC 新地址出现及旧地址展示合并属于未来上线观察，需后续生产发布后检查，不作为本次 PR 合并前的完成证据。

## 验证安排与证据边界

开发已同步基线，并通过锁文件安装依赖。以下验证按现有脚本执行，逐项结果在后文记录。

1. 运行 `npm run test:docs-center`、`npm run test:seo`、`npm run test:i18n`、`npm run test:header-nav`、`npm run test:layout`。其中 `test:seo` 同时执行已有首页回归。
2. 运行 `node scripts/_check_registration_attribution.mjs`，并在 `backend/` 运行 `go test ./internal/server -run '^TestRegistrationAttributionCleaning$' -count=1`，用新旧四条路径补充清洗用例。此 Go 测试是纯清洗校验，不能当作数据库持久化验收。
3. 运行 `npm run typecheck` 和 `npm run build`。仓库当前无独立 lint 脚本，按现有检查交付，格式另用 `git diff --check`。
4. 扩充现有 Worker 测试，通过真实 `worker.fetch` 调用验证页面、redirect、sitemap、元数据与未知路径。该脚本模拟 ASSETS 和后端响应，报告须注明模拟边界。
5. 在本地实际浏览器中验证 SPA 新旧路径、四语、手机导航、片段和返回历史，并比对未执行 JS 时的 Worker 响应。未跑浏览器时相应验收项保持待验证。
6. 构建后扫描 `spa/dist` 与 Worker 打包内容，确认没有本文文件名、卡号及内部内容。通过本地请求检查 `internal-docs` 路径和 `/api/docs` 不会读出本文。若原路由不存在，保留既有错误行为即可。
7. 用户未授权本卡生产验收。真实模型调用、真实扣费及生产数据写入不属于文案与路由回归。若使用外部服务替身，明确写为模拟。实际数据库连接和持久化验证只有真实执行并有结果时才能记为通过。

全量测试与构建串行。每次重活前读取 load、MemAvailable 和正在运行的重任务，已有重活或 MemAvailable 小于 2 GiB 时等待并说明。本卡使用当前会话工作，全局会话上限为 4，不启动并行子 agent 或后台 AI。

## 回滚

本卡为独立功能分支，不含 schema 或数据迁移。若后续需回退，回退本 PR 的文案与 SEO 变更，并保留新旧路径的最小兼容页面。已缓存的永久跳转或已传播的新链接仍可能访问新路径，因此不能在回滚时直接删掉新地址，也不能同时设置相反方向的永久跳转。

回滚验证至少覆盖新旧路径可访问、跳转无循环、正文可用和注册来源仍接受已产生的路径值。生产回滚由用户另行授权，当前阶段仅记录方案。

## 开发修复与验证记录

| 问题 | 根因 | 实际改动 | 受影响链路 | 验证结果 | 剩余限制 |
| --- | --- | --- | --- | --- | --- |
| 公开名称不一致 | 内部名称、旧能力名与新助手说明分散维护 | 四语公共名称统一，并解释 Koi AI | 导航、页脚、文档中心、指南、SEO | i18n 1116 通过，文档中心 16 通过，Worker 四语正文与元数据通过 | 内容事实依据现有源码 |
| 旧指南路径迁移风险 | SPA、SEO、导航各自引用旧路径 | 新规范路径、两个明确旧别名及客户端 replace 跳转 | 站内跳转、外链、sitemap | 80 次 Worker GET/HEAD 请求通过 | Chromium 对应场景通过 |
| 客户端元数据滞留 | AppShell 只同步 title、description、canonical 和 OG，未处理 hreflang 与 JSON-LD | 助手两页同步 alternate，复用 Worker 面包屑并在离页清理 | 文档中心进入、指南与案例往返、四语切换 | 首次 Chromium 实测复现，修复后 12 次 DOM 切换回归通过 | Chromium 对应场景通过 |
| 能力说明过时或缺失 | 旧评分说明残留，新助手仅介绍文章侧栏 | 修正文档中心并补底部对话、整理、权限、撤销和计费说明 | 文档阅读到产品使用 | 四语 SSR 检查覆盖 10 个步骤、4 个 FAQ、20 credits 和 GEO 费用 | 真实模型调用与扣费未执行 |
| 新路径丢失首触 | 前后端静态白名单只含旧地址 | 两侧新增路径并保留历史兼容 | 落地页、首触缓存、注册提交 | JS 首触与缓存兼容及 Go 清洗用例通过 | 数据库持久化未执行 |
| 内部需求隔离 | 内部需求需与公开资源和 API 分离 | 文件位于根 internal-docs，补 Go 路由隔离回归 | Vite、Worker、llms、API | Worker 模拟资源检查、Go Routes 8 个请求及 136 个产物文件扫描通过 | 真实 Routes 使用无数据库配置，验证路由返回 404 |

### 现有验证输出

- `npm run test:docs-center` 输出 `文档中心：16 通过，0 失败`。
- `npm run test:seo` 输出 `AI assistant Worker checks passed (80 GET/HEAD requests, four locales, redirects, metadata and isolation)`、`AI assistant DOM metadata checks passed (12 transitions, cleanup and four locales)` 和 `SEO checks passed`。同一脚本的 Pricing SSR、Pricing React、HomePage DOM 60 次四语渲染及 12 个挂载/卸载场景通过。脚本中的 ASSETS、价格和仓库后端为模拟服务，错误恢复用例会主动输出 `seo render failed`。
- `npm run test:i18n` 输出 `i18n: 1116 passed, 0 failed`。
- `npm run test:header-nav` 输出 `header nav checks passed`。
- `npm run test:layout` 输出 `layout: 149 passed, 0 failed`。
- `node scripts/_check_registration_attribution.mjs` 输出 `registration attribution runtime checks passed`，入口接线另由静态检查覆盖。
- `npm run typecheck:spa` 退出 0。`npm run typecheck:worker` 在授权环境重跑退出 0，输出 `Types at worker-configuration.d.ts are up to date`。首次沙箱运行时 Wrangler 日志目录只读，授权重跑后日志正常。
- 仓库无独立 lint 脚本，按现有检查并执行 `git diff --check`。完整 npm test 没有执行，本卡选择与路由、文案、SEO 和归因有关的检查。

### Go、浏览器与产物验证

- `/tmp/c69122ed-tools/go/bin/go test ./internal/server -run '^(TestRegistrationAttributionCleaning|TestInternalAssistantGuideNotPublished)$' -count=1 -v` 退出 0，两项测试全部 PASS，输出 `ok koinote/backend/internal/server 0.009s`。归因覆盖新旧四个地址、查询与片段剥离、未知子路径拒绝。真实 Go Routes 对内部需求路径、`/api/docs` 及其路径/查询变体共 8 个 GET/HEAD 请求返回 404。首次执行因默认 Go 缓存只读中断，授权重跑通过。
- `/tmp/c69122ed-tools/go/bin/go vet ./internal/server` 退出 0，无输出。
- `npm run build` 退出 0，输出 `built in 6.53s` 和 `[katex] 已复制 20 个字体到 assets/fonts`。已有 KaTeX 字体运行时解析提示和大于 500 kB 的 chunk 提示仍会出现。
- Chromium 使用实际 `spa/dist`、本地 Wrangler Worker 和本地后端替身。`/tmp/koinote-ai-browser/result.json` 记录 80 个通过场景，宽度为 390、768、1440，覆盖四语新旧路径、URL 查询与片段、replace 历史返回、文档中心/Hub/页脚/桌面与折叠菜单入口、canonical/OG/hreflang/面包屑及横向溢出，pageErrors 为 0。
- `/tmp/koinote-ai-browser-supplemental.mjs` 补测实际语言菜单四次切换，以及指南进入首页后的 WebSite JSON-LD，输出 `{"passed":5,"pageErrors":[]}`。该检查独立于下面记录的图片失败。
- `/tmp/koinote-ai-browser/fr-mobile.png` 已人工查看，法语手机正文、FAQ、历史案例与定价入口可读。
- 使用与 SEO 测试相同的 esbuild 入口生成 `/tmp/koinote-ai-worker-bundle.mjs`，扫描 SPA/Worker 共 136 个产物文件，均未包含本需求文件名、卡号或内部标题。扫描 `spa/src`、`worker`、`public` 共 336 个源文件，无 internal-docs 引用。

### 历史图片验收缺口

补测中，前四张历史图片在 Chromium 中成功加载，第五张 `https://koinote.app/images/cases/ai-optimization/editor-themes.png` 加载失败。随后独立 curl 请求返回 HTTP 404、9 字节响应。该图片引用位于 `spa/src/aiOptimizationCase.ts`，对应公开别名位于 `worker/images.ts`，两文件均与本卡开发基线一致。当前证据确认公开图片读取失败，R2 对象状态和 CDN 状态未经检查。

本卡已经保留历史文章内容、日期和五条图片引用。2026-12-01 主会话回复要求按现有结论收尾、将证据写入卡面，并遵守原始范围。初版 A8 增加的“全部图片正常展示”据此收敛为本卡负责的历史内容、图片引用及归档说明保留。第五张图片的实际 404 作为既有资源限制交接给独立评审，恢复线上资源需另行授权。

### 资源与执行边界

本卡使用单会话串行执行。宿主机出现其他 `server.test`、集成测试及类型检查时，等待其结束，再执行本卡检查。Go 路由用例与归因清洗均无需数据库。浏览器后端替身仅提供未登录状态和空 Hub 列表。

实际数据库、真实模型服务、真实扣费、生产发布和 GSC 变化均未验收。原任务引用的外部历史审计报告在本机缺失，背景数字沿用任务描述。

## 提交与自审

- 功能提交 `28885b956e5c7729d6cb8c78e6aaf7bfb9ea4c9b`，提交信息包含完整卡号，包含 22 个文件、452 行新增、148 行删除。
- 逐提交自审已覆盖公开入口到新路由、Worker 与客户端元数据、四语内容到既有权限/计费实现、前后端来源白名单、内部文档隔离。`git show --check` 通过。
- 历史正文 `spa/src/aiOptimizationCase.ts`、图片处理 `worker/images.ts` 和构建生成的 release announcement 与基线一致。代码自审发现的元数据问题已由 DOM 回归与 Chromium 实测覆盖。
- 本文件随后作为独立文档提交，记录真实结果与图片验收缺口。最终 HEAD 在任务计划中登记，供独立评审对比 BASE_SHA `fb1aa987966ffebfb6466d345f4b69768d7148f7`。
- 自审仅作为开发交付证据，独立评审尚待执行。

## 工作流交接

2026-11-30 需求阶段移卡两次返回 active session 冲突，记录保留为历史。2026-12-01 用户明确启动开发，当前卡为 IN_PROGRESS，无 blocked_by、父卡或子卡。主会话随后要求登记已完成内容与证据、按现有范围收尾，并明确禁止新建 PR。当前任务关联 PR 为空，GitHub 对 `feature/koinote-ai-1s6` 的全部状态 PR 查询也返回空数组。开发结果通过 step_complete 交独立评审，PR 交付状态待后续协调。本次最新指示优先于前文自动开 PR 的历史安排，合并和部署继续受原授权边界约束。

## 2026-12-04 PR #20 复核修复

合入主线 `9cc09a856470886c70f9ac292d04e3c24862b3e5` 后，公开页的 canonical、OG、语言切换和 hreflang 继续由 AppShell 同步，助手相关逻辑仅负责指南与案例的 JSON-LD 面包屑。导航回归覆盖了公开页的唯一语言组和离页清理。

定价入口此前在 Worker 首屏带显式语言，SPA 接管后丢失该参数。新回归先复现了丢失，再核对真实指南组件与 Worker 对四种语言以及默认路径的链接。修复后，只有支持的显式 `lang` 会随定价链接传递，其他查询参数留在指南页。用英语浏览器打开法语指南并进入定价页，刷新后仍是法语。

历史主题截图的公开别名和图床新旧对象地址均返回 404。作者原文镜像中的 PNG 文件名包含相同的旧对象标识，内容也与主题段落一致。将原始 PNG 纳入站内静态资源，案例正文继续保留原文和其余四张图片。实际构建的 PNG 与原文件逐字节一致，本地 Worker GET、HEAD 和 Chromium 案例页都验证通过。[原文镜像](https://coderliang.com/posts/18aef6f1-be05-4cf1-8b37-8f0076c62041)

SPA 和 Worker 类型检查、SEO、四语、导航、布局、文档中心、来源归因和 Go 定向测试通过。浏览器使用实际构建与本地 Worker，账户与价格接口使用替身，生产资源随此次 PR 部署生效。
