# Cloudflare Web Analytics 与 AI 来源渠道需求及交付

首次评审日期为 2026-11-28，开发启动日期为 2026-12-04，时区 Asia/Singapore。用户已确认日去重浏览器访客、当前标签页会话首触及全页面覆盖，并明确要求按本文开始开发、本卡交付一个独立 PR。本次按该指令实施本文提出的第一方采集至查询链路，原两卡建议及待授权表述作为历史评估保留。当前验收以本节及下方开发交付章节为准。

对应任务为「koinote 开启 Cloudflare Web Analytics 并单独统计 AI 来源渠道」，任务 ID 为 `5f2448cd-ea52-42f8-aa1b-ad5d8b064b5e`。本文件供需求、开发及评审使用，存放在仓库根目录的 `internal-docs/`。

## 原始目标与授权边界

本卡要求通过 Cloudflare 官方前端统计覆盖首页、文档、定价、Hub 目录、公开仓库页、登录、注册、编辑器和分享页，按日查看浏览量、访客、来源和落地路径，单列 AI 来源并记录首次来源。管理后台优先，原需求允许在报表改动过大时交付仓库内运营查询文档。

原需求要求排除桌面客户端、纯 API、Worker 子请求和已知爬虫，保护统计密钥及用户数据，保留现有有效 URL 的访问。交付限一个可独立验收、独立回滚的 PR，拆为多个小提交并逐提交 review。合并与部署均须遵守本卡明确禁止执行的约束，后续工作流的通用发布提示不能覆盖此约束。

排除范围包括 GA4 等新增第三方统计平台、注册归因落库、付费事件、公开 metrics API，以及计费、会员权益、支付和 MCP 授权逻辑。第一方匿名采集、一张统计表、迁移及简单清理的方案与成本已在 2026-12-01 提出，按 2026-12-04 的开发启动指令纳入本卡。生产配置操作留待部署与验收阶段。

## 已核对的事实

