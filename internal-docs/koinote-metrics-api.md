# Koinote 只读 metrics API 需求评估

评估日期为 2026-11-30，时区 Asia/Singapore。任务为 `c69122ed-3eae-4a03-97eb-0ca2c70401f5`，标题为「koinote 只读 metrics API，增加 Agent 使用聚合」。本文供内部开发和验收使用，固定保存在仓库根目录 `internal-docs/`。

## 交付、原子性与负责人

本卡交付一个供产研定期取数的只读统计服务，包含 health、revenue、funnel、agent-usage 四个端点、对应测试及本文中的接口口径。2026-12-12 扩展了 traffic 与 conversions 两个增长端点，现有六个端点共用身份边界、时间窗口和隐私契约，归属同一后端 metrics 模块，可以在一个 PR 中完整评审、验收和回滚。支付、MCP、助手、Hub 与埋点模块提供已有数据。本卡的实现集中于读取和聚合。

保留当前顶层卡作为唯一实施卡，PR base 为 `main`。预计规模为中，主要涉及一个后端功能模块，以及接线、凭证传递和测试。文件数和行数以最终实现为准。

PR 负责人为本卡开发执行 agent，沿用 Codex profile `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`，负责实现、自审、验证记录、唯一 PR 和返工。独立评审由「待评审」步骤负责。每个提交带本卡 ID，按后端实现与数据库验收、代理回归与交付说明组织提交并逐个自审。

用户本轮已明确要求需求评估后进入开发。评估完成后迁移到开发中 `ce7108c3-7888-4c98-9347-512e71ef0989`。交付终点为独立评审通过且保持 OPEN 的 PR。合并、自动合并、部署及生产写操作均超出本次授权，后续默认工作流也须遵守此限制。

## 基线与上一会话

- 原需求基线与评估开始时 HEAD 为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`。当前分支为 `feature/koinote-metrics-api-81v`，开始评估时工作区干净，卡片没有计划和关联 PR。
- 2026-11-26 上一会话完成代码调查，尚未实现 metrics 或写入需求文件。其关于事件尚未就绪的判断已被后续 main 变更更新。
- 本轮已执行 `git ls-remote origin refs/heads/main` 和 `git fetch origin main`。取得的远端基线为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`。开发启动后已把任务分支快进到该提交，作为本卡实际 BASE_SHA。
- 本轮查询 `gh pr list -R moutsea/koinote --state open --limit 100 --json number,title,headRefName,baseRefName,isDraft,files` 返回 `[]`。
- 原仓库外 SEO 审计报告只作需求背景，本轮未重新取数或验证其生产结论。

开发已保存本文并核对更新后基线的数据契约。PR 记录实际 BASE_SHA、HEAD_SHA 和相对原需求基线的差异。当前 main 已有来源归因、激活事件和分享发布事件，应直接使用这些实现。

## 根因与现有链路

| 需求问题 | 仓库证据 | 实现影响 |
| --- | --- | --- |
| 产研取数依赖管理员会话 | `backend/internal/server/server.go` 注册 `/api/admin/stats`，基线未注册 `/api/metrics/*` | 在 Go 增加独立只读身份边界和四条路由 |
| 管理统计含可识别信息 | `admin.go` 的近期付款查询读取用户邮箱和支付记录 | metrics 使用专用白名单响应，复用安全聚合逻辑时逐字段映射 |
| 原描述中的 `mcp_activity` 是接口概念 | `mcp.go` 和 `/api/mcp/activity` 实际读取 `mcp_audit_logs`，清理期限为 180 天 | 活跃人数从成功审计记录聚合，文档使用真实表名 |
| 新事件与旧基线不同 | main 的 `product_activation.go`、`feature_gate_analytics.go`、`product_analytics.go` 和迁移 0127–0130 已提供事件与采集起点 | 首次批准、Hub、门槛和分享发布直接读取现有事实 |
| Clone 业务明细会清理 | `agent_repository_cleanup.go` 保留 30 天，新增 `hub_first_clone` 存在里程碑表中 | 首次 Clone 人数读取里程碑，披露历史缺口 |
| 收入需要保留注销账号的交易 | `0025_account_deletion.sql` 将会员付款的 user_id 改为删除置空，积分包也为 SET NULL | 聚合直接读支付表，避免 inner join users 丢失收入 |
| 客户端请求需走完整入口 | `worker/index.ts` 的 `/api/` 代理保留 Authorization 和后端响应头；`deploy/Caddyfile` 验证回源令牌 | 取数走现有 Worker → Caddy → Go 链路，需验证真实路由和代理契约 |
| 拉取统计可能污染统计 | 普通用户认证路径会记录用户活跃 | metrics 凭证校验直接进入只读查询，避免调用记录活跃的用户认证路径 |

## 接口与公共契约

