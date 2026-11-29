# Koinote Agent 与文档库激活事件需求评估

评估日期为 2026-11-29，时区 Asia/Singapore。登记来源卡为 `0a36730a-d2c9-48e2-b98a-0c1ddaab7256`，标题为「koinote 新增 Agent 与文档库激活事件埋点（3b，不改已有首触归因卡）」。本文件只用于内部开发与评审。

## 交付与授权

交付目标是记录用户首次完成 MCP、站内 AI 助手、Hub、配置动作，以及免费用户触达现有会员门槛的意图，并在已有管理后台查看激活人数。

每张实施卡对应一个独立 PR、独立验收与回滚。拆分卡均为顶层卡，各有 worktree 和分支。原登记卡完成需求评估后置 COMPLETED，完成含义仅为需求登记与拆分完成。后续实施、测试、PR 与生产验收分别由实施卡记录。

本次用户授权止于开发、评审与保持 OPEN 的 PR。所有后续步骤均须遵守禁止合并、自动合并、部署及生产写操作的限制。默认工作流中涉及合并与部署的动作须受本条约束。前驱代码需要合并时等待用户处理。

PR 负责人为各实施卡的开发执行 agent，沿用当前 Codex profile `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。负责人承担基线核对、每个小 commit 的自审、测试证据、唯一 PR 与返工。独立评审由「待评审」步骤执行。提交信息带各自任务 ID。

## 基线与现状

- 原始需求基线及当前工作区 HEAD 均为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`，工作分支为 `feature/koinote-agent-3b-upc`。
- 本轮通过 `git ls-remote origin refs/heads/main` 核对远端 main 为 `201df9a26308a143e8021ec341aba34a42256514`，本地 origin/main 与其一致。
- 两个基线的差异共 7 个文件，涉及 Hub 详情 noindex、Worker SEO、安全回源测试及内部文档。后端事件、会员判断、助手与配置代码在这段差异中没有变化。实施卡从开工时最新 main 建立独立分支，并在 PR 写明实际 base/head 与原始基线差异。
- 上一会话仅完成部分只读调查。开始本轮时工作区干净，当前卡无计划和代码交付。历史 SEO 报告目录 `/workspace/seo-reports/2026-11-26/koinote-audit/` 未挂载。历史流量数字沿用原需求背景，未重新测量。
- 既有 P0 卡 `4b542254-bf8a-4106-b763-216b82bbddbf`、`5f2448cd-ea52-42f8-aa1b-ad5d8b064b5e`、`4ff7da07-07a5-4184-838d-667c10661baf` 保持各自范围。本次实施只追加激活观测能力。

### 代码依据与需要订正的需求前提

| 依据 | 现状与设计影响 |
| --- | --- |
| `backend/migrations/0022_search_growth_analytics.sql` | `product_milestones` 的事件名有 CHECK，用户与事件名有唯一约束。扩展事件需要增量 schema 变更。旧迁移必须保留。 |
| `backend/internal/server/product_analytics.go` | 现有写入采用 `ON CONFLICT (user_id,event_name) DO NOTHING`，存在同步与两秒超时异步写入。浏览器事件接口当前仅接受首次导出。 |
| `backend/internal/server/mcp.go` | `Stateless: true`，`auditMCPCallWithWorkspace` 在 `result == "success"` 后记录连接。初始化、HTTP 200 或工具目录列举不能替代该成功定义。审计日志保留 180 天。 |
| `backend/internal/server/mcp_tokens.go` | 文档与仓库令牌创建共用提交路径，`requireLifetimeMember` 共用于多种功能。 |
| `backend/internal/server/agent_sessions.go`、`writing_agent.go` | 任务成功创建发生在事务提交后，外部执行与最终完成发生在后面。空会话创建不属于任务创建。 |
| `agent_approval.go`、`agent_operations.go`、`agent_reviews.go`、`document_organization_apply.go` | 批量批准、单项批准、改稿建议接受及整理落地各有事务，须覆盖真实入口并在实际变更提交后记一次。 |
| `agent_repository_engagement.go`、`agent_repository_sharing.go` | Clone 已有发起语义与 requestId 幂等，支持匿名与免费用户。Fork 要求终身会员，成功与幂等重放有不同出口。 |
| `agent_repository_cleanup.go` | Clone 业务记录只保留 30 天，无法可靠还原用户终身首次 Clone。 |
| `config_snapshots.go`、`config_sync.go` | 免费账号可保存一份快照；同步授权只要求登录。会员意图应记录第二份快照被会员配额拦截，首份与已有快照同步均属于允许操作。 |
| `MCPAccessCard.tsx`、`KoiPage.tsx`、仓库页面 | 免费账号经常在前端直接看到升级入口，相关查询被 disabled，仅靠后端 403 会漏记。 |
| `wechat_official_publish.go`、`admin.go`、`feishu_docs_sync.go` | 微信草稿与飞书同步已有会员判断，可沿真实门槛记录。 |
| `x.go`、`media_platforms.go` | 当前 X 发布使用登录与平台启用判断，未见终身会员门槛。`x` 作为合法保留枚举，当前版本实际会员拦截数应为零。平台关闭、凭据缺失与额度错误不能算会员意图。 |
| `admin.go`、`spa/src/pages/AdminPage.tsx` | 现有 `/api/admin/stats` 已要求管理员，旧漏斗是历史首次人数汇总，可在其旁增加独立激活视图。 |