- 2026-11-28 首轮评审开始时工作区干净。本次恢复会话时，上一会话已留下本需求文档及看板计划，文档仍为未跟踪文件；已跟踪代码无差异。当前分支为 `feature/koinote-cloudflare-w-pyc`，本次复核 HEAD 仍为下述基线。
- 本地 HEAD 与原始对照基线均为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`。2026-12-01 通过 `git ls-remote origin refs/heads/main` 核实远端 main 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，已 fetch 供只读核对。此前的 `201df9a26308a143e8021ec341aba34a42256514` 与 `6df06ac9ccd4e13daac45e6a3be501ae65728229` 为历史基线。当前工作分支仍保留原始 HEAD。实现前需读取新增提交、更新开发基线，并在 PR 中记录实际 base/head 和基线差异。
- 2026-11-28 只读抓取 `/`、`/docs/mcp`、`/pricing`、`/repositories`、`/login`、`/register`、`/editor`，七条路径均返回 HTTP 200，各有一份 `static.cloudflareinsights.com` 的 beacon 脚本。响应 CSP 均允许该脚本及上报域，响应没有 `no-transform`。
- 同日 14:46:53 至 14:46:55 再用 curl 与浏览器 User-Agent 抽查首页，均有一份脚本，带 `type=module`、integrity 和非空站点 token。仅记录字段存在性，未输出或保存 token 值。观察到 `spa` 配置值为数字 `2`，其具体含义未验证。
- 以上现状与原需求引用的 2026-11-26「HTML 无 beacon」观察不同。仓库未找到插入 beacon 的代码，线上形态符合边缘注入的特征，但账户设置仍需核对，不能据此认定注入来源或数据链路已通过。
- 仓库外原始审查文件 `/workspace/seo-reports/2026-11-26/koinote-audit/` 在本环境不可用。任务描述中的 GSC 和边缘流量历史数字仅作为背景，尚未复算。

## 仓库调用链与复用点

1. `worker/index.ts` 的 `fetch` 统一施加安全头，`route` 分流 API、分享页、SEO 页面和静态资源。公开页及应用页经过 `worker/seo.ts`，分享页由 `handleSharePage` 获取元数据后改写 HTML，异常时可能退回 ASSETS。若最终需要代码注入，应覆盖这些正常和降级路径，并避免在 API、非 HTML、HEAD 和错误页中产生浏览事件。
2. `worker/securityHeaders.ts` 已允许官方脚本及上报域。当前没有新增第三方域名的需求。
3. `spa/src/main.tsx` 注册公开页、应用页、`/editor/$docId` 和 `/share/$token`。`spa/src/desktop/runtime.ts` 已提供 `isDesktopRuntime()`，可复用桌面识别。Vite 网页与桌面共用资源，单纯在公共 HTML 模板追加脚本会影响桌面构建。
4. `backend/internal/server/cloudflare_analytics.go` 当前实际查询的是 `httpRequests1hGroups`。任务背景提到的 `httpRequests1dGroups` 与当前代码不同，两者都属于边缘统计。`admin.go` 与 `AdminPage.tsx` 使用该数据，现有多语言文案已说明含爬虫和自动化请求。
5. `backend/internal/server/product_analytics.go` 的 `/api/analytics/events` 要求已登录用户，只接受首次导出里程碑。将匿名页面浏览接到这个接口会改变业务契约，不能直接复用。
6. `spa/src/i18n/{zh,en,fr,ja}.ts` 含隐私与 Cookie 说明。若新增前端行为采集或浏览器存储，相关说明必须在同一 PR 中与实际行为一致。
7. `vite.config.ts` 的静态公开目录是根目录 `public/`，产物是 `spa/dist`。公开文档通过显式 React 路由和 i18n 渲染，Worker 显式导入 `CHANGELOG*.md`。`wrangler.jsonc` 将导入的 Markdown 作为 Text 模块处理。当前未发现公开树到 `internal-docs/` 的导入、复制或 `/api/docs` 注册链路。仍需在交付构建中检查实际产物，源码检查不能替代产物验证。

## 官方能力与原始验收的差距

官方 Visits 指从外站或直接链接进入的访问次数，一次 Visit 可有多次 PV。本卡尚无证据证明它提供按自然日去重的真人 UV。验收文案必须明示 PV、Visits、UV 的定义，禁止用边缘 UV 充当真人分母。官方定义见来源 A。

官方上报字段包括落地 URL 和来源 URL，SPA 来源会使用此前访问路径。分享路径里的 32 位 token 是访问凭据，编辑器路径还含文档 ID。因此仅去掉查询参数，或仅在报表展示时掩码，均不能证明上传前已脱敏。需同时检查网络 payload、同源上报的 Referer、导航计时字段，以及从公开页软导航至敏感页的行为。官方采集字段见来源 B，仓库分享链路见 `worker/index.ts`。

官方支持来源 host、路径、机器人过滤及 SPA 测量。其公开资料尚未给出本需求所需的持续首次来源、路径脱敏及自定义归因字段方案。UTM 与自定义事件当前未获官方支持。自制 RUM 上报请求也不属于官方支持的集成方式。设置 `spa=false` 只能关闭自动 SPA 测量，不能自动完成脱敏或首次来源归因。依据见来源 C、D、E。

这些差距影响范围、数据安全和真实验收，不能在需求评审中直接改成已满足。

## 2026-12-01 用户已确认的验收口径

本节依据用户对四项问题的正式答复，取代历史章节中的待决策状态。

### 1. 访客指标

用户选择「PV 与日去重浏览器」。按问题默认的 Asia/Shanghai（UTC+8）自然日，同一浏览器每日记一个访客，同日跨页面、标签页及再次访问仍去重。浏览器档案、无痕窗口或清除存储后的访问可能重新计数，指标按浏览器可识别范围说明。官方 Visits 可作为参考数据，去重访客须单独实现并核验。

### 2. 首次来源的保留范围

用户选择「当前标签页会话」。同一标签页跳转、刷新及前进后退保留初次来源 host 和脱敏落地路径。浏览器保存和恢复页面会话时按其 sessionStorage 生命周期处理，相关行为需在测试中记录。跨日时访客去重日期更新，仍存续的标签页保留来源。新开的独立标签页按自己的入站来源采集，需验证 opener 导致 sessionStorage 初始复制的场景。

已有 `registrationAttribution.ts` 的跨会话 localStorage 数据服务注册首触。本卡优先复用其中的纯路径模板函数，页面会话来源采用独立的 sessionStorage 数据，以满足本次确认的保留范围。

### 3. 全页面覆盖与敏感路径

用户选择保留原全覆盖，继续包含分享页和编辑器。统计发送前将路径转为 `/share/:token`、`/editor/:docId` 等模板，并处理来源 URL、查询参数、HTTP Referer 及导航计时中携带的敏感信息。公开页软导航进入敏感页、敏感页直接打开和刷新均属于验收。

用户批准先评估官方支持的上传前脱敏能力。如果需要额外采集和存储，先给出具体方案、成本及范围，再取得扩展授权。

### 4. 账户核对方式

用户要求 agent 自行寻找现有 Cloudflare 只读核对方式，本次无需用户提供连接、凭据位置或导出。2026-12-01 已在本机既有受控凭据目录找到可用通道，成功读取 koinote.app 站点列表与站点详情。站点 `auto_install=true`、`ruleset.enabled=true`，详情返回一条规则。账户 GraphQL schema 及真实 RUM 聚合可读，实际结果见本轮账户核查章节。API 管理凭据、账户与站点标识均在进程内使用，输出只保留脱敏结论。

生产配置变更继续遵守后续单独授权的边界。历史记录中缺少账户连接的结论已由本次实际读取更新。

## AI 来源规则草案

通过 URL 解析获取 hostname，统一小写并去掉末尾的点。匹配谓词为 `host === domain || host.endsWith('.' + domain)`，匹配完整域名边界。

| 渠道 | 最小匹配域集合 |
| --- | --- |
| ChatGPT / OpenAI | `chatgpt.com`、`openai.com` |
| Perplexity | `perplexity.ai` |
| Claude | `claude.ai` |
| Gemini | `gemini.google.com` |
| Copilot | `copilot.microsoft.com` |
| DeepSeek | `deepseek.com` |
| Grok | `grok.com` |

此表是本卡拟定的匹配规则，须以真实来源样本补充官方别名。`chat.openai.com`、`www.perplexity.ai`、`chat.deepseek.com` 应命中，`chatgpt.com.example.org`、`fakeopenai.com` 应排除。

分类顺序为站内、AI、搜索、其他引荐。空来源单列「直接访问 / 来源不可见」，避免把缺失 Referer 的 AI 点击误报为已确认直接访问。搜索匹配先覆盖 `google.com`、`bing.com`、`baidu.com`、`duckduckgo.com` 和经样本确认的区域域名，Gemini、Copilot 应在其前匹配。站内精确匹配 `koinote.app`，额外自有子域须有配置依据。

AI 汇总和各子渠道保留零值行。请求失败、权限不足、采样或查询不完整必须显示对应状态，零计数只用于成功查询。若用运营查询文档交付，须给出实际可执行且已核对字段的查询或导出步骤，并验证按日、来源及落地路径的结果。仅有域名表不足以通过验收。

首次来源已确定在当前标签页会话内保留。记录允许的来源 host、脱敏落地路径、首次时间及规则版本，站内跳转和刷新保留首触。字段保留在何处、如何查询必须实测。避免保存原始 URL、查询词、正文、表单、账户身份和分享 token。

## 验收清单

以下为 2026-12-04 开发采用的验收，沿用用户选定的日去重、标签页首触及全覆盖口径。第一方链路承担页面浏览统计，Cloudflare 边缘统计继续作为运营参考。

1. 通过 SPA 统一入口覆盖上述九类页面，每次已完成的路径导航仅记一个第一方页面浏览事件。HTML 响应附加 `no-transform` 抑制边缘 RUM 注入，并通过 CSP 阻止其执行。上线验收核实首页、文档和有效分享页的 HTML、敏感页直接打开及公开页软导航，确认有效 URL、状态码、权限和主要交互正常。
2. 用真实浏览器走完整首屏、SPA 跳转、刷新及前进后退。区分页面浏览上报与性能上报，确认没有双重 PV。带 AI、搜索、空 Referer 的入站样本在约定查询中分别可见。
3. 按 Asia/Shanghai（UTC+8）自然日对同一浏览器去重，跨标签页、刷新和同日再次访问保持一个访客。当前标签页会话的初次来源与落地路径随跳转、刷新和前进后退保留，跨日只切换访客日期。全站日访客与分渠道日访客分别去重，各渠道访客允许重叠，报表说明分组 UV 不可相加。GSC 按太平洋时间的日期与边缘 UTC 数据对照时说明时间差异。
4. 桌面本地/生产构建、API 请求和 Worker 子请求不产生网页浏览上报。开启并验证已知机器人过滤，文档说明执行 JS 的隐匿扫描器及拦截插件带来的残余误差。
5. 网络请求实际携带的数据满足敏感 URL 保护要求。用本地分享与编辑器测试样本验证上传前脱敏，敏感字段不能仅在查询显示时隐藏。
6. Cloudflare 管理凭据仅用于受控读取环境，前端第一方采集使用同源匿名端点。原始浏览器随机标识在服务端内存中转换为日摘要，数据库和应用日志仅持有允许字段。
7. AI 汇总和各来源可按日查询，零值可见，查询错误可识别。既有后台边缘流量标注清楚，隐私和 Cookie 文案与最终采集行为一致，四种现有语言一并核对。
8. `internal-docs/` 内容不进入公开资源、前端/Worker 文档 bundle、文档目录或 `/api/docs`。构建后检查产物，并验证相关 URL 无需求原文返回。
9. 统计服务失败或被拦截时，页面阅读、编辑、登录和分享仍可使用。按日/周对照 GSC、RUM、边缘指标的观察属于上线后验收，由另行授权的负责人执行。

## 原子性、分支与 PR 责任

按 2026-12-04 最新指令，本卡完成一条匿名浏览采集、保存、查询链路，一个 PR 共同验收及回滚。先前两卡清单保留为历史方案。本次采用这一原子边界是对最新「只做本卡、本卡自带 PR」的实现解释。

- 基线为 `main`，BASE_SHA 为 `49cf7b907ff5e2f7115ca47584589bc761eaa6d0`。开发分支复用 `feature/koinote-cloudflare-w-pyc`，已从原始 HEAD 快进到此基线。
- 已核对前置注册首触卡的正式评审 `VERDICT PASS` 和 `DEPLOYMENT_VERDICT PASS`。合并提交 `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc` 是当前 main 的祖先。开工查询开放 PR 列表为空。
- PR 负责人为本卡开发 Codex，指派 profile 为 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。独立评审由后续看板阶段负责，生产验收由部署与验收阶段负责。
- 共用文件涉及服务端路由与维护入口、注册归因路径纯函数、SPA 入口、Worker 代理和安全头、四语政策文案及测试接线，基线已包含所需既有改动。统计查询采用内部 SQL 文件交付。
- 回滚单位为本卡 PR。迁移只增加独立表与索引，旧版代码可继续运行。回滚后已有统计数据需由维护人员按 30 天保留规则清理，禁止在代码回退时自动删除历史数据。

## 在途工作与条件性合并顺序

2026-11-28 本次恢复会话通过 GitHub 只读查询取得一个开放 PR，编号为 #5，标题为「feat: 注册首触与分享注册归因 [d43ace76]」，base 为 `main`，head 为 `c0254a335b882fc97bdbcde6b8e0194d05e4f911`。已读取该 PR 的文件清单及两个前端文件的实际 diff。以下按本卡最终改动是否产生交集确定依赖。

- 「koinote 注册首触与分享注册归因」，任务 ID 为 `d43ace76-4048-4092-92f2-7eb3beb5257d`，对应 PR #5。已确认它修改 `spa/src/main.tsx`、`spa/src/api.ts`、`backend/internal/server/product_analytics.go`、`package.json` 和 `scripts/_check_share_session.mjs`，并新增 `spa/src/registrationAttribution.ts`。2026-11-30 通过 `gh pr view 5` 确认该 PR 已于 2026-11-29 07:33:28（Asia/Singapore）合并，合并 SHA 为 `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc`，head 为 `c0254a335b882fc97bdbcde6b8e0194d05e4f911`。GitHub compare 确认当前远端 main 包含该合并提交，ahead 为 8、behind 为 0。本卡若修改这些共用文件或复用新增函数，以包含该提交的最新 main 为开发基线。此前记录的 OPEN 与待合并状态已被本次读取取代。
- PR #5 的实际前端 diff 在网页启动时调用 `captureRegistrationFirstTouch()`，复用桌面检测，并将首次来源写入 localStorage。其 `attributionLandingPath()` 提供分享、编辑器和仓库页的路径模板，注册请求通过 `registrationContext()` 读取首触。若本卡选择持续归因，应先核对其保留规则与本卡验收的兼容性，评估已有函数的复用。匿名页面浏览聚合和 Cloudflare 上传前脱敏仍需独立验证。2026-11-30 已读取远端 main 的 `registrationAttribution.ts`，确认它以 localStorage 保存首触，并校验采集时间格式及合理性，但没有设置保留期限。复用前须与本卡确认的来源保留范围对齐。已有路径模板只作用于注册归因数据，Cloudflare beacon 的实际上传仍需单独验证。PR 正文中的测试结果仅作为另一卡的交付声明，本卡没有复跑这些测试。
- 「koinote 管理端时间窗口与来源统计」，任务 ID 为 `1e774638-d8a0-4596-af96-65a1a4d8e585`。看板声明改动 `admin.go`、`AdminPage.tsx`、`spa/src/api.ts`、i18n 及统计测试。本卡若选管理端展示且触及这些文件，以该卡先合入 main 的版本为基线。本轮按标题检索仅返回另一项激活统计 PR #13，尚无法确定该原始统计卡的 PR 归属，实际 diff 与合并 SHA 待定。若本卡仅交付内部运营查询文档，按实际文件交集重新确认是否需要此依赖。
- 「koinote 分享及渠道首次成功事件」，任务 ID 为 `b6dcdf38-18ea-420c-a380-60baaf972628`。2026-11-30 已读取对应开放 PR #10 的文件清单，head 为 `f7ac21586ae81ca4b1ec00b5fcdf8554c1a5f985`，实际涉及 `product_analytics.go`、`share.go` 及相关测试。本卡若最终扩展到这些文件，以该卡先合入 main 的版本为基线，并重新评估范围和原子性。当前官方统计方案可从独立采集及查询链路推进。

该历史阶段的交集已在 2026-12-04 开工时刷新。main 已包含上述合并提交，开放 PR 列表为空，实际开发基线见文首原子性章节。

## 风险、依赖与验证安排

风险级别为高。真实风险集中在分享凭据随路径上传，以及把 Visits 误标成 UV。持续来源与跨日去重还会影响隐私承诺。仅增加一段脚本不能消除这些差距。

访客指标、首次来源和敏感页覆盖已由用户确认，站点详情及账户级 RUM 数据读取已经成功。开发阶段使用隔离测试数据库和浏览器。zone 配置覆盖规则读取权限仍为后续生产核对缺口，代码通过 HTML no-transform 与 CSP 实施上传保护。有效分享与编辑器样本应在隔离测试环境生成。生产配置和发布权限属于后续独立授权范围。

验证依次执行轻量源码及文档检查、相关功能测试、类型检查、构建产物检查和真实浏览器测试。仓库现有相关命令为 `npm run test:docs-center`、`npm run test:security-headers`、`npm run test:seo`、`npm run test:share-og`、`npm run test:share-session`、`npm run test:i18n`、`npm run typecheck` 和 `npm run build`。按最终改动选择测试，并补充现有测试覆盖不到的统计回归。开发环境的依赖安装、构建和类型检查结果见文末验证记录。

重活开始前读取 load、MemAvailable 和正在执行的构建/测试进程。全量测试与构建串行执行；已有重活或 MemAvailable 低于 2 GiB 时等待并说明。遵守全局四会话上限，本轮没有启动子 agent 或后台 AI。

## 2026-11-28 历史评审记录与当时关闭门槛

- 根因已确认到仓库与产品能力层。当前后台只接边缘统计，匿名来源没有现成存储接口；官方指标和原始验收存在差距。此前「线上未注入」的根因尚未确认，当前七条路径已观察到 beacon。
- 本轮实际改动仅为本需求文档和看板评审计划。
- 受影响链路已梳理为页面响应、浏览器导航、Cloudflare 上报、统计查询和隐私文案。
- 实际数据库验证尚未执行，本轮未涉及数据库改动。
- 外部服务模拟验证尚未执行。HTML 抓取是线上只读观察，不代表浏览器已上报或 Cloudflare 查询已通过。
- 生产验收尚未执行。现有线上脚本不代表本卡已交付，仍缺有效分享页、账户设置及报表回流证据。
- 已执行 `node scripts/_check_docs_center.mjs`，结果为 14 通过、0 失败；内部文档路径及 Git 可跟踪性检查通过；扫描 SPA、Worker、公开目录、脚本、后端和构建配置，未发现对本内部文档的引用或复制。`git diff --check` 通过，另对新文件检查尾随空格。上述属于源码和文档检查，产物隔离仍待开发阶段构建验证。

该历史阶段以用户决策、方案和原子边界明确为开发流转条件。2026-12-04 已按用户启动指令进入开发，当前状态见文首。

## 恢复会话核查记录

2026-11-28 恢复会话已读取现有文档、看板计划、原始需求及上一会话消息，并复核 Worker 分享响应、SPA 路由、现有统计接口及 Vite / Wrangler 发布入口。已跟踪代码没有新改动，沿用上一会话的线上只读观察和 14 项文档检查结果。本次未重新执行线上采集、功能测试或构建。

本次修订明确「首次来源」有效期仍是需求决策，避免把跨会话持续归因当成既定要求。待选择的范围仍为官方 PV / Visits / 入站来源，或需要额外评估的去重访客与持续归因。敏感页覆盖策略及账户配置证据仍待确认。

本次插件搜索未返回 Cloudflare 集成，插件目录可能还有可用项。账户读取依赖可通过已有安全连接的位置、脱敏配置导出及报表样本补齐，后续据实际访问结果核对权限与可查询字段。

本次实际改动限需求文档与看板计划。数据库验证、外部服务模拟验证、真实浏览器回流及生产验收均无新增结果。构建产物隔离、最终方案的文件交集复核和最终原子性结论继续保留为待完成项。已完成的在途 PR 核对见上文，实施前按实际修改范围刷新。

## 2026-11-29 复核与决策入口

本次重新读取任务原始需求、现有计划、最近会话记录及仓库调用链。HEAD 仍为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`，已跟踪代码无差异，仅本需求文档为未跟踪文件。源码复核继续确认后台查询边缘 `httpRequests1hGroups`、分享路由使用 token，以及 Vite 公开目录与 Worker 文档导入入口。本次已刷新远端 main 与 PR #5 的状态，结果见已核对事实及在途工作章节。其他卡的范围仍沿用 2026-11-28 的记录，最终方案确定后按实际文件交集刷新。

