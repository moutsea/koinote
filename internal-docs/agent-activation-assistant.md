# 助手首次任务与批准落地事件

本卡为 `e0c9cba1-b891-4322-a6cf-f94dc515d4bf`，记录日期为 2026-11-29，时区 Asia/Singapore。授权范围为开发、独立评审及唯一 OPEN PR，合并与部署由部署与验收环节执行。

## 基线与前驱

本轮开发基线为 `79c37c0c35236fd576214e576abf5f8cc7d5bed2`，分支为 `feature/koinote-dfs`。原工作区干净，从 `863c86c99f79e556b36e53049658edabbbe67280` 快进到上述 main。

A 的正式独立评审为 atomic PASS，评审 HEAD 为 `953e128894fe479151d9b371d59eac10afb496ee`。GitHub 实际返回 PR #9 于 2026-11-29 02:42:10 UTC 合并，合并提交为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`。本轮以祖先检查确认该合并提交已在开发基线中，并读取已合入的需求、事件常量、writer 与 0127 schema。

main 已有 `0128_config_activation_tracking.sql`。开放 PR #11 使用 `0129_hub_activation_tracking.sql`，本卡使用完整文件名 `0129_assistant_activation_tracking.sql`，迁移执行器按完整文件名登记。开放 PR #10、#11 与本卡实际修改的文件集合无交集。开发期间本卡仅当前会话处于 RUNNING，其余两个历史会话均为 CANCELLED。

## 根因与实际改动

共用 schema 已允许两个助手事件，业务成功出口尚未调用 writer。仅凭 HTTP 成功响应无法区别幂等重放、自动执行、零变更及真实用户批准。修复使用现有事务结果与操作快照，在成功提交之后记录首次事实。

| 问题 | 实际改动 | 受影响链路与判断 |
| --- | --- | --- |
| 持久任务缺少首次观测 | 会话任务与旧写作任务在创建事务提交后调用 `recordActivationMilestoneAsync` | `assistant_first_task` 发生在 worker 唤醒前，后续远端执行失败仍保留事实。创建回滚和余额不足直接走原错误出口 |
| 兼容整理任务预留 credits 晚于任务插入 | 在任务持久化、credits 预留及 reservation 关联成功后，启动生成前记录 | `documentOrganizationCreate` 只有存在实际生成 prompts 才记录。空预览、预留失败、关联失败均排除 |
| 用户批准与自动执行共用变更逻辑 | 在 HTTP 单项和批量批准的提交出口调用观测，以 `assistantOperationChanged` 检查实际效果 | 仅新提交的 `approval=user` 操作参与。批量至少一项变化才记。自动执行、拒绝、取消、undo 和成功重放不触发新写入 |
| 原文相同也可能有成功回执 | 旧写作与 review 单项/全部接受比较真实提交前后文档 revision | 标题、正文或其他实际文档更新产生事件，零变更回执排除。hook 位于提交之后、后续结果加载之前 |
| 整理完成状态可能只更新采集标记 | 比较选中文档的目录、标签和完整目录顺序，结合实际创建/移除文件夹记录 | `organized_at` 单独变化、序号归一化且相对顺序相同、全量跳过、冲突、回滚均排除。实际重新排序可独立产生首次落地 |
| 助手模块采集下界为空 | 独立四行迁移仅在空值时写 `assistant_tracking_started_at` | 复用 A 的可空 meta 列，重复应用保留时间。历史任务与历史里程碑继续保留 |

操作分类覆盖文档创建、标题/正文更新、移动与排序、移入回收站、文件夹创建/删除、封面和 GEO 内容。封面比较封面配置，GEO 比较用户可见文本、摘要、主题、关键词及启用状态，避免把生成时间或文档无关 revision 变化计入落地。外部发布使用独立的 publication 入口。

## 页面、兼容路径与下游