MCP 与站内助手需要先取得会员资格。因此激活与 checkout 的排列用于阶段覆盖展示，不强制事件按该顺序发生，也不宣称支付是激活之后的转化。Hub 与配置的文案需反映上表中的实际免费范围。

## 稳定事件与隐私契约

每个首次事件按用户去重，允许的统计属性仅为固定 client 或 feature 枚举。用户内部 ID 是关联与去重所需字段。事件内禁止正文、标题、搜索词、文件名、文档或仓库内容、令牌原文、原始 clientInfo、URL、IP 和 User-Agent。统计失败日志仅允许固定事件名和安全的错误类别，须避免打印包含请求内容的数据库错误详情。

| 事件 | 发生条件 | 排除条件 |
| --- | --- | --- |
| `mcp_token_created` | 文档 read/write 或仓库 agent_read/agent_write 令牌创建事务成功提交 | 校验失败、配额失败、撤销/展示令牌、配置临时授权、单纯 publish scope |
| `mcp_connected` | 保留当前 MCP 审计 `result == success` 的工具调用定义 | 初始化、tools/list、HTTP 成功但工具失败、权限拒绝 |
| `mcp_first_read` | 已注册文档/仓库读取工具成功，包括 list/search/get/read 类及已明确归类的读取操作 | 按字符串前缀猜测类型、工具返回错误、计费查询或外部发布 |
| `mcp_first_write` | 已注册文档/仓库写工具成功，包括创建、追加、更新、补丁、移动和恢复等实际成功操作 | 乐观锁冲突、工具失败、仅预览、外部发布 |
| `assistant_first_task` | 用户通过站内助手入口成功创建持久任务，现有兼容入口与编辑器改稿/整理任务也须核对覆盖 | 只创建会话、余额不足、创建回滚、后台轮询；之后任务失败不抹去已创建事实 |
| `assistant_first_change_applied` | 用户明确批准后，改稿或整理实际提交成功 | 自动执行、仅生成建议、拒绝、撤销、冲突、空批准、仅外部发布 |
| `hub_first_clone` | 已登录用户的 Clone 发起请求通过现有校验并被成功记录 | 匿名请求不建立用户里程碑；无需将匿名请求改为登录；不解释为下载或安装完成 |
| `hub_first_fork` | Fork 副本事务成功提交，包括合法已完成请求的幂等返回 | 越权、过期公开版本、额度失败、回滚 |
| `config_first_snapshot` | 新配置快照首次创建提交，包括免费账号允许的首份 | 只更新已有快照、格式/容量失败、回滚 |
| `config_first_agent_sync` | 首次成功签发配置同步授权 | 仅复制 UI 文案、校验失败、限流；不解释为远端同步完成 |
| `feature_gate_hit` | 已登录免费用户主动触达既有终身会员门槛 | 页面预取/轮询、未登录或本地模式、会员请求、普通免费操作、平台关闭、额度/网络故障 |

