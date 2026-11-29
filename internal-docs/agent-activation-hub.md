# Hub 首次 Clone 与 Fork 开发验证记录

任务为 `d9884a54-191b-46bc-82d0-8294fc67c516`，日期为 2026-11-29，时区 Asia/Singapore。范围仅为 `hub_first_clone`、`hub_first_fork` 和 Hub 采集起点。完整需求见 `internal-docs/koinote-agent-library-activation.md`。

## 基线与依赖

开发 base 为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`，分支为 `feature/koinote-hub-clone-fo-wfe`。前驱 A 的独立 atomic PASS 对应 `953e128894fe479151d9b371d59eac10afb496ee`，PR #9 于 2026-11-29 10:42:10 合入 main。当前基线的 writer、0127 契约和需求文件与该评审版本一致。此前阻塞已解除。

开工查询 main 和开放 PR 文件列表。#10 使用 `0127_first_action_milestones.sql`，#8 修改现有 sharing 静态脚本。本卡最初在旧 base 上使用完整文件名 `0128_hub_activation_tracking.sql`，复用 A 的 writer，新增本卡专用测试。该文件名后来与 #12 冲突：当前 main `6f9da63e365db94502c169031a880b6e9d43e6fe` 已有 `0128_config_activation_tracking.sql`，两个文件编号相同、列不同。合入当前 main 后，Hub 迁移 SQL 保持不变，仅更名为 `0129_hub_activation_tracking.sql`。开放 PR 中 #10 仍带 `0127_first_action_milestones.sql`（未改），#14 无迁移，各远程分支均无 0129。迁移测试基线改为包含 0128_config，再应用 0129，并核对 `config_tracking_started_at` 不被 Hub 迁移改写。

## 根因、实际改动与受影响链路

| 项目 | 根因 | 实际改动与链路 | 验证与限制 |
| --- | --- | --- | --- |
| Clone 首次事件 | 原 Clone 只记录 requestId 级别的业务发起记录，30 天后会清理 | Hub 页面选择 zip/home/agent → 原 Clone API 校验、会话身份、公开快照、requestId → 原事务提交或合法重放 → 已登录用户异步写入 `hub_first_clone` | 专用真实 HTTP/DB 用例覆盖免费、会员、匿名、跨仓库、重放、并发和原计数。事件含义为发起被接受 |
| Fork 首次事件 | 新副本提交与已完成请求重放有不同成功出口 | Hub Fork → 原会员/仓库启用/额度/公开版本校验 → 副本提交 → `hub_first_fork`；共用重放响应函数在成功返回原副本时同样写入 | 真实 HTTP/DB 验证首次、跨用户/仓库、新 requestId、并发、旧请求重放、事务回滚和副本内容。R2 使用既有模拟 |
| 故障隔离 | 统计失败须独立于业务提交与响应 | 复用 `recordActivationMilestoneAsync`，独立两秒上下文、原唯一键与安全日志 | 注入统计异常和表锁超时，核对成功响应、业务记录与后续合法重放补记 |
| 采集起点 | A 仅写 MCP 起点，Hub 列为空 | 独立迁移只在 Hub 起点为空时置迁移时间 | 隔离 schema 实际升级与重复执行，核对其他元数据、旧业务记录和零历史回填 |
| 隐私与生命周期 | 事件只需用户、事件与首次时间 | 沿既有存储约束写入，Hub 的 client/share_source_key 均为空；用户删除沿现有级联 | 实际 PostgreSQL 检查非法枚举、额外字段、重复键及真实删除账号 HTTP |

生产代码只增加四处成功 hook。Clone 保留匿名入口；Fork 的当前会员与启用检查沿原入口执行。requestId 的归属、参数匹配、过期公开版本与事务恢复规则继续由现有代码判定。所有首次事件按 `(user_id,event_name)` 去重，跨仓库操作保留第一次写入时间。原 Clone 汇总及 Fork 副本继续服务既有页面与 API，下游激活管理统计消费新增事件和采集起点。

前端入口已追踪 `AgentPublicRepositoryPage.tsx` 与 `agentRepositorySharing.ts`。用户主动操作使用原 requestId 和快照版本，Clone 成功后才继续导出或复制提示，Fork 成功后打开副本。当前文案已有 Clone 发起语义，本卡沿用该定义。

## 实际验证

全部必要本地检查已通过。Go 1.25.0、PostgreSQL 16.15、Node 22.18.0。每项重活前读取主机 load、MemAvailable 和重任务，串行运行；执行时可用内存约 23 GiB，重任务检查为 0。本轮使用本卡私有 Unix socket 的隔离 PostgreSQL，数据库为 `hub_activation_test`，数据目录为 `/tmp/d9884a54-hub/postgres`。测试运行器按日志检查 0 SKIP。

| 检查 | 真实输出或结果 | 本机证据 |
| --- | --- | --- |
| 服务端相关 race | `ok koinote/backend/internal/server 63.870s`；101 个顶层、含子测试 1150 PASS，0 SKIP，0 FAIL | `server-race.log` |
| 全迁移包 race | `ok koinote/backend/internal/migrations 7.746s`；5 个顶层、含子测试 16 PASS，0 SKIP，0 FAIL | `migrations-race.log` |
| Go vet/build | `go vet ./...`、`go build ./...` 均 exit 0 | `go-vet.log`、`go-build.log` |
| 仓库与 sharing 回归 | `test:agent-workspace` exit 0，包括 workspace/access/sharing/retry 四个脚本 | `agent-workspace.log` |
| 文档中心 | `文档中心：14 通过，0 失败` | `docs-center.log` |
| 类型检查 | SPA 与 Worker tsc exit 0；Wrangler 类型为 up to date | `typecheck.log` |
| SPA 构建 | `built in 5.65s`，exit 0，复制 20 个字体 | `build.log` |
| Worker 本地编译 | esbuild exit 0 | `worker-build.log`、`worker-meta.json` |
| 内部文档隔离 | 133 个产物文件泄漏 0，Worker 输入图 internal-docs 0，公开源码引用 0 | `doc-isolation.json` |
| 格式与 lint | gofmt、git diff --check 通过；package.json 未配置 lint 脚本 | 工作区检查 |

表中证据均位于 `/tmp/d9884a54-hub/`。`results.json` 记录命令、退出码与墙钟耗时。首轮 8 个顶层专用测试已通过，之后新增非法已完成请求重放用例，并纳入上述最终回归。测试过程没有功能失败；数据库首次在沙箱内因 socket 权限无法启动，按工具权限流程启动后真实运行。依赖通过 lockfile 从已有 npm 缓存离线安装，389 packages，依赖文件无变更。

本卡新增 8 个 server 顶层测试和 1 个迁移顶层测试。覆盖以下实际场景。

- Clone 的免费/会员、zip/home/agent、匿名、同 requestId 并发/重放、新 requestId、跨仓库与不同用户；原计数及 30 天清理后首次事实保留。
- Fork 的正常提交、已完成重放补记、源公开版本前进后的合法旧请求、并发同请求、跨用户同 UUID、不同仓库和新请求；已发布文件复制及私有文件排除，database/R2 两种存储。
- 登录/会员/启用拒绝、非法输入、版本/公开标识过期、requestId 归属和参数冲突、撤回发布、已删除副本、额度不足及两个业务表的延迟 COMMIT 约束失败。失败后等待超过 writer 时间上界，实际查询零事实。
- 统计表触发器抛出异常，业务仍成功；日志只含固定事件与 write_failed；恢复统计后合法重放补记并保留一条业务记录。
- 统计表锁超过两秒，HTTP 在一秒客户端期限内返回；解除锁后旧写入已超时，重放可补记。
- 真实 SQL 检查非法事件及 client/share_source_key 为 23514、额外 filename 字段为 42703、重复事件为 23505；真实账号 DELETE HTTP 后用户里程碑级联删除。
- 实际迁移升级与重复 Apply，只置 Hub 起点、其他元数据完全相同、已有 Clone 记录保留且没有推测回填。

既有回归还覆盖 GitHub 同步、Fork 准备期间权限变化和并发重放恢复、原 MCP 激活、账号删除与 SQL prepare。HTTP 路由和本地 PostgreSQL 为真实实现；GitHub、R2、微信/AI 等外部服务使用仓库测试模拟设施。Node 检查覆盖原交互接线，浏览器人工、真实外部服务与生产验收尚未执行。

可复跑命令如下，`TEST_DATABASE_URL` 须指向隔离 PostgreSQL，缺失导致 Skip 不能视为通过。

```sh
cd backend
go test -race -p 1 -count=1 -timeout 20m ./internal/server -run '^(TestHubActivation|TestAgentRepository|TestPublic.*(Repository|Fork)|TestPersonal.*(Repository|Refresh)|TestSystemRepositorySync|TestAccountDeletion|TestAllSQLPrepares|TestMCPActivation)' -v
go test -race -p 1 -count=1 -timeout 5m ./internal/migrations -v
go vet ./...
go build ./...
cd ..
npm run test:agent-workspace
npm run test:docs-center
npm run typecheck
npm run build
node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=neutral --loader:.md=text --outfile=/tmp/d9884a54-hub/worker/index.mjs --metafile=/tmp/d9884a54-hub/worker-meta.json --log-level=warning
git diff --check
```

Vite 保留既有超过 500 kB 的 chunk 提示，Node MockTimers 提示 experimental，均未导致检查失败。CI 与独立评审结果另在 PR 和任务计划记录。

## 回退与剩余限制

独立回退本卡四处 hook，保留 schema、Hub 起点及已记录的历史事实。采集起点为迁移执行时间，是观测下界，迁移完成至服务切换存在发布空窗，需部署验收记录。新增事件从上线后采集，现存 Clone 业务记录用于验收原行为，迁移不推测历史首次。

事件采用现有有界尽力写入。进程退出、数据库不可用或两秒超时可能漏记，后续成功动作或合法重放可再次尝试。Fork 重放仍需满足原当前账号权限与 requestId 匹配条件。外部 GitHub/R2 使用既有模拟设施，浏览器人工、真实外部服务和生产验收由后续步骤记录。