固定为以下 GET 路径。

| 路径 | 成功响应内容 |
| --- | --- |
| `/api/metrics/health` | 服务与数据库读取状态、生成时间、各固定数据源的最近可见时间、已有采集起点和保留期限 |
| `/api/metrics/revenue` | 日与窗口收入及订单数，按币种拆分 |
| `/api/metrics/funnel` | 窗口内首次达到各里程碑的去重账号数 |
| `/api/metrics/agent-usage` | MCP 成功调用和助手任务活跃人数，以及首次批准、Hub、门槛等聚合 |
| `/api/metrics/traffic` | 浏览器 PV、日去重访客、无标识 PV、来源分组、落地路径前 20、CTA 固定枚举计数与 30 天保留覆盖 |
| `/api/metrics/conversions` | 窗口内注册、首篇文档、发起结账、完成结账账号数，CTA 次数，注册 cohort，付费订单数与阶段口径 |

### 身份、安全与错误

独立凭证配置定为服务端 `METRICS_READ_TOKEN`，请求使用 `Authorization: Bearer <token>`。密钥比较采用已有安全模式或固定时长比较。缺失、错误或畸形凭证返回 `401` 与固定 `unauthorized` 错误码。配置为空时所有 metrics 请求拒绝，应用其他服务可正常启动。管理员 cookie、MCP token、内部回源令牌均不能代替该凭证。metrics 凭证本身只授予这些读取端点的访问权。

必要接线限于 Go 配置字段、`.env.example` 空值模板、`docker-compose.yml` 的 backend 环境透传及相应检查。生产启用时由有授权的运维流程把密钥写入已有后端 `.env`，现有部署脚本保留未匹配的环境变量。本卡记录配置需求和轮换方式，实际密钥始终经私密渠道传递。增加集中配置服务或另一套凭证平台超出范围。

所有端点的成功、鉴权失败、参数错误、限流、数据库失败响应均设置 `Cache-Control: no-store`。受支持路径的错误方法处理也应经过此响应头边界。前置 CORS OPTIONS 继续按现有约定处理且不得返回统计内容。

复用进程内 rateLimiter，成功认证后的 metrics 请求共用独立预算，初始采用每进程每分钟 60 次，超限返回 `429`、固定错误码与 `Retry-After`。匿名请求不消耗已认证统计预算，限流键不含原始令牌。数据库查询使用有界上下文，初始上限 5 秒。数值为评估阶段选定的可调整实现常量，调整须在测试和本文保持一致。

数据库不可用、超时或必需查询失败时返回 `503` 与固定 `metrics_unavailable`，查询失败不得编码成成功的零值。应用日志及错误体只含固定错误类别，避免原始 SQL 错误、连接串、请求头和令牌。固定查询采用参数化 SQL，HTTP 输入仅控制允许的窗口。

### 时间窗口

revenue、funnel、agent-usage、traffic、conversions 统一接受 `window=7|28|90`，缺省为 28。显式空值、重复 window、其他整数及非整数均返回 `400` 和 `invalid_window`。

采用 UTC 完整自然日，查询区间为 `[from, to)`，`to` 是请求时刻所在 UTC 日期的零点，`from` 为之前 N 个自然日的零点。响应携带 `window_days`、`timezone=UTC`、`from`、`to` 和实际 `generated_at`。例如 UTC 日期为 2026-11-30 时，28 天窗口从 2026-11-02 00:00:00 UTC 到 2026-11-30 00:00:00 UTC。

一次请求固定同一窗口，日聚合与总计使用相同数据快照或一次查询保证一致。健康检查的最近可见时间允许覆盖当天，标明其为观测时间。

### 数据覆盖

返回各指标的数据源、已知采集起点或最早可见时间、保留期限与固定覆盖状态。本版覆盖状态为 `available / partial / unknown`。已知采集起点覆盖请求窗口时为 available，采集晚于窗口起点时为 partial，缺少可靠起点时为 unknown；保留期短于请求窗口时同样标记 partial。`browser_pageviews` 没有独立起点列，使用最早保留观测判断覆盖，该时间只是观测下界。来源查询失败返回 503。空表在查询成功后可返回 0，同时呈现真实覆盖信息。

`product_analytics_meta` 的 legacy、MCP、assistant、Hub、gates 起点复用现有列。`action_milestones_started_at` 是首次成功观测新分享或发布事件的时间，空值表示尚未观测，不能推断生产没有部署。最早保留记录只表示观测下界，不能直接视为采集上线时间。

低频来源长时间没有新记录仍可健康。health 的成功判据是必需读取成功，业务事件距今时长供读者解释。任一必需来源查询失败应明确报错。存在但暂未采到事件的可选来源显示空时间和覆盖信息。

## 指标口径

### 收入