`feature_gate_hit` 按 `(user_id, feature)` 去重，feature 固定为 `mcp / assistant / repo / config / wechat / x / feishu`。一次入口按其用户所请求能力归类，仓库页面的仓库 MCP 凭据仍归 `mcp`，配置临时同步归配置业务，不能因路径含 MCP 就计作文档 MCP。

客户端归类固定为 `codex / claude-code / opencode / openclaw / other`。仅依据 MCP 初始化的 `clientInfo.name` 经确定规则归一化。未知或缺失为 `other`。具体已知名称与大小写规则写进测试，禁止用任意包含匹配扩大识别。

MCP 无状态传输需要跨请求取得分类。允许在现有 token 行保存一个受 CHECK 约束的分类字段，并通过已认证的初始化入口更新。读取与写入该字段不能影响令牌有效性、scope、会员与 Origin 判断。只保存归一化结果。单 token 被多个客户端共享时属于尽力归类，管理文案写明「首次可识别客户端」；已有连接事件可补未知分类，首次事件时间保持原值，已有具体类别不被后续客户端覆盖。旧历史连接缺少来源时归 `other`。

成功事件沿用现有尽力记录方式，成功后使用有界上下文写入，数据库唯一约束负责重复与并发。统计写入失败不得回滚已经成功的业务或扣费，也不得让业务事务因埋点 SQL 出错而中止。不增建队列、重试系统或后台补录服务。PR 必须说明进程异常或数据库不可用可能造成漏记这一已有模式的限制。

## 最小数据变更与采集起点

A 卡交付共用存储契约及 MCP 成功链路，后续卡直接复用既有 milestone writer。新增代码优先放 `product_activation.go`，保留 `product_analytics.go` 旧写入签名和唯一约束，减少与已有首触归因 PR 的冲突。

必要的增量迁移包括以下内容，均限本需求需要。

1. 扩充 `product_milestones` 固定事件 CHECK，包含上述所有普通首次事件，保留原全部事件。增加仅用于连接分类的可空受限字段。原 `(user_id,event_name)` 唯一约束和现有调用保持兼容。
2. 新增最小 `product_feature_gate_hits` 表，只有 `user_id`、受限 `feature`、`occurred_at`，主键为用户与 feature，用户删除级联清理。对外逻辑事件名固定为 `feature_gate_hit`。独立表解决一个用户同一逻辑事件需要七个维度的问题，避免重构原里程碑唯一键和旧调用。
3. 为现有 MCP token 增加受限 client 分类字段，用于初始化与成功工具调用之间传递已归一化类别。
4. 复用 `product_analytics_meta`，增加 MCP、助手、Hub、配置、门槛五个可空采集起点列。A 只写 MCP 起点；B/C/D/E 各用自己的小迁移写对应起点。F 对空起点显示「尚未开始采集」。起点来自相应迁移时间，是观测下界，发布过程中服务切换空窗须在验收记录中说明。

目前迁移最高为 `0125_image_reference_claims.sql`，开放 PR #5 已占用 `0126_registration_attribution.sql`。实施时按最新 main 与开放 PR 分配完整唯一文件名。并行的 B/C/D/E 标记迁移只更新各自起点，互相无顺序依赖；迁移执行器按完整文件名登记并排序。不得重用或编辑已应用迁移。

本次对新增事件采用上线后采集。令牌、任务、快照可删除或清理，Clone 仅保留 30 天，MCP 审计仅保留 180 天，其现存最早记录无法保证是用户真实首次。保留既有历史里程碑，不新做推测回填。历史会员状态无法精确复原时，指标必须披露当前会员口径。

这些 schema 调整属于记录新增事件所必需的工作，A 风险级别按核心 schema 与隐私处理。新增通用事件平台、动态属性、额外配置中心或业务迁移超出范围，须另行说明成本并取得用户同意。