本次复查官方来源 A、B、E，Visits 的入站定义和 RUM 的 URL 采集字段仍与前述评估一致。用户需分别确定访客指标、首次来源保留范围、敏感页覆盖方案及账户资料提供方式。此前会话尚无已记录的完成答复，按本次问题的明确答复更新验收与原子性结论。

本次改动仅补充复核状态。文档路径、可跟踪性、尾随空白与公开源码直接引用检查通过。既有 14 项文档中心检查沿用 2026-11-28 结果，检查内容是公开文档入口与内容结构。内部文档隔离的构建产物检查仍待执行。数据库、外部服务模拟、真实浏览器数据回流及生产验收均无新增结果。

## 2026-11-30 恢复核查

本次更正了过期的远端 main 和 PR #5 状态，并核对合入后的首触实现。当前开放 PR 为 #10、#11、#16。#10 的条件性文件交集见前节，#11 修改 Hub 成功事件链路，#16 修改会员门槛事件及部分页面组件。当前拟定的内部查询文档与 Worker/SPA 入口范围与 #11、#16 无直接文件交集，最终方案若扩至具体页面组件，须先刷新交集及合并顺序。

最近会话没有取得已完成的用户决策。本轮仍待访客指标、首次来源保留范围、敏感页覆盖与账户资料四项答复。Cloudflare 插件搜索返回空结果，本地仅有 `.env.example`，没有相应凭据环境变量、实际 `.env` 或 `.dev.vars`。尚未取得可读取的账户配置或 RUM 查询证据。插件搜索结果有限，账户依赖仍可通过用户已有安全连接或脱敏导出补齐。