`stripe_payments` 与 `stripe_credit_payments` 取 `status='paid'`，按各自行的 `created_at` 过滤和分日。交易写入已有主键约束，Webhook 重放和主动确认复用同一支付行。对两表使用保留所有交易的合并查询，禁止因金额和日期相同而把不同订单合并。

按 `lower(currency)` 分组，返回 `amount_minor` 与 `order_count`，包含日序列和对应窗口合计。金额使用整数最小货币单位，避免浮点累加；JPY 等零小数币种按实际币种单位解释。各币种独立输出，跨币种不生成混合金额。窗口出现过的币种应补齐每天零值，无交易时返回空币种集合及明确的零订单数。

该口径为 Koinote 已确认入库的支付毛额。与 Stripe 结算、净收入及退款后的结果对账时，需要解释入库时间、退款、手续费和结算周期差异。金额与笔数包含已注销用户保留的支付记录。收入统计本身不依赖当前会员状态。

### 漏斗

以 `product_milestones.occurred_at` 落在窗口内为条件，按固定事件逐项计数去重账号。

| 返回阶段 | 现有事件及说明 |
| --- | --- |
| registered | `registered` |
| first_document | `first_document` |
| first_share | `first_share` |
| first_sync_wechat_draft | `first_sync_wechat_draft`，表示草稿同步成功 |
| first_publish_zhihu | `first_publish_zhihu` |
| first_publish_x | `first_publish_x`，完整发布成功 |
| first_sync_x_draft | `first_sync_x_draft`，仅草稿也可能命中 |
| checkout_started | `checkout_started`，现有终身会员 Checkout 首次发起 |
| checkout_completed | `checkout_completed`，现有终身会员 Checkout 首次完成 |

保留阶段独立计数。一个账号可进入多个发布阶段，阶段人数不可直接相加当作总发布人数。各阶段是全体账号在窗口内首次发生的事实，不能据此计算同一注册 cohort 的严格转化率。原需求允许展示的分享发布事件已在评估基线中存在，首版应读取。

历史 checkout_started 由旧迁移从已支付会员订单补录，早期未成交发起缺失。积分包不写这两个同名会员里程碑，收入包含积分包而 checkout 漏斗只覆盖终身会员，两者须在响应说明和本文中保持一致。

### Agent 使用

| 建议白名单字段 | 来源与语义 |
| --- | --- |
| mcp_success_users | `mcp_audit_logs` 中窗口内 `result='success'` 的 user_id 去重；覆盖成功工具调用 |
| assistant_task_users | `writing_agent_tasks.created_at` 在窗口内的 user_id 去重；当前会话助手与兼容 writing-agent 创建入口共用此表 |
| active_agent_users | 上述成功 MCP 账号与助手任务账号的集合并集；window=7 表示最近七个完整 UTC 日的活跃账号 |
| mcp_first_write_users | 窗口内 `mcp_first_write` 首次里程碑人数 |
| assistant_first_task_users | 窗口内 `assistant_first_task` 首次人数，包含现有事件契约覆盖的兼容整理入口 |
| assistant_first_change_applied_users | 窗口内 `assistant_first_change_applied` 人数，表示用户批准后真实变更提交成功 |
| hub_first_clone_users | 窗口内 `hub_first_clone` 人数，登录账号发起被接受；匿名 Clone 不进入账号人数 |
| hub_first_fork_users | 窗口内 `hub_first_fork` 人数，副本事务成功 |
| feature_gate_hit_users | `product_feature_gate_hits.occurred_at` 在窗口内的 user_id 去重，同时可返回固定 feature 枚举分组 |

一次用户重复调用或重复任务仍计一人，跨 MCP 与助手使用通过集合并集去重。已成功创建的持久任务即为使用，之后失败或取消仍属于任务创建事实。空会话及初始化、工具目录列举不计成功 MCP 使用。

首次事件表达首次记录时间。已在窗口之前完成首次动作、窗口内再次使用的用户会进入活动指标，但不会重新进入首次人数。门槛表按 `(user_id,feature)` 保存首次意图，同一用户多种门槛的分项合计可能超过总人数；曾触达后再次触达不会产生新的窗口首次记录。

助手活跃的原始任务口径覆盖 `writing_agent_tasks`。历史独立整理表中的重复运行未被该活动口径覆盖，其首次事实由 assistant_first_task 报告。实现与产研说明必须展示此范围限制。已删除会话、任务或账号可能使可读取的历史活动减少，禁止宣称完整终身历史。

MCP 审计保留 180 天，三个支持窗口均应实际过滤。早于采集或已被清理的数据无法恢复。Hub 首次事件保存在里程碑表中，旧 Clone 业务明细仅保留 30 天；本版直接使用新里程碑，采集起点之前的历史首次仍无法可靠回填。