- 当前底部 `AgentBottomPanel` 通过 `sendAgentMessage` 请求 `POST /api/agent/sessions/{sessionId}/tasks`。整理入口也由该面板发起会话任务。
- `LiveEditor` 挂载 `ArticleAgentPanel`，先调用 `/api/documents/{docId}/koi-session` 取得文章绑定会话，再使用相同会话任务入口。仅打开面板或创建空会话不构成任务。
- 两个面板通过 `actOnAgentOperation` 和 `actOnAgentOperationBatch` 批准、拒绝及撤销。服务端分别进入 `agentOperationAction`、`agentOperationBatchAction`。现有储存锁、权限、额度、版本及任务状态检查决定能否提交。
- `POST /api/writing-agent/tasks` 继续支持旧客户端创建任务。底部面板仍通过 `applyWritingTask` 处理历史 proposal，旧 `WritingAgentPanel` 也保留相同客户端封装。成功创建和成功 apply 的兼容入口均覆盖。
- 旧 review 创建和估价路由已转入 `retiredAgentReview`，返回 410。历史 review 的单项接受、全部接受和拒绝路由仍可使用，覆盖其中两个实际写入出口。`AgentReviewPanel` 已由文章面板接替。
- `document-organizations` 创建/apply/undo 的兼容 HTTP 路由和 `AIOrganizerDialog` 客户端封装仍保留。当前编辑器整理走底部面板，兼容请求也有独立数据库测试。
- 下游管理员激活统计从共用里程碑与 `assistant_tracking_started_at` 读取首次人数和覆盖起点。新事件复用既有 `(user_id,event_name)` 唯一键及用户删除级联。

本卡沿用现有交互文案及批准动作，服务端观测无需额外用户操作。成功回执、冲突提示、任务状态、credits 预留与结算使用原业务实现。内部文档只存放于根 `internal-docs/`。

## 幂等、隐私与失败边界

事件仅写入内部用户 ID、固定事件名与时间。`client`、`share_source_key` 保持空值。调用点不传递提示词、正文、标题、文档 ID、路径、文件名、令牌或外部发布地址。

writer 使用独立后台上下文，超时为两秒，并复用 `insertProductMilestone` 的 `ON CONFLICT DO NOTHING`。统计 SQL 在业务事务提交后执行。失败日志只包含固定事件名和 `write_failed`。数据库锁等待和异常不会影响已经提交的任务、文档或 credits。

首次时间由成功插入时的数据库时间产生。进程退出、数据库故障、超时及迁移到服务切换间的发布空窗可能漏记。成功重放复用业务回执，已有事件的首次时间稳定。缺少历史事实的旧回执重放继续缺少该事实，符合上线后观测与不推测回填的要求。

## 验证方法与边界

专用用例使用 `httptest.NewServer(app.Routes())`、真实 HTTP 请求、会话 cookie 和本卡隔离 PostgreSQL `assistant_activation_test`，监听目录为 `/tmp/e0c9cba1-assistant`。任务、文档、credits、回执、约束、触发器、事务与迁移均由实际数据库执行。

旧写作 proposal 与历史 review 使用现有测试夹具生成待批准状态。写作失败场景调用真实结算函数注入远端失败结果。整理 AI 使用本地 HTTP 模拟 provider，分别返回成功和 401。外部 publication 使用现有模拟 transport 验证发布与计费。真实 AI 与发布平台、浏览器人工、手机交互和生产验收仍待相应验收环节。

测试采用延迟约束触发器模拟 COMMIT 失败，覆盖任务创建、文档批准及整理创建/批准，核对真实回滚。统计异常触发器使用带敏感标记的错误字符串，验证安全日志。真实表锁持续超过两秒，验证 writer 超时和业务响应隔离。

初次执行曾受沙箱 socket 权限限制，调整为批准的沙箱外测试。首轮创建用例曾误用 HTTP DTO 中省略的内部 UserID，已改为从数据库读取任务后执行失败结算。以上失败记录保存在日志目录，最终结果以修正后的完整验证为准。

## 回滚

回滚本卡新增的成功 hook 与效果判断即可停止助手观测。部署回退应保留 0127 共用 schema、0129 已登记迁移、采集起点及历史事实，使旧二进制和其他模块继续使用共同契约。此处交付回滚方案，实际生产回退由部署与验收环节执行。

## 首次开发真实验证结果