本轮仅修订本文件及看板计划。原子性暂按一个采集至查询评审单元、一个 PR 规划，具体实现依赖上述答复。本次实际运行 `node scripts/_check_docs_center.mjs`，结果为 14 通过、0 失败。文档路径、Git 可跟踪性、尾随空白、公开源码直接引用检查及 `git diff --check` 均通过。真实数据库、外部服务模拟、浏览器回流、构建产物隔离及生产验收均无新增验证。线上七条路由的 HTML 观察仍沿用 2026-11-28 记录。

## 2026-12-01 账户只读核查与能力结论

本节为实际账户读取结果，核查时间为 2026-12-01 15:53 至 16:04（Asia/Singapore）。只读请求使用本机已有受控凭据，凭据值、账户标识、站点标识及具体资源路径均未写入文档或日志。复核程序暂存于 `/tmp/koinote-cf-*.py`，输出仅含聚合计数和脱敏状态。

### 设置与权限

- RUM 站点列表、koinote.app 站点详情与 GraphQL 聚合查询均实际成功。两枚现有凭据中有一枚可以读取站点设置；另一枚读取站点列表返回 403/10000。
- 站点 `auto_install=true`，`ruleset.enabled=true`。站点详情有一条包含规则，`host=*`、`paths=[*]`、`inclusive=true`、`is_paused=false`、`priority=1000`。列表响应省略规则细节，结论以详情为准。
- `ruleset.lite=true`。官方 API 将其定义为地区排除模式，当前 RUM 文档将排除范围表述为 EEA/GB/CH。本轮确认设置值，区域访客的实际注入行为待区域浏览器验收。
- 首页 HTTP 200，HTML 恰有一份 beacon，站点 token 在内存中与该账户站点比对一致，CSP 允许脚本，`spa=2`。这次完成了站点归属核对。
- `GET /zones/{zone}/rulesets/phases/http_config_settings/entrypoint` 在两枚现有凭据下均为 403/10000。因此尚不能确认是否存在优先于 RUM 站点规则的 zone 配置覆盖。精确缺口是 koinote.app 的配置规则只读权限，例如 `Select Configuration Read`，可由现有凭据保管方补齐。此缺口与站点详情、RUM 查询已成功的结果分别记录。