首版不必提供可选 MCP client 细分和付费交叉指标。若在同一验收范围内提供客户端分类，只能复用固定 `codex / claude-code / opencode / openclaw / other`；现有首次连接分类表达首次可识别客户端，不能直接解释为每次活动的调用客户端。

### 流量（traffic）

数据源为 `browser_pageviews` 与 `browser_growth_actions`，按 `received_at` 的 UTC 日与 `[from, to)` 过滤。响应字段：

- `overview.page_views`：窗口内 PV 总数。
- `overview.visitors`：每个 UTC 日 `COUNT(DISTINCT visitor_digest)` 之和；访客摘要在 Asia/Shanghai 日轮换，跨日不去重，与 codebyai `traffic.visitors` 同义。
- `overview.unidentified_page_views`：`visitor_digest IS NULL` 的 PV。
- `daily`：窗口内每天一项；`page_views` 与 `visitors` 在首个保留 PV 之前为 `null`，之后补零。该截断只表达最早保留观测，不宣称采集上线时间。
- `sources`：按 `source_group / source_name` 分组的 `page_views / visitors`，按 PV 降序。
- `landing_pages`：按 `landing_path` 分组的前 20 项，按 PV 降序；路径在写入时已规范化，不含查询串。
- `cta`：固定七个动作 `home_register / template_try / template_saved / pricing_upgrade / mcp_setup / download_installer / share_copy` 的窗口内次数；查询同时受 `browser_action_tracking_started_at` 与窗口起点约束，枚举外动作不输出。
- `coverage`：两张表的 `metricsSource` 覆盖条目。两者保留期均为 30 天，`window=90` 时覆盖为 `partial`。`browser_pageviews` 没有独立起点列，`tracking_started_at` 为 `null`，覆盖状态由最早保留观测判断；`browser_growth_actions` 使用 `browser_action_tracking_started_at` 作为采集起点。

`overview`、`sources` 与 `landing_pages` 的访客数均为日去重摘要之和，跨日不去重；无标识 PV 单独计数。CTA 是浏览器动作次数，不能与账号人数直接相除。

### 转化（conversions）

窗口内账号口径：

- `stages`：`registered / first_document / checkout_started / checkout_completed`，各为窗口内首次里程碑去重账号数，与 funnel 端点同口径。
- `cta`：仅 `pricing_upgrade / home_register` 的浏览器动作次数，受 `browser_action_tracking_started_at` 约束。
- `cohort`：窗口内 `users.created_at` 的账号；`first_document / checkout_started / checkout_completed` 为这些账号截至窗口末（`occurred_at < to`）是否已完成对应里程碑的人数，复用管理端 cohort 写法。
- `paid_orders`：窗口内 `stripe_payments` 与 `stripe_credit_payments` 中 `status='paid'` 的订单行数，两表相加，不含金额；金额继续看 revenue。
- `definitions`：上述阶段与 CTA 的口径说明，明确 CTA 是浏览器次数、账号阶段是人数，不能直接相除当转化率。
- `coverage`：`milestones / browser_growth_actions / membership_payments / credit_payments` 四项。

`cohort.registered` 按 `users` 表创建时间统计，`stages.registered` 按 `registered` 里程碑统计；账号注销或里程碑补录可能使两者不同。积分包写入 credit payments，`paid_orders` 包含积分包，`checkout_*` 阶段仍只覆盖终身会员里程碑。

## 依赖、分支与冲突面

原 P0 登记卡 `4ff7da07-07a5-4184-838d-667c10661baf` 已拆成来源归因和首次动作交付。3b 登记卡为 `0a36730a-d2c9-48e2-b98a-0c1ddaab7256`。本卡按现有数据源的可用性消费这些成果。

| 关联交付 | 卡号 | 本轮 main 中的代码证据 | 本卡使用 |
| --- | --- | --- | --- |
| 注册首触与分享注册归因 | `d43ace76-4048-4092-92f2-7eb3beb5257d` | `63e9ebd`，迁移 0126 | 保留现有注册事实与来源边界 |
| 分享及渠道首次成功事件 | `b6dcdf38-18ea-420c-a380-60baaf972628` | PR #10，合并提交 `fb1aa98`，迁移 0130 | 分享、草稿、发布与动作采集起点 |
| MCP 激活事件与最小存储契约 | `e5ab5d4c-593f-4cb5-9711-76943bba0a5c` | PR #9，`f84b512`，迁移 0127 | 固定首次事件与 meta 契约 |
| 助手首次任务与批准落地事件 | `e0c9cba1-b891-4322-a6cf-f94dc515d4bf` | PR #15，`06df0a2` | 助手首次与批准落地 |
| Hub 首次 Clone 与 Fork 事件 | `d9884a54-191b-46bc-82d0-8294fc67c516` | PR #11，合并提交 `067f559` | 已登录账号的 Hub 首次 |
| 免费用户付费能力意图事件 | `49230b15-b93b-47fd-9dbf-f2bfe997b34d` | PR #16，`6a8618b` | feature_gate_hit 与起点 |
| 管理端 Agent 激活统计 | `c8169184-37ec-4e1e-8dc2-6e3cb72ee09d` | PR #13，`6f9da63` | 固定枚举及安全查询模式的参考 |