日志目录为 `/tmp/e0c9cba1-assistant/`。每个重任务执行前记录 load、MemAvailable 和正在运行的重任务，全部串行。执行期间可用内存约 23–24 GiB。专用回归使用 `GOMAXPROCS=4` 和 `-p 1`。

| 验证 | 实际命令或证据 | 结果 |
| --- | --- | --- |
| 助手及相邻业务真实 PostgreSQL/HTTP race | `go test -race -p 1 -count=1 -timeout 20m ./internal/server -run '^(TestAssistantActivation\|TestWritingTask\|TestWritingCallback\|TestAgentSession\|TestAgentPermission\|TestAgentAssist\|TestAgentApproval\|TestAgentPublication\|TestAgentReview\|TestAgentArticle\|TestAgentGeo\|TestAgentCover\|TestAgentFolder\|TestOrganization\|TestAllSQLPrepares\|TestProductMilestones\|TestAdminActivation)' -skip Live -v`，`related.log` | `ok koinote/backend/internal/server 176.460s`，134 个顶层、含子测试 1352 PASS，0 SKIP、0 FAIL。需真实外部凭据的 Live 用例明确排除 |
| 实际迁移与历史升级 | `go test -race -p 1 -count=1 -timeout 5m ./internal/migrations -v`，`migrations.log` | `ok koinote/backend/internal/migrations 7.434s`，6 个顶层、含子测试 17 PASS，0 SKIP、0 FAIL |
| 后端静态与编译 | `go vet ./...`、`go build ./...` | 两项 exit 0，日志 `vet.log`、`go-build.log` |
| review/organizer 前端定向 | `npm run test:agent-review`、`npm run test:ai-organizer` | 全部 exit 0，包含建议锚点、整理预览、标签、排序、排除与恢复检查 |
| 浏览器脚本 | `npm run test:writing-agent-ui`、`npm run test:agent-bottom-panel-ui` | 两项 exit 0，采用现有 Chromium 独立临时 profile，验证重试、批准、撤销、冲突、历史回执、键盘与窄屏等交互。界面使用脚本内模拟 API，数据库验收证据来自上述后端回归 |
| 结果文案与公开文档检查 | `npm run test:agent-task-result`、`npm run test:docs-center` | 两项 exit 0，结果状态/撤销/多语言检查通过，文档中心 14 通过、0 失败 |
| SPA/Worker 类型检查 | `npm run typecheck`，`typecheck.log` | exit 0，包含 SPA tsc、Wrangler 类型一致性检查和 Worker tsc。Wrangler 曾在版本查询期间等待，随后自行正常退出 |
| SPA 构建 | `npm run build`，`build.log` | exit 0，`built in 6.26s`，复制 20 个 KaTeX 字体，保留既有大 chunk 提示 |
| Worker 本地编译 | `node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=browser --loader:.md=text --external:cloudflare:* --external:node:* --outfile=/tmp/e0c9cba1-assistant/worker/index.js --metafile=/tmp/e0c9cba1-assistant/worker-meta.json` | exit 0，产物约 1.6 MB，`worker-build.log` |
| 内部文档隔离 | `doc-isolation.json`、`worker-meta.json`，公开源码引用搜索 | 扫描 134 个新构建产物，内部文档路径、文件名、卡号与标题命中 0，Worker 输入图中 internal-docs 为 0，SPA index 与 20 个字体齐全 |
| 格式与 lint | `gofmt`、`git diff --check`、package.json 脚本核对 | Go 格式与 diff 检查通过，lint 脚本未配置 |

本卡专用测试覆盖三种任务入口、空会话、余额不足、任务提交回滚、后续失败保留事实、用户批准和自动模式、零变更、拒绝/取消/undo、单项及批量成功重放、并发重放、跨用户、旧 review、目录/标签/排序、整理生成失败、纯外部发布排除、credits/revision、非法事件属性、隐私内容和用户删除级联。首次 race 定向执行为 12 个顶层、59 个含子测试 PASS，后续加入纯外部发布排除后随 134 个顶层回归统一通过。

