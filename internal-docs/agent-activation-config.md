# 配置首次快照与同步授权事件

本卡为 `74a62e82-3ea0-4489-93b4-ee471090870e`。开发基线为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`，已包含 A 的 PR #9。A 的独立 PASS 对应 `953e128894fe479151d9b371d59eac10afb496ee`，合并后的共用迁移与 writer 内容一致。按卡面 2026-11-29 08:12 的独立开发更正实施。

功能与测试提交为 `7bf84b14f82aeea31aa3ba17bcbee4a6f72f0fed`。该提交自审已核对事务出口、共用 writer、固定事件、免费权限和配额、客户端调用及统计下游，未发现需要修正的阻塞问题。后续独立评审由工作流执行。

## 业务口径与实际改动

| 项目 | 根因与改动 | 上下游链路 |
| --- | --- | --- |
| 首次快照 | 已有新建与更新共用写入入口，缺少新建成功观测。在事务提交成功后的新建分支调用既有 `recordActivationMilestoneAsync`，写入 `config_first_snapshot`。更新、格式与容量拒绝、事务回滚均排除。 | `ConfigSnapshotsCard` 保存动作 → `createConfigSnapshot` → POST `/api/config-snapshots` → `configSnapshotWrite` → 业务事务提交 → milestone writer → `product_milestones`。 |
| 首次同步授权 | 已有临时授权签发缺少成功观测。`configSyncCreate` 提交授权后调用同一 writer，写入 `config_first_agent_sync`。该事件表示授权签发成功，远端下载与使用单独发生。 | 复制同步指令动作 → 解锁快照 → `createConfigSyncGrant` → POST `/api/config-snapshots/{snapshotId}/agent-sync` → session/revision/账户/限流校验 → 授权事务提交 → milestone writer。 |
| 采集起点 | A 已提供可空 `config_tracking_started_at`。新增 `0128_config_activation_tracking.sql`，仅在该列为空时写迁移执行时间。 | 迁移执行器登记完整文件名，管理端消费 meta 起点时可说明覆盖范围。已有快照及授权数据保持原有历史记录，新增事件从本版本成功操作开始采集。 |
| 幂等与隐私 | 复用 `(user_id,event_name)` 唯一约束及现有 INSERT，重复和并发保留首次时间。传入参数仅为服务端用户 ID 和固定事件枚举，时间由数据库生成。配置事件的 `client` 与 `share_source_key` 保持空值。 | 共用 writer 采用两秒独立上下文及固定错误类别日志，统计发生在业务提交之后。 |

免费账号可保存一份快照，已有合法快照的同步授权要求登录。第二份快照仍通过现有 `config_snapshot_limit` 拒绝。前端创建与更新分支、解锁和复制指令链路已逐项静态核对。

## 验证记录

本地验证使用 Go 1.25.0、PostgreSQL 16.15 和锁文件依赖。隔离数据库为 `config_activation_test`，私有 Unix socket 位于 `/tmp/74a62e82-config`，TCP 监听关闭。测试原始输出与资源快照保存在该临时目录。

| 验证 | 实际输出 | 日志 |
| --- | --- | --- |
| 本卡专用 HTTP/PostgreSQL race | 8 顶层、含子测试 27 PASS，0 FAIL，0 SKIP，测试包 13.033s | `config-race.log` |
| 配置、MCP writer、桌面授权、账户删除与容量回归 | 36 顶层、含子测试 989 PASS，0 FAIL，0 SKIP，测试包 19.848s | `related-race.log` |
| 全部迁移 race | 5 顶层、含子测试 16 PASS，0 FAIL，0 SKIP，测试包 5.807s | `migrations-race.log` |
| Go vet / build | 均 exit 0 | `go-vet.log`、`go-build.log` |
| `test:config-vault` | 密钥、归档、免费快照合并、解锁 revision、复制手势、取消流程检查通过 | `test-config-vault.log` |
| `test:mcp` / `test:docs-center` | 28 / 14 通过，均 0 失败 | `test-mcp.log`、`test-docs-center.log` |
| SPA/Worker 类型检查 | exit 0，Worker 类型文件已是最新 | `typecheck.log` |
| SPA 构建 | exit 0，Vite 6.11s，KaTeX 字体 20 个 | `build.log` |
| Worker 构建与产物隔离 | esbuild exit 0；扫描 133 个 SPA/Worker 产物、29 个 Worker 输入，内部文档命中 0、公开副本 0 | `worker-build.log`、`doc-isolation.json` |
| lint | package.json 未配置 lint 脚本；Go vet 与 gofmt/diff 检查已执行 | 仓库脚本与本卡差异 |

执行命令如下，`TEST_DATABASE_URL` 明确指向上述独立测试实例。

```sh
go test -race -p 1 -count=1 -timeout 10m ./internal/server -run '^TestConfigActivation' -v
go test -race -p 1 -count=1 -timeout 10m ./internal/server -run '^(TestConfig|TestValidConfig|TestInvalidConfig|TestMCPActivation|TestProductMilestones|TestAgentStorageAllocation|TestDesktopAuthorizationEndToEnd|TestAccountDeletion|TestAllSQLPrepares)' -v
go test -race -p 1 -count=1 -timeout 5m ./internal/migrations -v
go vet ./...
go build ./...
npm run test:config-vault
npm run test:mcp
npm run test:docs-center
npm run typecheck
npm run build
```

专用配置测试的 HTTP、事务、数据约束、锁等待和回滚均在真实实现与 PostgreSQL 上执行。相关账户删除测试中的 Stripe 状态通过仓库既有 fakeStripeCheckoutClient 模拟。本卡未调用真实外部支付或远端 Agent 服务。前端脚本属于 Node 行为与静态检查，浏览器人工、手机及生产验收尚未执行。SPA 构建仍提示部分 chunk 大于 500 kB。

专用服务端测试通过实际 HTTP 服务器与隔离 PostgreSQL 执行，覆盖如下场景。

- 免费和会员新建、重复创建、更新、删除后重新创建及多次签发，验证首次时间和数量。
- 历史快照仅更新时保持零创建事件，免费账号可签发已有快照的同步授权。
- 匿名、越权、格式、revision、session、速率、活动授权数和容量拒绝。
- 对新快照及授权 INSERT 注入延迟到 COMMIT 的约束触发器，验证事务回滚及零事件。
- 对统计 INSERT 注入错误及表锁，验证成功响应、业务行持久化、两秒超时和安全日志。
- 真实请求并发创建与并发授权，核对业务数量、每用户事件唯一性及首次时间。
- 下载、跨账户撤销、正常撤销、到期、账户删除级联，密文、名称和 token 隔离。

专用迁移测试在隔离 schema 内运行历史迁移，再升级配置采集起点，验证重复应用、其他模块起点、历史事实和业务行。

## 验收边界与回退

两秒尽力统计在进程异常退出或数据库不可用时可能漏记。首次时间表示首次成功记录的操作，迁移起点是观测下界，发布期间的服务切换可能存在空窗。

E 的 config 意图采集在本卡开发基线和提 PR 前的 main 中尚未交付。本卡已实测第二份快照的原有配额拒绝；E 的意图上报链路未实测。此处遵循卡面最新独立开发更正，E 的实现与交付归其独立卡负责。

回退本卡时移除两处成功 hook，保留采集起点、共用 schema 和已有统计事实，旧业务逻辑可继续运行。本文保存在根目录 internal-docs；实际构建产物、Worker 输入清单及 public/docs/doc 副本扫描均通过。仓库静态检索未发现 `/api/docs` 路由；文档中心静态检查通过，该项未作为浏览器验收。