上述提交均已可在本轮获取的 main 中读取。生产事件采集情况及正式验收结论仍需后续授权阶段核对。原需求允许对未覆盖来源显式返回缺项，因此本卡没有待完成卡的硬前驱，无需新增 blocked_by 或等待父卡。开发阶段核对采用的上游正式评审记录及提交，合入事实与生产验收分别记录。

Cloudflare Web Analytics + AI 来源渠道卡 `5f2448cd-ea52-42f8-aa1b-ad5d8b064b5e` 提供真人流量分母，属于外部对账关联。本服务只统计账号行为，边缘 UV 不作为真人数量。GSC 使用太平洋时间日口径，本服务使用 UTC，周报对账应明确日期边界。

计划新增 `backend/internal/server/metrics.go` 和专用测试，根据可读性允许拆分同一模块的查询文件。共用修改面主要为 `server.go`、`backend/internal/config/config.go`、配置测试、`.env.example`、`docker-compose.yml` 和 `scripts/_check_backend_origin.mjs` 的代理回归。本文随同唯一功能 PR 交付。

潜在文件交集集中在 server.go 路由和配置接线。门槛卡此前修改 server.go，已合入 `6a8618b`，本卡以包含它的最新 main 为基线。分享事件卡修改共用 product_analytics.go，已合入 `fb1aa98`，本卡读取其契约即可。当前没有开放 PR。开发和开 PR 前重新核对开放 PR 文件清单，出现实际共享文件时先记录对方卡、PR 和先合入的基线，按现有工作流处理；不自行合并上游来解除等待。

回滚单位为本卡唯一 PR。应用回退后新增 metrics 路由消失，原数据表与已有事件仍可供原业务读取；移除或清空配置可立即停用该凭证。数据库迁移和历史回填不属于本卡计划。

## 范围排除与风险

本卡排除新增事件生产者、前端统计脚本、首页与定价文案、管理员页面改版、任意 SQL、用户级明细、退款结算系统、后台聚合任务、队列和重试平台。已有权益、金额、支付渠道及 MCP 授权逻辑遵循各自业务契约。真实凭证与生产配置操作留待明确授权。

整体风险为高，涉及新增机器身份与隐私边界，以及影响决策的收入聚合。统计错误和鉴权绕过均为阻塞缺陷。

| 风险 | 发生路径与控制 |
| --- | --- |
| 敏感字段泄漏 | 管理端原 DTO 含用户信息；专用 DTO 白名单、固定 SQL 投影、递归字段与哨兵值测试 |
| 身份或权限混用 | Worker 会注入内部令牌；测试仅有管理员 cookie、内部头或 MCP token 的请求均不能访问 metrics |
| 金额漏算或跨币种相加 | 注销账号使 user_id 为空、两个支付来源及相同金额订单；按原表及币种汇总，以真实数据库验证 |
| 首次与活动混淆 | 里程碑唯一键、门槛唯一键和活动审计语义不同；字段命名与覆盖元信息同步验收 |
| 统计过载或服务报错被掩盖 | 最大 90 天窗口、现有限流、查询超时、明确 503；仅有实测瓶颈时再评估索引成本 |
| 内部文档公开 | Vite root 为 spa、publicDir 为 public；Worker 采用显式模块导入。本文不得被公开导入、复制或加入 /api/docs 与 llms 输出 |

## 验收标准与验证方式