## 拆分与排期

六张实施卡均已创建，任务 ID 见下表。所有 PR base 为 `main`。开工前重新获取 main、核对实际依赖已获独立 PASS 且代码可用。任务状态完成不能代替前驱提交已经进入 main 的检查。前驱尚未合并时在独立卡记录阻塞，不自行合并解锁。

| 标记 | 标题 | 唯一前驱 | 建议分支 | 规模 | 风险 | 任务 ID |
| --- | --- | --- | --- | --- | --- | --- |
| A | Koinote MCP 激活事件与最小存储契约 | 无 | `feature/agent-activation-mcp` | 中，约 8–12 文件 | 高，schema/隐私与授权链路邻接 | `e5ab5d4c-593f-4cb5-9711-76943bba0a5c` |
| B | Koinote 助手首次任务与批准落地事件 | A | `feature/agent-activation-assistant` | 中，约 6–10 文件 | 高，文档写入与 credits 链路邻接 | `e0c9cba1-b891-4322-a6cf-f94dc515d4bf` |
| C | Koinote Hub 首次 Clone 与 Fork 事件 | A | `feature/agent-activation-hub` | 小至中，约 4–6 文件 | 中，事务成功与匿名访问 | `d9884a54-191b-46bc-82d0-8294fc67c516` |
| D | Koinote 配置首次快照与同步授权事件 | E | `feature/agent-activation-config` | 小至中，约 4–6 文件 | 中，加密配置与临时授权邻接 | `74a62e82-3ea0-4489-93b4-ee471090870e` |
| E | Koinote 免费用户付费能力意图事件 | A | `feature/agent-activation-gates` | 中，约 8–16 文件 | 高，权限与隐私 | `49230b15-b93b-47fd-9dbf-f2bfe997b34d` |
| F | Koinote 管理端 Agent 激活统计 | A | `feature/agent-activation-admin` | 中，约 4–7 文件 | 中，统计口径与管理员数据边界 | `c8169184-37ec-4e1e-8dc2-6e3cb72ee09d` |

规模是评审预估，文件数不作为拆卡上限。A 合入后 B/C/E/F 可在独立工作区并行。D 以 E 合入后的 main 为基线。每张依赖卡仅设置一个 `blocked_by`，并设置 `start_when_unblocked=true`。

### A 的范围与验收

范围为数据契约、MCP 令牌创建、成功连接/读写及 client 类别。共用 schema 直接服务本需求，暂未接入的模块起点为空。A PR 同时交付本文。其他模块的成功 hook、门槛触发和管理 UI 属于相应实施卡。

- 从真实 HTTP/MCP 入口验证文档及仓库 token，首次各事件只有一行，重复与并发不改首次时间，独立用户互不影响。
- 初始化只记录客户端元数据，随后成功读或写才计连接与相应读写事件。失败、拒绝、工具 IsError、版本冲突均不计成功。
- 列出所有当前工具的读/写/不计分类，使用显式表覆盖文档与仓库工具，保留原 connected 成功语义。
- 测试五类客户端、缺失/异常名称、同 token 跨请求、旧数据补属性、共享 token 的分类限制与隐私字段不落库。
- 实际 PostgreSQL 验证新老调用兼容、唯一键、非法枚举拒绝、删用户级联以及应用回退后旧 writer 仍可写入。

### B 的范围与验收

范围为站内助手创建任务与用户批准落地两个阶段，覆盖当前 `agentTaskCreate`、`writingTaskCreate` 及编辑器改稿/整理实际异步创建路径。开发须从页面调用核对仍在使用的兼容入口。仅调整成功后的观测 hook，计费、credits 预留、审批和文档版本控制沿用原逻辑。

- 成功创建任务记一次；外部执行后续失败仍保留创建事实。余额不足、提交失败、空会话不记。
- 覆盖旧写作 apply、单项操作批准、批量批准、review 建议接受和整理 apply 的实际成功路径，统一按用户首次记一次。
- 批准至少一项真实改动且提交成功才记落地。自动模式、拒绝、取消、undo、零变更、冲突与事务回滚不记。
- 同一请求重试与已完成状态重放不新增事件。真实数据库核对文档版本、任务状态、credits 前后变化与原逻辑一致；外部 AI 可模拟并标明。