### 真实查询与隐私观察

查询窗口为 2026-11-30 UTC+8 全天，即 `[2026-11-29T16:00:00Z, 2026-11-30T16:00:00Z)`，限定账户内该站点及 `requestHost=koinote.app`。

| 账户查询结果 | PV | Visits | 采样间隔 |
| --- | --- | --- | --- |
| `bot=0` | 49 | 30 | 1 |
| `bot=1` | 1 | 1 | 1 |

来源 host、页面路径和小时组合返回 34 行，上限 1000 未触达，合计 49 PV，与 `bot=0` 汇总一致。本卡 AI 域集合在该日返回零。按页面来源归类为站内 19 PV、来源不可见 29 PV、其他引荐 1 PV，拟定搜索域集合与 AI 集合均为零。该结果采用每次浏览的页面来源，后续实现仍需按已确认的会话首触归因。

敏感路径检查确认 8 次 PV 的 `requestPath` 包含具体编辑器资源路径，7 次 PV 的 `refererPath` 包含分享或编辑器形式的敏感路径。只记录格式命中数，原始值未输出、未写临时文件。本窗口没有检出 `/share/` 后接 32 位十六进制 token 的页面路径，分享链路继续按原验收覆盖。

账户 schema 的 `rumPageloadEventsAdaptiveGroups` 提供 `count`、`sum.visits`、`avg.sampleInterval` 和来源、路径、日期等维度。其返回结构没有独立浏览器标识、会话标识或去重访客聚合。结合官方 beacon 的无浏览器存储设计及当前不支持自定义事件的限制，现有官方能力无法完成本次日去重与标签页首触要求。已有原始编辑器路径说明查询展示时掩码也无法满足上传前脱敏。

以下查询字段已实际执行成功。账户和站点标识由受控读取环境在内存中注入变量，变量值不进仓库。扩大统计窗口时按日执行并检查结果上限、错误及采样间隔。

```graphql
query BrowserTraffic(
  $account: String!,
  $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!
) {
  viewer {
    accounts(filter: {accountTag: $account}) {
      rumPageloadEventsAdaptiveGroups(limit: 1000, filter: $filter) {
        count
        sum { visits }
        avg { sampleInterval }
        dimensions { refererHost requestPath datetimeHour }
      }
    }
  }
}
```

`filter` 使用 `siteTag`、`requestHost`、`datetime_geq`、`datetime_lt` 和 `bot=0`。执行时只向调用者输出路径模板与聚合数，敏感原始路径只在内存中分类。前述真实结果属于外部服务只读核对，真实浏览器触发并追踪回流的验收仍待开发阶段执行。

## 2026-12-01 扩展方案历史记录

### 范围与实现边界

建议由现有 Go 服务和 PostgreSQL 承担全站匿名浏览统计，覆盖用户已选的全部页面。新增一个同源写入端点、一张事件表及一项迁移，内部运营文档给出只读日/周查询和 AI 分组。服务端复用现有数据库连接、请求体限制、限流器和源站保护；当前 `withCORS` 只控制响应头，新的匿名写入端点必须显式校验 Origin，现有 `validMCPOrigin` 对空 Origin 放行的行为也需在新端点调用前收紧。

前端复用 `isDesktopRuntime()` 与 `attributionLandingPath()`，增加一个小型统计模块。最新 main 已增加 MCP 文档路由，需将模板允许范围与实际路由核对，覆盖新增的合法文档页；若扩展共用路径函数，注册首触链路一并回归。采集使用同源 `fetch`，显式 `referrerPolicy: "no-referrer"` 与 `credentials: "omit"`，防止 HTTP Referer 和登录 Cookie 携带额外数据。浏览器随机标识通过同源存储原子共享，避免多个标签页首次打开各生成一个标识；可使用 IndexedDB 单条记录及原生事务，沿用仓库已有 IndexedDB 使用模式。服务端按收到事件的 UTC+8 日期生成访客日摘要，数据库仅保存日摘要。浏览器随机标识只传给同源接收端并在内存中转换，相关请求正文和标识不写日志。来源 host 与脱敏落地路径存于 sessionStorage，按用户选择的页面会话生命周期保留。

每个有效页面浏览对应一条记录，包含随机事件 ID、服务端接收时间、访客日摘要、模板化当前路径、会话首次来源 host 和模板化落地路径。服务端再次校验路径模板和字段白名单。事件 ID 唯一约束处理重复提交，浏览统计使用有界尽力发送。每个页面正常浏览最多一次请求、一次事件写入。采集失败反馈内部状态，页面主流程继续。

拟保留事件 30 天以满足原始按日和按周查询，采用同一后端生命周期内的简单定期清理。日摘要按日期隔离，查询只返回汇总。清除浏览器存储、无痕窗口或不可用存储会影响去重，无法生成稳定标识时计入可观测的 PV 并标明 UV 覆盖缺口。会话存储的复制标签页与恢复行为须进行真实浏览器测试，并在最终文案说明采用的页面会话边界。

来源分类使用本文域名边界规则。原始来源保留 host，所有路径使用模板。纯 API 和 Worker 子请求没有浏览器触发点，桌面入口复用现有运行时识别排除。服务端过滤已知机器人 User-Agent，并在可用时采用可信边缘机器人信号；主动伪装浏览器的扫描器列入统计误差。客户端可伪造匿名事件，限流和来源校验提供滥用边界，统计数据的用途限于流量观察。

### 与原始 Cloudflare 机制要求的调整

官方自动注入目前覆盖整个 SPA，已经将具体编辑器路径写入 RUM。官方当前没有经过核实的上传前改写 URL 接口。继续加载它会同时存在第二条读取原始 URL 的统计链路，因此第一方采集本身无法修复官方链路的敏感路径采集。

建议将全站浏览统计的正式数据源调整为上述第一方链路，并在未来获准上线时关闭 koinote.app 当前 RUM 自动注入。现有 Cloudflare 边缘统计可继续作为原有运营参考。本方案涉及改变原需求的「每页官方 beacon」验收，须经用户明确批准。实施交付包括待执行的配置步骤与恢复方式；生产配置执行和发布继续等待各自授权。

如仍要求每个页面实际运行官方 beacon，现有官方能力下无法同时兑现日去重、会话首触和上传前敏感路径脱敏。该能力冲突需保留为未解决项。