1. 通过应用实际路由使用独立只读凭证访问四端点成功。缺失、错误、畸形凭证及空配置拒绝；管理员会话、MCP token、伪造身份头不能旁路。metrics token 无法直接取得管理员或 MCP 权限。
2. 成功与全部常见错误响应含 no-store。测试正常 Worker 代理保留 Authorization 和响应缓存头，并继续剥除外部伪造的信任头。直达受保护源站继续遵守回源边界。
3. 三个聚合端点覆盖缺省、7/28/90、显式空值、重复参数和非法值。真实 PostgreSQL 样本验证 from 包含、to 排除、UTC 午夜、跨月及日合计等于窗口合计。
4. 收入验证两表、同币种多笔、跨币种、零小数币种、零订单日、注销账号保留付款和已去重的重复确认。只读请求前后行值及数量相同。
5. 漏斗验证窗口内首次、窗口前首次而窗口内再次使用、同账号多渠道、历史 Checkout 覆盖说明。已存在的五种分享发布事件均可计入，草稿和完整发布的命名准确。
6. Agent 验证成功与失败 MCP、初始化排除、重复调用、任务状态、账号跨源去重、助手首次批准、Hub 登录与匿名、同账号多门槛去重。明确首次人数、任务活动范围及 180/30 天限制。
7. health 验证数据库成功、失败、空数据、低频无新事件、采集起点为空和部分窗口覆盖。查询错误返回明确失败，健康成功不宣称事件已实时同步。
8. 对每端点递归断言字段白名单，并植入邮箱、姓名、文档正文/标题、搜索词、文件名、原始 clientInfo、URL、订单标识、用户 ID、令牌和 MCP 参数哨兵，响应与本卡日志均无泄漏。内部文档可检索到的独有标题或标记不得进入 SPA/Worker 构建产物、公开资源及 API 文档。
9. 复用原测试设施回归管理员鉴权、MCP、Checkout 和注销相关读取语义。记录各项实际命令、退出码、PASS/FAIL/SKIP、base/head 与证据路径；所有专用数据库验收必须真实执行，跳过不能作为通过。
10. 最终交付一个 PR，包含实现、测试、接口口径、凭证配置与回退说明，独立评审覆盖同一最终 HEAD。

开发验证先运行 metrics 专用真实 PostgreSQL 测试及相关回归，再按改动面执行现有 Go vet/build、Worker 代理与文档中心测试、类型检查和构建。仓库 CI 后端使用 PostgreSQL 16、`TEST_DATABASE_URL` 和 `go test -race -timeout 20m ./...`；全量前端使用 `npm test` 和 `npm run build`。lint 独立脚本未配置，使用仓库已有检查，具体新增测试名由实现确定。

重测试和构建串行。每次重活前检查 load、MemAvailable 及已有重任务，可用内存小于 2 GiB 或已有重活时等待。全局会话上限为 4，本卡按一个会话执行，禁止用子 agent 或后台 AI 绕过限制。

## 本轮评估记录与待验事项

本轮完成仓库、原需求、上一会话和最新 main 的源码核对，以及路由、数据源、事件写入、清理、注销、代理、文档导入与构建路径的静态检查。远端 main 和开放 PR 已实际查询。

本轮实际改动为本文和卡片计划。已执行文档必备项检查、当前 HEAD 与最新 origin/main 的公开源码入口扫描、公开目录同名副本检查及新增文档空白格式检查，目标引用和公开副本均为 0。`node scripts/_check_docs_center.mjs` 在当前工作区执行，结果为 14 通过、0 失败。该脚本是现有文档中心静态断言。校验脚本已按 `git diff --no-index` 的差异退出码语义订正并重跑通过。接口实现、真实 PostgreSQL 聚合、外部服务模拟回归、新构建产物隔离和生产验收均待对应阶段执行。引用上游交付文档只用于核对其数据契约，不能充当本卡测试通过证据。

关闭本卡前，每项问题均需补记根因、实际改动、受影响链路、验证结果及剩余限制。生产周报与 GSC、Cloudflare Web Analytics、Stripe 的解释性对账属于上线后观察，记录真实验证范围后交由有权限的验收负责人判断。


## 开发记录（2026-12-01）

实际 BASE_SHA 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，分支为 `feature/koinote-metrics-api-81v`。相对原需求基线，已包含来源归因、MCP、助手、Hub、门槛及首次分享发布契约。当前卡没有 blocked_by、父卡或子卡。

### 上游审核证据

| 数据契约 | 正式 PASS 的 HEAD | 本卡基线中的合入提交 | 核对结论 |
| --- | --- | --- | --- |
| PR #5 来源归因 | `c0254a335b882fc97bdbcde6b8e0194d05e4f911` | `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc` | PR 正文记录独立 PASS |
| PR #9 MCP | `953e128894fe479151d9b371d59eac10afb496ee` | `f84b512ccd373f08aa9968a7ca10222239c7ad2a` | PR 正文记录最终独立 PASS |
| PR #15 助手 | `0ce8b4e3005c4019d178ed173e62862a4c244a5b` | `06df0a2c8f74996941b8fc99c2e7b698d836b57c` | PR 正文记录独立二次 PASS |
| PR #16 门槛 | `fc693975a29d85df5af8b81e150801dec422ed65` | `6a8618bef3d75bce247565b7dc2dc2d70b2b28a1` | PR 正文记录最终独立 PASS |
| PR #11 Hub | `821ff412453c42c4ce9fa053de146123afb594c8` | `067f5599c46f5ef7a8bd8aa74a3a9f703eb7ee01` | 独立评审会话 `118a056f-3a09-4d59-82dc-15b24ae663fc` 有最终 PASS |
| PR #10 首次动作 | `f7ac21586ae81ca4b1ec00b5fcdf8554c1a5f985` | `fb1aa987966ffebfb6466d345f4b69768d7148f7` | 合入 HEAD 为 `5aec4faf249194eca80863f12f879c20e0edb944`，该最终提交的独立复审证据待补 |