本轮实施与本地验证已完成。线上部署、真实外部服务及生产落库验收由后续独立环节执行。异步尽力采集的漏记边界与发布空窗继续适用。


## 首次评审返工

2026-11-29 首次独立评审在 `c5522c5f8069629e0793fc43540c8ab07b357b09` 发现一项 P1。同目录已处于末尾的文档再次获准移到末尾时，既有移动 SQL 将 `sort_order` 从 1 增到 2。原 `assistantOperationChanged` 据此写入首次落地，尽管实际目录、正文和相对顺序相同。唯一键随后固定该错误首次时间，管理员首次落地人数受到影响。

受影响链路为底部助手的单项与批量批准、`applyAgentOperationTx`、提交后的 `assistantOperationChanged`、共用首次事件 writer 及管理员聚合。修复在原移动 SQL 中读取目标目录当前末项，使用 `documentsList` 的逆序规则，既取得原有末尾序号，也取得文档是否真实换位。执行结果通过仅驻留本次请求内存的 `moveReordered` 传给提交后判断，目录变化或真实换位才记录事件。

移动后的序号、revision、回执与撤销继续使用原有业务结果。历史成功重放走现有早返回，批量仅检查本次实际执行的操作。新增回归通过真实 HTTP 单项及批量入口分别覆盖原位移动、同目录重排、跨目录移动，并核对完整目录顺序、标题正文、revision、credits 和重放时的首次时间。

### 返工验证证据

本轮日志独立保存在 `/tmp/e0c9cba1-rework/`，测试使用同一卡的隔离 PostgreSQL。所有重任务按主机资源检查串行执行。

| 检查 | 实际结果与证据 |
| --- | --- |
| 修前红灯 | `go test -race -p 1 -count=1 -timeout 5m ./internal/server -run '^TestAssistantActivationMoveHTTP$' -v`，单项与批量的原位移动均报 `unexpected event assistant_first_change_applied`，4 个正例通过，exit 1。日志 `move-regression-before.log` |
| 同一测试修后绿灯 | 6 个 HTTP 场景全部通过，`ok koinote/backend/internal/server 2.631s`，exit 0。日志 `move-regression-after.log` |
| 原评审独立复现 | 原 `/tmp/e0c9cba1-review/overlay.json` 的 2 个 HTTP 场景通过，`ok koinote/backend/internal/server 1.721s`。日志 `review-noop-move.log` |
| 相关完整回归 | `related.log` 为 144 个顶层、含子测试 1377 PASS，server `176.906s`。`move-adjacent.log` 补充共用移动、批量依赖、撤销、自动执行与文章批准，为 24 个顶层、含子测试 77 PASS，server `7.902s`。合计 168 个顶层、含子测试 1454 PASS，0 SKIP、0 FAIL。命令显式排除需真实凭据的 Live 用例 |
| 实际迁移 | 6 个顶层、含子测试 17 PASS，0 SKIP、0 FAIL，`ok koinote/backend/internal/migrations 5.594s`。日志 `migrations.log` |
| 静态与构建 | `go vet ./...`、`go build ./...`、`npm run typecheck`、`npm run build`、Worker esbuild 全部 exit 0。Vite `built in 6.43s`，20 个字体，保留既有大 chunk 提示 |
| 前端六项 | `test:agent-review`、`test:ai-organizer`、`test:agent-task-result`、`test:docs-center`、`test:writing-agent-ui`、`test:agent-bottom-panel-ui` 全部 exit 0，文档中心 14 项通过 |
| 文档隔离与格式 | 134 个新构建产物的内部文档标记命中 0，Worker 输入图内部文档 0。`gofmt` 与 `git diff --check` 通过。`package.json` 未配置 lint 脚本 |

数据库、HTTP 与迁移为本地实际执行。外部 AI、发布 transport 和浏览器 API 沿用模拟，真实外部服务、人工手机交互及生产落库留待验收环节。尽力采集的两秒超时和发布空窗限制继续适用。复审覆盖基线 `79c37c0c35236fd576214e576abf5f8cc7d5bed2` 至本分支最终 HEAD 的完整需求与差异。