### 成本与原子评审单元

新增运行成本为每个有效 PV 一次同源请求和一次事件写入。保留 30 天时行数约为日 PV 的 30 倍，例如每日 1000 PV 对应约 3 万行，这是容量估算，具体字节量和索引开销须在真实数据库验证。研发增加浏览器存储、匿名写入防护、数据库迁移及清理、SQL 查询、四语种隐私说明和真实浏览器/数据库回归，属于中等规模、高风险工作。

跨浏览器采集与服务端存储两个模块，按用户的跨模块拆分规则建议两张独立顶层卡。以下为待批准清单，任务 ID 尚未分配。

| 拟定标题 | 范围与范围边界 | 独立验收与回退 | 基线与依赖 | 规模与负责人 |
| --- | --- | --- | --- | --- |
| koinote 匿名浏览事件接收与日统计查询 | 一个写入端点、一张表及迁移、30 天清理、只读运营查询。展示交付采用内部查询文档。浏览器接入由下一卡交付 | 真实 HTTP 和 PostgreSQL 验证重复/并发、同日与跨日、来源分组、匿名输入限制、保留期限；关闭端点可独立停止接收，历史数据保留到到期清理 | base main，起点包含 `fb1aa987966ffebfb6466d345f4b69768d7148f7`；独立分支建议 `feature/browser-traffic-storage`；无未完成前驱 | 中等，约 6–9 文件；该卡开发 Codex 负责一个 PR |
| koinote 全站脱敏采集与标签页首次来源 | 浏览器日访客标识、sessionStorage 首触、路径模板、所有目标页面接入、官方注入切换步骤和四语种隐私文案。服务端契约由上一卡交付 | 真实浏览器连接第一卡真实后端，验证首屏/SPA/刷新/跨标签/跨日、敏感字段不上报、桌面排除、失败不影响功能；独立移除前端 hook 停止新增统计 | base 为第一卡合并后的 main，唯一线性前驱为第一卡；独立分支建议 `feature/browser-traffic-client` | 中等，约 6–10 文件；该卡开发 Codex 负责一个 PR |

第一卡预期文件为新增浏览统计 handler、专用测试和迁移，及 `backend/internal/server/server.go`、`backend/cmd/server/main.go`。第二卡预期文件为新增前端采集模块、`spa/src/main.tsx`、必要的 `worker/index.ts` 与四个现有 i18n 文件。双方通过接口契约衔接；若实际共用文件增加，第二卡以第一卡先合入后的 main 为基线。统计查询与必要文案随各自语义最近的卡交付。

2026-12-01 已刷新 GitHub，当前没有开放 PR。`origin/main` 已拉取至 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，已读取当前注册首触、统计接口、路由、源站保护与后端维护入口。历史 PR #5/#10/#11/#16 的待合并安排退出当前前驱列表，开工前再按实际开放 PR 刷新冲突。评估卡的工作分支仍为原 HEAD，内部需求文档处于未跟踪状态。

### 本轮验证及剩余条件

本轮完成用户口径登记、真实 Cloudflare 站点和 RUM 读取、账户字段核对、最新 main 复用点检查以及扩展方案与两卡清单。本次在当前工作分支实际运行文档中心检查，14 通过、0 失败；文档路径、Git 可跟踪性、尾随空白、当前分支及最新 main 公开入口引用、已知凭据值隔离检查通过。构建产物检查、代码实现、实际数据库验证、外部服务模拟、真实浏览器受控回流和生产验收均待后续阶段。真实账户查询成功只覆盖本文记载的设置与统计读取。

扩展授权是当前流转条件。用户确认上述机制变更及新增存储后，才能按清单建独立顶层卡并登记任务 ID；当前卡届时完成需求登记。若用户要求保持当前官方机制，需继续处理已明确的能力冲突。

## 官方资料

以下资料于 2026-11-28 首次查阅，来源 A、B、C、E 与新增 G、H、I 于 2026-12-01 核对。

- 来源 A，指标定义。`https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/`
- 来源 B，RUM 的来源与落地 URL 字段。`https://developers.cloudflare.com/speed/observatory/rum-beacon/`
- 来源 C，来源维度与机器人过滤。`https://developers.cloudflare.com/web-analytics/data-metrics/dimensions/`
- 来源 D，SPA 采集方式。`https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/`
- 来源 E，UTM、自定义事件及 RUM 集成限制。`https://developers.cloudflare.com/web-analytics/faq/`
- 来源 F，自动与手动注入。`https://developers.cloudflare.com/web-analytics/get-started/`
- 来源 G，站点列表与只读权限。`https://developers.cloudflare.com/api/resources/rum/subresources/site_info/methods/list/`
- 来源 H，`lite` 配置定义。`https://developers.cloudflare.com/api/resources/rum/subresources/site_info/methods/update/`
- 来源 I，配置规则优先级。`https://developers.cloudflare.com/web-analytics/configuration-options/rules/`

## 2026-12-04 实现契约与运营使用

### 接收与去重

`POST /api/analytics/pageviews` 接收一条最多 2048 字节的 JSON。必须有与 APP_URL 完全同源的 Origin 及 application/json 内容类型。服务端校验 UUID v4、版本、来源 host、时间及路径模板，额外字段、原始敏感路径和多段 JSON 返回 400。已知机器人 User-Agent 返回 204 并跳过写入。有效记录和幂等重复返回 204，数据库故障返回 503。每 IP 每分钟 120 请求、全进程每分钟 3000 请求的现有限流器提供上限，超过返回 429。IP 仅用于内存限流。

随机浏览器 ID 经同源 IndexedDB 事务在标签页间共享，服务端使用收到事件时的 UTC+8 日期与随机 ID 生成 SHA-256 日摘要。原始 ID 熵为 UUID v4 的 122 位，数据库只保存日摘要。缺标识的事件仍计 PV，UV 排除并单列 `pv_without_browser_id`。每个事件 ID 唯一，重复请求并发提交只保留一条。无自动重试或离线队列。

源站 Caddy 跳过该端点的访问日志。首次评审复现了原先通用日志将访客 IP 和 User-Agent 写盘的问题。用真实 Caddy 和模拟上游回归后，正常上报返回 204，上游收到限流及机器人过滤所需请求头，两项测试值均未进入文件日志或运行日志；普通请求的 502 日志仍通过脱敏检查。本项结果来自本地。