分享事件上游会话 `0daedc2e-78ae-4b08-96a2-9276bed7892d` 明确记录最终 HEAD 复审待补。正式 PASS 已核对到旧 HEAD。本卡对合入代码执行真实数据库集成测试，保留此审核证据缺口，交接时须取得明确处置。本卡原需求允许分享事件尚未就绪时缺项，该原始约定与开发阶段的依赖 PASS 要求须由负责人确认如何适用。

### 已实现的接口形状

公共窗口字段为 `window_days / timezone / from / to / generated_at`。所有来源条目具有 `source / tracking_started_at / first_observed_at / last_observed_at / retention_days / coverage`，时间按 UTC 输出。空时间和未知保留天数输出 null。available 表达元数据起点覆盖窗口，历史回填、尽力记录和删除的限制继续适用。

| 接口 | 业务字段 |
| --- | --- |
| health | `status=ok`、`generated_at`、13 项 `sources` |
| revenue | 公共窗口、`basis=paid_gross_by_created_at`、`order_count`、`currencies`、两项 `sources` |
| funnel | 公共窗口、`basis=independent_first_milestones`、`checkout_scope=lifetime_membership_only`、`stages`、两项 `sources` |
| agent-usage | 公共窗口、`counts`、`assistant_scope=writing_agent_tasks_created_all_statuses`、`gate_basis=first_hit_per_account_and_feature`、六项 `sources` |
| traffic | 公共窗口、`overview`、`daily`、来源明细 `sources`、`landing_pages`、`cta`、两项 `coverage` |
| conversions | 公共窗口、四项 `stages`、两项 `cta`、`cohort`、`paid_orders`、`definitions`、四项 `coverage` |

每个 currencies 条目包含 `currency / amount_minor / order_count / daily`。daily 条目包含 `date / amount_minor / order_count`，窗口中每一天均有一项。无订单时 currencies 为 `[]`，order_count 为 0。金额使用有溢出检查的 SQL 整数聚合，超出 int64 返回 503。

traffic 与 conversions 的采集覆盖数组字段名为 `coverage`；traffic 的 `sources` 是来源分组明细。其余端点沿用 `sources` 作为覆盖数组。funnel 的 stages 固定为本文漏斗表中的九个事件键；conversions 的 stages 只取其中四个注册与结账阶段。counts 固定为本文 Agent 表中的九个人数键。第一版采用总门槛去重人数。响应没有可变用户属性键。

### 配置与调用

运维经私密渠道生成独立随机凭证，配置后端 `METRICS_READ_TOKEN`，重建后端服务使环境变量生效。应用启动允许空值。模板中该变量留空，Compose 将其传入 backend。取数客户端通过 HTTPS 发送 Bearer，已有 Worker 代理转发该头。

以下示例从本地环境读取凭证，`METRICS_URL` 为服务基址。

```sh
curl --fail-with-body --silent --show-error \
  --header "Authorization: Bearer ${METRICS_READ_TOKEN}" \
  "${METRICS_URL}/api/metrics/revenue?window=28"
```

轮换时更新后端私密配置、重建服务，并更新取数客户端凭证。清空配置并重建可停用 metrics 访问。接口可通过本 PR 整体回退移除，数据表沿用既有模型。

### 修复追溯与验证分层

| 根因 | 实际改动与受影响链路 | 验证与限制 |
| --- | --- | --- |
| 产研缺少独立读取入口 | 新增 metrics DTO、固定 SQL、独立鉴权，接入 Go 路由和配置 | 真实 HTTP、错误处理、鉴权及 token 权限隔离 |
| 收入可能漏算注销付款或混币 | 两张支付表 UNION ALL，UTC 分日及币种总计、日零补齐 | PostgreSQL 验证注销 SET NULL、重放冲突、两个来源、USD/JPY、整数溢出 |
| 首次与活动需要独立定义 | 固定里程碑人数与 MCP/任务并集、门槛去重 | PostgreSQL 验证三个窗口、重复使用、失败任务、门槛去重及采集起点 |
| 取数可能污染或泄露业务数据 | 只读一致快照事务、固定投影、no-store、固定错误日志 | 全表读取前后快照比对、字段白名单与敏感哨兵、实际锁等待超时 |
| 入口和文档产物需验证 | Worker 代理回归及内部 Markdown 隔离检查 | Worker 上游响应采用模拟，真实生产链路和生产采集情况留待部署与验收 |

专用测试初次运行受到沙箱 socket 权限限制，授权后重跑。随后真实数据库定位测试样本中同一 SQL 参数用于 text/varchar 列的类型推导冲突，已显式标注类型并重跑。该修正发生在测试样本。完整最终命令与结果在交付前补记。