### C 的范围与验收

范围仅为 Hub Clone 发起与 Fork 成功的用户首次事件。文件集中于 `agent_repository_engagement.go`、`agent_repository_sharing.go` 和专用测试。

- 登录免费账号、会员各走 Clone，成功发起记一次；重复 requestId 与不同仓库操作均不重复用户事件。
- 匿名 Clone 保持成功且无用户里程碑，现有汇总计数按原规则变化。
- Fork 正常提交与已完成重放均可保证该用户事件已记录；过期版本、额度失败、失败回滚不计。
- 只记录 user/event/time。新表与旧业务表的清理互不冒充历史完整性。

### D 的范围与验收

范围仅为快照新建提交和配置同步授权签发提交。文件集中于 `config_snapshots.go`、`config_sync.go` 和专用测试。

- 免费账号首份与会员新建都记首次快照，更新已有快照不补造创建事件，失败不记。
- 首次签发授权记一次，后续有效签发仍只有一行；过期 revision、越权、session 失效、限流不记。
- 免费账号仍能同步已有合法快照，第二份快照按现有会员限制处理，E 的 config 意图记录通过回归。
- 实际数据库核对授权撤销、过期与账户隔离；密文 envelope、名称、文件清单、token 均不进入统计。

### E 的范围与验收

范围为已有会员门槛的后端观察与前端明确操作。共用 `requireLifetimeMember` 内按已匹配的具体路由归类，只在实际会员拒绝分支记录；额外覆盖配置第二份的 `config_snapshot_limit`。无匹配的门槛不强归到某一枚举。

前端升级链接或被拦截动作通过精简 `activationGateAnalytics.ts` 调用登录受保护的 `POST /api/analytics/feature-gates`，复用 `apiJson` 和现有会话/同源防护，仅接收固定 feature。该专用意图入口保持原 `/api/analytics/events` 的首次导出契约。上报来自用户操作，不能由渲染、预取或定时轮询触发。每次允许写入前重读用户身份与免费状态，固定类型 DTO 和枚举拒绝额外内容。沿用现有 rate limiter 与有界请求体。

- 免费账号点击 MCP、站内助手、仓库、配置超额、微信、飞书实际付费入口，分别只产生一行；前端拦截和后端拒绝同时发生也只一行。
- `x` 保留枚举，当前无会员门槛，实际 X 发布/设置操作不制造门槛事件；客户端上报须按当前支持的门槛校验，不能凭枚举合法就把免费功能算为拦截。
- 未登录、本地模式与会员请求、后台预取/轮询、平台开关关闭、网络/额度错误均不记。浏览器可伪造主动点击的真实性，统计仅代表已登录免费账号上报的意图，不能作为授权或付费真值。
- 拒绝额外 userId、title、content、query、filename、token 等字段，服务端取用户 ID；真实数据库验证枚举约束、同用户各 feature 独立幂等及跨用户隔离。
- 门槛提示、升级跳转与键盘点击正常，上报失败不阻塞原交互。前端路径与后端路由映射逐项记录。

### F 的范围与验收

范围为已有管理员统计接口与页面的激活视图。旧 Funnel/Retention 字段与原归因统计继续按各自契约工作。新字段集中为 `activation`，时间窗口使用 `activationDays=7|28|90`，默认 28，非法值返回 400。复用 `apiJson` 新建精简统计访问模块，避免改 `spa/src/api.ts` 的注册归因相关部分；新增面板及四语文案复用现有独立 i18n 模块形式。