`koinote_browser_first_touch_v1` 在 sessionStorage 保存标签页首次来源 host、路径模板和时间。首屏在路由跳转前捕获，已完成的路径导航使用 TanStack onResolved 触发。Worker 已确认的 404 页面跳过浏览事件和首触写入。分享元数据返回 404 且错误码为 `share_not_found` 时，分享入口复用同一 404 页面；有效分享及口令页照常计数。从该页继续到有效页面时照常计数，已有首触保留，尚无首触的标签页以该有效页面为落地页。同路径查询参数或锚点变化不增加 PV，刷新及返回上一页面增加 PV。同源 opener 复制来的首触会重建为子标签页自己的入站，后续刷新及整页导航保留子标签页首触。浏览器会话恢复沿用 sessionStorage 生命周期，关闭标签页后的具体恢复行为取决于浏览器。存储禁用时，当前文档内使用内存首触。

采集 payload 只包含事件 ID、浏览器 ID、路径模板、首次来源 host、首次落地模板、首次时间及规则版本。fetch 使用 omit credentials、no-referrer、error redirect、3 秒 timeout 和 keepalive。Worker 转发时再次去掉 Cookie、Authorization 与 Referer。已知自动化 UA 会过滤，隐匿扫描器、用户伪造事件、拦截插件和网络失败仍会影响统计。

### 只读报表

使用已有 PostgreSQL 只读账户，通过安全连接在运营环境执行，凭据由环境或受控连接提供。

```sh
psql -X -v ON_ERROR_STOP=1 -v from=2026-12-01 -v until=2026-12-04 \
  -f internal-docs/browser-traffic-report.sql
```

起止日期按 Asia/Shanghai 切日，until 为不包含的结束日期。按周查询传入连续 7 天的日期区间。报表先给出保留数据的最早与最新事件，再输出逐日总量、渠道汇总、AI 总组及七个子渠道零值行，最后给出首次来源 host、落地模板与当前路径模板的明细汇总。当前日标记 partial_day，无记录标记 no_recorded_events。无记录可能来自尚未启用、拦截或采集失败，须结合采集时间与服务健康判断。SQL 使用只读事务和 15 秒超时，日期错误、超出可用保留窗口、权限或查询失败均非零退出。

报表 group 的 internal 为站内，ai 为 AI 来源，search 为搜索，referral 为其他引荐，unknown 为直接访问 / 来源不可见。渠道 UV 允许重叠，各渠道 UV 相加不可作为全站 UV。跨日摘要隔离，按周汇总的每日 UV 合计是浏览器日数，不能视为跨日去重人数。官方 Visits 为入站次数，Cloudflare 边缘 UV/PV 包含自动化请求，均须使用各自名称。GSC 太平洋日期和 UTC 边缘数据与本报表 UTC+8 的窗口不同。采集表启动时为空，历史 RUM 数据继续按原定义单独读取。

浏览事件保留 30 天，启动时和每小时清理一次，正常调度下清理延迟至多约一小时。后台失败仅记录错误类型。回滚旧版后维护人员须继续按同一保留规则清理该独立表。

例行备份只保留 `public.browser_pageviews` 的表结构。首次评审发现全库转储会把浏览事件带入保留窗口为 400 天的月备份。用真实 PostgreSQL 16 执行备份脚本、加密、解密和恢复，修前恢复出 1 条浏览事件，修后表为空，两次都恢复了普通对照数据。测试使用临时恢复密钥并模拟上传，生产 R2 留待部署验收。恢复备份后，浏览报表从恢复后收到的事件重新累计。

### 后续上线与回退

自动发布在开放采集前先更新备份容器，重建 Caddy 并验证配置，再发布 Worker 和 SPA。需要替换的备份容器此时已采用新的导出规则，随后启动并检查经 Worker 上传 R2 的结果。若 Worker 发布失败，流水线也会启动已就绪的备份容器。回退统计功能后，只要表里还有历史浏览事件，例行备份就须继续排除该表数据。

部署与验收负责人在发布前保留自动注入及规则的脱敏设置快照。发布本卡后确认 HTML 的 no-transform 和 CSP 生效，浏览器网络中没有官方 beacon 及携带原始路径的 RUM 请求，第一方采集与 SQL 可关联核对。按已批准方案关闭站点自动注入以整理配置，实际操作由该阶段执行。当前 zone 覆盖规则读取仍缺适用只读权限，发布验收须补核或以实际边缘 HTML 与真实浏览器结果验证覆盖。

若第一方统计故障，撤回本卡前端入口可停止采集。回退到旧版会恢复旧版的响应头策略，需同时维持官方自动注入关闭状态，直至敏感路径保护另有经过验证的方案。上线后按日、按周对照 RUM 历史、GSC 与边缘流量，记录定义、时区、数据缺口。

### 验证记录

证据目录为 `/tmp/5f2448cd-evidence`。2026-12-01 的 49 PV、30 Visits 为历史账户只读核对结果。当前已完成以下本卡验证，最终全后端结果和提交信息继续在本节补齐。

- `npm test` 退出 0，包含 SPA/Worker 类型检查、既有前端回归与新增统计模块测试。安全头 39 项通过，i18n 1140 项通过。初次运行遇到既有脚本启动子进程的沙箱 EPERM，按权限规则重跑后通过。
- 全后端 `go test -count=1 -p 2 -race -timeout 20m ./... -json` 退出 0，4092 PASS、0 FAIL、11 SKIP（均含子用例计数），server 包耗时 836.994 秒。`go vet -p 2 ./...` 与 `go build -p 2 ./...` 均退出 0，诊断输出为空。
- Go 定向真实 PostgreSQL race 测试 `go test -count=1 -p 2 -race -timeout 10m ./internal/server ./internal/migrations -run 'Browser|RegistrationAttribution' -json` 得到 57 PASS、0 FAIL、2 个条件性 SKIP。`TestBrowserPageviewBrowser` 随后单独实际执行通过，另一项为既有 `TestFeatureGateBrowserHTTP` 的环境条件跳过。
- `TestBrowserPageviewBrowser` 使用真实 Chromium 156.0.8078.4（正向采集使用普通浏览器 UA，Headless UA 过滤另有服务端用例）、最终 SPA 构建、由实际 Worker 模块生成的安全头、Go HTTP 服务和 PostgreSQL 16。32 PV、3 个日去重浏览器、2 PV 缺少标识。首屏、SPA、前后退、刷新、多标签并发、opener、新入站、七类 AI、搜索、来源不可见及请求隐私均通过。测试账号的编辑内容在统计请求中断时真实落库。旧 RUM 脚本的注入样本被实际 CSP 拦截。
- `internal-docs/browser-traffic-report.sql` 在同一测试 schema 的真实只读事务中执行成功，输出日总量、来源/落地明细及 AI 零值行。无效日期窗口和缺表测试均非零退出。
- 网页 `npm run build` 退出 0，现有大 chunk 提示保留。Worker esbuild 退出 0。扫描 137 个网页和 Worker 产物，内部文档路径、文件名与本卡标记命中 0。
- 仓库未定义独立 lint 脚本，使用类型检查、Go vet、gofmt 与 `git diff --check` 覆盖静态检查。