### 最终本地验证记录

验证日期为 2026-12-01，工具链为 Go 1.25.0、Node 22.18.0、PostgreSQL 16.15。环境变量 `TEST_DATABASE_URL` 指向本卡 `/tmp/c69122ed-metrics/socket` 的独立临时实例。逐个真实数据库用例复用生产迁移，在独立 schema 中验收。重测试和构建串行，启动前记录 load 和 MemAvailable，后端全量回归耗时约 14 分钟。

功能提交为 `162d0cdbe564ea3ec1eee9c0aa84e998a53645f5`，提交信息含本卡 ID。提交前逐项自审身份入口、固定投影、SQL 时间条件、退款与毛额语义、账号注销、事务与失败路径。最终专用测试补强了窗口结束点、未知采集起点、180 天保留字段和配置模板。

| 命令 | 实际结果 | 证据文件 |
| --- | --- | --- |
| `go test -race -timeout 20m -p 1 -count=1 -json ./...` | 退出 0，4063 PASS、0 FAIL、10 SKIP，server 包 829.855 秒 | `go-full-race.json` |
| `go test -race ./internal/server ./internal/config -run '^TestMetrics' -count=1 -json` | 最终补强后退出 0，12 PASS、0 FAIL、0 SKIP | `metrics-final.json` |
| 全量测试中的 `TestAllSQLPrepares` | 926 条真实 PostgreSQL PREPARE 子项通过 | `go-full-race.json` |
| `go vet ./...` | 退出 0，无诊断输出 | `go-vet.log` |
| `go build ./...` | 退出 0，无诊断输出 | `go-build.log` |
| `npm test` | 退出 0，包含 SPA/Worker 类型检查、代理、文档中心及全部 npm 主测试链 | `npm-test.log` |
| `npm run build` | 退出 0，Vite 8.00 秒，20 个 KaTeX 字体，已有大 chunk 提示 | `spa-build.log` |
| `wrangler deploy --dry-run --outdir /tmp/c69122ed-metrics/worker --metafile /tmp/c69122ed-metrics/evidence/worker-meta.json` | 退出 0，末行 `--dry-run: exiting now.` | `worker-build.log` |
| `python3 scripts/check_deployment_security.py` | 15 项通过 | `deployment-security.log` |
| 公开资源及产物隔离 | 扫描 148 文件，文档路径、卡号及独有标题命中 0，Worker 内部文档输入 0 | `artifact-isolation.json` |
| `git diff --check` | 退出 0 | 提交前与最终状态均检查 |

表中 Go 命令从 backend 目录执行。原始日志统一保存在 `/tmp/c69122ed-metrics/evidence/`。完整 race 回归验证了所有生产实现，随后只补充测试断言与配置模板测试，最终专用 race 和 vet/build 已再次执行。npm 首次运行在 MCP 文档示例子进程处受到沙箱 EPERM 限制，授权后完整重跑退出 0。

全量 Go 的 10 个跳过项为既有可选测试，涉及实时付费 Agent、外部翻译服务、上游 wire 合约、人工审核归档目录、独立 Chromium 套件及前端 Koi 请求契约。具体名称为 TestAgentWireAuthenticatedCallbackAndMCP、TestAgentEmptyFolderLive、TestAgentIntentLiveHost、TestAgentFolderMergeLive、TestCuratedAgentRepositories、TestAgentConversationLive、TestAnthropicAnnouncementTranslatorLive、TestFeatureGateBrowserHTTP、TestKoiImportRequestContract、TestWritingAgentLive。Koi 请求契约已在完整 npm 主测试链中执行。上述跳过项保持未验证状态。

真实数据库验证涵盖计数、边界、唯一约束、删除、只读和锁超时。Worker 代理使用模拟上游响应，支付与 Agent 相关回归使用测试服务。生产流量、真实支付对账、真实事件采集及线上完整链路由部署与验收阶段执行。


附加 Caddy 运行时脱敏检查受到本机环境阻塞。`python3 scripts/check_caddy_security.py` 初次无法访问 Docker socket，授权后因本机缺少 `caddy:2-alpine` 镜像而超时。显式拉取镜像也遇到 registry 连接超时，官方 GitHub 二进制备用下载未完成，运行时脱敏检查保持未验证。现有 Caddy 配置没有功能改动，已有部署安全测试 15 项通过。此项与上游最终 HEAD 复审证据缺口均需在交接中保留。

专用 PostgreSQL 完成验证后已停止，数据目录及证据文件保留。第二个提交自审了 Worker 代理在四条 metrics 路径上的成功及 400/401/429/503 响应，确认转发凭证、窗口、no-store 与 Retry-After，并核对本文口径和实际字段、测试数量及剩余限制。