- 所有新普通事件、七类 feature 和五类 client 均可查看人数。未采集模块显示尚未开始，已采集但无人发生显示 0，查询失败显示错误与重试。
- 每次响应固定一个 UTC `asOf`，范围为 `[asOf - N 天, asOf)`。事件人数按首次发生时间落窗统计，每事件按用户去重；feature 每枚举各算用户数，总人数用并集，不能将七列相加。
- 激活阶段另给注册 cohort 覆盖人数，cohort 为窗口内注册用户，后续阶段仅计注册后至 asOf 的首次事件；`mcp_connected OR assistant_first_task` 用用户并集。checkout_started 与 checkout_completed 分列，覆盖阶段不要求 checkout 在激活之后发生。
- 返回窗口起止、cohort 分母、各模块采集起点。采集起点晚于窗口开始时提示历史覆盖不足。已有 `mcp_connected` 使用既有可用历史，client 新分类单独标明起点与 unknown。
- 固定时间测试 7/28/90 的边界、窗口外首次而窗口内重复、同用户两种激活、零分母、付款早于激活及未满观察期。管理员才能读取；返回值只包含聚合枚举/人数/时间，不返回用户清单或内容字段。
- 保留原写作发布漏斗，相关文案明确「首次」「发起 Clone」「签发同步授权」和采集覆盖，四语含义一致。
- F 依赖 A 的完整数据契约即可独立验收；B/C/D/E 尚未上线时用空起点表示未采集，使用真实 PostgreSQL 测试数据验证各聚合场景。生产数据完整性另在各模块获授权上线后核对。

## 上线后观察口径

以下可从稳定事件和现有支付/用户数据计算，本次不新增定时任务或营销系统。

- 注册后 30 天激活会员比例，使用已经满 30 天观察期的注册 cohort，分子为注册后 30 天内有 MCP 成功连接或助手任务的会员，分母为同 cohort 会员。只能取得当前会员状态时标题明确写「当前会员」，不宣称注册当时或第 30 天会员身份。
- 会员意图后 7/30 天付费转化，按 feature 的首次意图建 cohort，只使用已满观察期且起点覆盖完整的用户。支付事件须晚于意图且在观察窗内，按用户去重。分母为有该 feature 意图的免费用户事实；同用户不同 feature 可进入多个独立 cohort。
- client 连接人数按连接事件中已保存的归一化类别计数，每用户仅一个分类。历史未知归 other，结果带分类起点与尽力归类说明。

可选的注册后 7/14 天文档数达到 10 篇，以及当周 MCP/助手活跃用户指标，本次暂不实现。它们需要另行确定删除文档、重复活跃与审计保留窗口的口径。必需的首次事件人数和激活视图完整交付。

## 分支、冲突与回滚

A 增量 schema 一次登记完整本需求事件契约，B/C/D/E 仅增加本模块 hook 与采集起点。后续卡优先复用现有 writer，各自测试文件采用模块专名。本文由 A PR 提交，各卡验证记录写 `internal-docs/agent-activation-<模块>.md`，避免并行编辑同一需求文件。

| 冲突面 | 顺序或约定 |
| --- | --- |
| A 与 E 的 `mcp_tokens.go`、可能的 `mcp.go` | A 先合并，E 基于含 A 的 main。E 只改门槛观察，A 成功与分类逻辑要回归。 |
| E 与 D 的 `config_snapshots.go` | E 先合并，D 基于含 E 的 main。D 只增加成功事件 hook。 |
| B 的助手文件、C 的 Hub 文件、F 的 admin 文件 | 在 A 后各自修改独立文件。E 的助手/Hub后端门槛主要在共用判断层归类，避免侵入这些成功 hook 文件。 |
| 各模块迁移 | 每卡独立新文件，A 提供 schema；B/C/D/E 只置自己的起点字段。完整文件名必须唯一，开工和提 PR 前再次核对。 |
| 开放 PR #5 `c0254a335b882fc97bdbcde6b8e0194d05e4f911` | 修改 `product_analytics.go`、`spa/src/api.ts`、`package.json` 与 0126 迁移。计划利用既有 writer、`apiJson` 和新专用模块避免重叠。若确需改同一文件，必须以 #5 先合并后的 main 为基线并重新安排单前驱；不得覆盖其首触字段。 |
| 开放 PR #7 | 修改四语主字典、定价及 SEO。F 使用独立激活文案模块，E 复用现有提示；若新增主字典修改，顺序为 #7 先合并，再开始该冲突部分。 |
| 开放 PR #8 | 修改 `AppShell.tsx`、`agentWorkspace.ts`、Hub 目录与现有 sharing 检查脚本。E 在具体能力组件/详情入口处理点击，C 用专用 Go 测试，避免重叠。若确需改同一文件，以 #8 先合并后的 main 为基线。 |