实际数据库使用本卡专用目录 `/tmp/5f2448cd-postgres`，仅监听 `127.0.0.1:55448`。外部 OAuth 和 Worker 上游请求沿用既有测试模拟。Chromium 桌面排除验证使用 Tauri 运行时标记，原生桌面实机、浏览器关闭后的 UI 级会话恢复、生产 Cloudflare 注入切换及真实生产数据回流尚未执行，交由对应验收阶段记录。

### 根因与完整链路核对

| 问题与根因 | 实际改动及影响链路 | 验证与剩余边界 |
| --- | --- | --- |
| 既有后台只提供边缘统计，RUM Visits 缺少浏览器日去重 | 独立浏览事件端点、日摘要、0131 表及只读报表，串联 SPA 到 PostgreSQL | 真实 SQL 验证重复/并发、日边界及渠道 UV 重叠，生产历史保持原定义 |
| 官方 beacon 读取敏感 URL，报表掩码发生在上传后 | HTML no-transform、CSP、上传前路径模板、no-referrer/omit credentials 及 Worker 去身份头 | 真实 Chromium 请求与 CSP 拦截、Worker 响应和代理测试，边缘生产注入在部署验收阶段核对 |
| 注册首触持久范围不同，且 opener 会复制 sessionStorage | 复用路径纯函数，独立页面会话首触，同源 opener 首次导航重建 | 真实浏览器刷新、前后退、SPA、新标签及 opener 验证，浏览器关闭恢复采用自身 sessionStorage 生命周期 |
| 多标签首次访问可能各生成一个浏览器 ID | IndexedDB readwrite 事务原子读取或创建 | 真实 Chromium 两标签并发得到同一 ID，存储受限 PV 单列缺标识 |
| 统计故障可能影响业务或把故障显示为零 | 有界尽力 fetch、后端固定错误、只读报表失败退出 | 中断采集后阅读、登录表单、分享与已登录编辑保存通过，数据库错误和无效窗口返回失败 |
| 新增数据需要保留期限，内部需求需要隔离 | 30 天清理、独立内部 SQL 与文档、四语政策和更新时间 | 真实数据库边界清理及迁移升级测试，公开产物扫描及文档路径 404 |


### 全后端条件性跳过明细

| 用例 | 当时缺少的执行条件 | 本卡处理 |
| --- | --- | --- |
| TestAgentWireAuthenticatedCallbackAndMCP | 上游 Koi checkout 与专用契约命令 | 保留为未验证 |
| TestAgentEmptyFolderLive | 显式真实外部验收开关 | 保留为未验证 |
| TestAgentIntentLiveHost | 计费外部验收开关 | 保留为未验证 |
| TestAgentFolderMergeLive | 显式真实外部验收开关 | 保留为未验证 |
| TestCuratedAgentRepositories | 已评审 archive 目录 | 保留为未验证 |
| TestAgentConversationLive | KOINOTE_AGENT_LIVE | 保留为未验证 |
| TestAnthropicAnnouncementTranslatorLive | 真实模型凭据 | 保留为未验证 |
| TestBrowserPageviewBrowser | BROWSER_TRAFFIC_TEST_JS | 随后在真实 Chromium、Go、PostgreSQL 中单独执行通过 |
| TestFeatureGateBrowserHTTP | WRITING_TEST_CHROMIUM | 既有会员门槛浏览器套件未执行 |
| TestKoiImportRequestContract | 前端请求契约专用命令 | 完整 npm test 的 test:koi-skills 已实际执行通过 |
| TestWritingAgentLive | KOINOTE_AGENT_LIVE | 保留为未验证 |

桌面 local 与 production 的前端构建均退出 0，分别耗时 5.46 秒和 5.27 秒。之后重新生成网页产物供最终浏览器回归使用。原生桌面编译由 PR 的 macOS/Windows CI 检查，实机交互仍属于上述验收边界。

最终定向命令在设置真实 Chromium 运行器后执行 `go test -count=1 -p 1 -race -timeout 5m ./internal/server ./internal/migrations -run 'Browser|RegistrationAttribution' -json`，退出 0，58 PASS、0 FAIL、1 SKIP。唯一 SKIP 为上述既有 TestFeatureGateBrowserHTTP，本卡所有用例均实际执行。Chromium 观察到 38 次采集尝试，含被测试主动中断的请求，成功落库 32 PV。32 条事件的测试表及全部索引占用 65536 字节，小样本页分配开销不可直接外推生产容量。证据为 go-final.jsonl。

## 提交与自审

BASE_SHA 为 `49cf7b907ff5e2f7115ca47584589bc761eaa6d0`，目标分支为 main。实现提交依次为 `1b5ac65a4cc0d6ebe68215f1adf25ff48495b2f1` 与 `811fa11`，提交信息均含完整卡号。最终 HEAD 与唯一 PR 由看板交付记录及 PR 元数据保存，避免文档自引用产生额外提交。

逐提交自审覆盖服务端原子插入、重试幂等、日边界、输入与权限、日志数据、限流、保留策略、报表零值及错误退出，以及前端入口、首次来源、opener 复制、并发标识、脱敏、Worker 代理、安全头和四语说明。相关定向与全量结果已在前节列出。实际共用函数只补充四个已存在 MCP 文档路径，其注册归因回归通过。后台 UI 沿用已有边缘指标说明，内部报表承担本卡展示交付。

回归中出现的失败均已复现并修正。HTML 增加 no-transform 后，既有分享和 SEO 测试的精确头部断言需同步，新的断言继续要求 private/no-store。浏览器测试改为在标签页关闭前捕获请求头，以 CSP 违规事件及脚本未执行验证阻断，并使用隔离账号验证编辑保存。功能实现最终用例全部通过。

测试运行方式可复现如下，浏览器和 PostgreSQL 路径按验证环境提供。

```sh
npm ci
npm test
npm run build
cd backend
TEST_DATABASE_URL="$TEST_DATABASE_URL" \
BROWSER_TRAFFIC_TEST_JS="$PWD/../scripts/_check_browser_analytics_browser.mjs" \
PLAYWRIGHT_MODULE="$PLAYWRIGHT_MODULE" CHROMIUM_PATH="$CHROMIUM_PATH" \
go test -count=1 -p 1 -race -timeout 5m ./internal/server ./internal/migrations \
  -run 'Browser|RegistrationAttribution' -v
```

Playwright 模块路径和 Chromium 可执行文件用于本地受控浏览器验证，无新生产依赖。生产配置与数据回流由部署与验收阶段执行。