若开发实际出现新增共享文件，先更新冲突面与单前驱安排，再编辑。不得为了并行重构现有框架。代码审查关注业务行为与验收，不以文件数限制工作。

各卡可独立回退其观测或展示代码。增量表、列和已有事实保留以兼容旧二进制，回滚过程不清除统计数据。A 的代码回退仍保留已发布 schema 供后续消费者使用，旧 `ON CONFLICT (user_id,event_name)` writer 应继续有效。未来若要删除表列或历史事实，需单独评估数据影响和授权。本轮只交付回滚设计。

## 验证要求与当前结果

每张实施卡关闭前逐项记录根因、实际改动、上游调用、共用逻辑、下游统计、交互文案、真实验证结果和剩余限制。

- 实际数据库验证必须使用隔离 PostgreSQL 和真实路由/业务实现，覆盖并发幂等、事务失败不记、约束、账户删除、跨用户隔离、统计边界。仓库 `newGCTestPool` 在缺少 `TEST_DATABASE_URL` 时会 Skip，Skip 不算数据库通过。CI 现有 `go test -race -timeout 20m ./...` 与防 Skip 检查可复用。
- AI、GitHub、对象存储与支付外部依赖可使用现有模拟设施，逐项注明模拟边界。验收不得触发真实扣费或对用户文档写入。
- 按改动运行现有 `test:mcp`、`test:agent-review`、`test:agent-workspace`、`test:config-vault`、`test:growth-ui`、`test:docs-center`、`test:i18n` 及需要的定向用例。新增回归必须验证实际行为，纯源码字符串断言只能算静态检查。
- 使用已存在的 `typecheck`、`build`、Go vet 与相关 Go 测试。`package.json` 当前没有 lint 脚本，按未配置记录。重测试和构建串行，执行前检查 load、MemAvailable、正在运行的重任务。内存不足 2 GiB 或已有重活就等待并说明，全局最多 4 会话，禁止子 agent 或后台 AI 绕限。
- 内部文档固定在仓库根 `internal-docs/`，禁止复制到 docs/doc/public，禁止被 SPA/Worker import、glob、静态复制、API docs、sitemap、llms 或文档 bundle 引入。当前 Vite root 是 spa，publicDir 是根 public，Worker 只有显式 CHANGELOG Markdown 导入。实施后的构建产物也需扫描验证。

本轮只做需求评估与编排。已完成仓库入口静态核对、前次会话核对、远端 main 和开放 PR 文件清单读取。尚未运行功能测试、实际数据库测试、外部服务模拟或生产验收，也未构建应用。需求说明与未来测试方案不构成实现已验证。

## 编排登记结果

六卡均创建在开发中步骤 `ce7108c3-7888-4c98-9347-512e71ef0989`，独立新工作区、main 基线，没有 parent_id。B/C/E/F 各设置 A 为唯一 blocked_by，D 仅设置 E，五张依赖卡均配置 start_when_unblocked=true 与延后启动。A 已通过工作流移入开发中，返回 applied；随后的会话读取尚无会话，实际执行等待工作流调度。当前登记卡仅作评估记录并转入已完成列。

最终静态核对已完成。六个任务 ID 与 11 项事件契约完整；`node scripts/_check_docs_center.mjs` 输出「文档中心：14 通过，0 失败」；`git diff --no-index --check /dev/null internal-docs/koinote-agent-library-activation.md` 通过。worker、spa/src、public 均无本需求文件引用，Vite publicDir 为 public。应用构建产物、实际数据库、外部服务与生产尚未验证。本工作区变更仅为本内部文档，尚未提交，将由 A 随功能 PR 交付。
