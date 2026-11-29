# 免费用户付费能力意图事件

任务为 `49230b15-b93b-47fd-9dbf-f2bfe997b34d`，验证日期为 2026-11-29。开发基线为 `79c37c0c35236fd576214e576abf5f8cc7d5bed2`。前驱 A 的独立 atomic PASS 对应 `953e128894fe479151d9b371d59eac10afb496ee`，PR #9 合并提交为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`。八个交付文件在评审提交与合并提交之间的差异为空。当前基线已包含配置成功事件与管理统计。

## 改动与链路

| 问题及根因 | 实际改动与受影响链路 | 文案和交互 |
| --- | --- | --- |
| 免费账号触达会员拒绝缺少观察 | `requireLifetimeMember` 在原拒绝分支读取 ServeMux 的 `r.Pattern`，按 `featureGateRoutes` 精确归类。GitHub 凭据、导入和仓库发布独立判断会员，分别在真实拒绝处调用相同 writer。 | 业务权限、错误码和状态码沿用原实现。 |
| 免费用户常被组件提前拦截 | `activationGateAnalytics.ts` 复用 `apiJson`，只发送 `{feature}`。具体升级链接、Fork 菜单、编辑器助手与公众号草稿动作调用它。 | 保留现有升级文字、会员提示与跳转。上报 Promise 捕获失败，导航同步继续。 |
| 配置首份允许、第二份拒绝的语义不同 | 在 `config_snapshot_limit` 原分支记录 config，独立上下文与数据库连接执行统计。原业务事务仍按原路径回滚。 | `ConfigSnapshotsCard` 免费保存已有快照时会合并更新，原同步和解锁操作继续允许。 |
| 意图数据需固定维度并限制输入 | 新增 POST `/api/analytics/feature-gates`，复用登录、桌面身份与同源检查，固定 DTO，256 字节上限、未知字段及尾随 JSON 拒绝。 | 错误响应为固定信息，原 `/api/analytics/events` 继续仅接受首次导出。 |
| 多入口、并发或重复点击会重复触发 | 复用 A 的 `product_feature_gate_hits` 和 `(user_id, feature)` 主键。INSERT SELECT 再次核对当前免费身份，ON CONFLICT DO NOTHING 保持首次时间。 | 管理端沿已有聚合读取首次意图人数。浏览器可伪造点击，意图数据只供观察。 |
| 平台关闭和免费功能会混淆会员意图 | wechat 写入检查用户平台开关，feishu 检查服务配置。当前支持六个门槛，客户端 x 上报拒绝。 | X 保留数据库合法枚举，当前实际 X 操作计数为零。 |
| 首次采集需要可解释起点 | `0129_feature_gate_tracking.sql` 仅填空的 `gate_tracking_started_at`，复用 A 的列。 | 管理端据此展示采集覆盖时间，保留历史事实。 |

接口限流为每用户每分钟 60 次。共用 writer 使用已有进程内限流器，每用户每分钟最多尝试 60 次，进程全局最多 3000 次，每次独立上下文最多两秒。失败日志仅为固定 `product activation feature_gate_hit: write_failed`。统计失败、锁等待和超时不会改变原业务响应。

## 真实入口清单

后端完整匹配表位于 `backend/internal/server/feature_gate_analytics.go`。路由模板来自 `server.go`，以下按能力列出实际动作。

| feature | 后端实际会员拒绝 | 前端真实用户动作 |
| --- | --- | --- |
| mcp | 创建、修改到期时间、显示和撤销 MCP token，文档与仓库凭据均归 mcp | MCPAccessCard 升级链接，包括仓库 MCP 卡；MCPActivityPage 升级链接。 |
| assistant | 会话创建/更新/删除、权限设置、任务创建、operation 与批量 action、publication action、review 应用/忽略、旧 writing 创建/取消/应用、整理估算/创建 | KoiPage 权限区升级、SettingsPage AI 升级、LiveEditor 明确打开文章助手、EditorPage 明确启动整理、公开 GitHub Skill 页面已开放能力的升级链接。 |
| repo | GitHub 凭据保存/导入、Fork、工作区开启设置/空间分配、新建/替换/补丁/元信息/删除/恢复历史、公开分享发布 | AgentWorkspaceCard、仓库列表/详情/设置、AgentGitHubCredentialCard 的升级链接，以及公开仓库 Fork 菜单中的升级跳转。 |
| config | 新建第二份快照的 `config_snapshot_limit` | 现有 UI 免费保存会更新第一份；无虚构第二份点击入口。API 超额请求验证后端记录。 |
| wechat | 公众号凭据写入/删除/默认账号、草稿推送、封面生成、GEO 修改/生成中的会员拒绝 | WechatOfficialAccountPanel 升级、ExportMenu 草稿动作、WechatDialog 草稿受限动作。 |
| feishu | 明确连接动作的 GET oauth/start，POST 文档同步 | FeishuAccountPanel 升级、ExportMenu 同步受限动作。 |

以下路径逐项排除。

- MCP、仓库、助手、公众号和飞书的读取/预取/轮询，自动打开文章会话的 POST koi-session。
- 匿名或免费用户公开 Clone，免费首份快照、已有快照更新和同步授权。
- X 发布/设置，未知路由、文档历史等本卡固定能力范围以外的门槛。
- 飞书解绑、仓库撤销公开分享、整理 apply/undo，仅登录即可进入原处理流程。
- 未登录、本地模式、当前会员、平台关闭，以及未发生会员拒绝的网络、输入和额度失败。
- 普通定价页、账户会员推广与导航菜单，不带具体受限能力意图。

## 验证记录

本卡隔离 PostgreSQL 16 实例仅监听 `/tmp/49230b15-gates/socket`，数据库为 `gates_test`。原始输出统一保存在 `/tmp/49230b15-gates/`。以下均为本卡最终实现的实际执行结果。

| 检查 | 实际结果 | 原始日志 |
| --- | --- | --- |
| 本卡真实 HTTP/PostgreSQL race 与浏览器 | 12 顶层，59 含子测试 PASS，0 FAIL，0 SKIP，21.131s | feature-gates-final.log |
| 相关后端 race | 184 顶层，1300 含子测试 PASS，0 FAIL，0 SKIP，121.960s | related-race.log |
| 全部迁移 race | 6 顶层，17 含子测试 PASS，0 FAIL，0 SKIP，8.247s | migrations-race.log |
| Go vet / build | 均 exit 0 | go-vet.log、go-build.log |
| 八项前端定向脚本 | 全部 exit 0，涵盖 MCP、助手 review、仓库、配置、增长、会话、文档与四语 | frontend-results.json 及 test-*.log |
| SPA/Worker 类型检查 | exit 0，Wrangler 类型文件已是最新 | typecheck.log |
| SPA 构建 | exit 0，5.50s，复制 20 个 KaTeX 字体 | build.log |
| Worker 编译与文档隔离 | exit 0，135 个产物、33 个 Worker 输入，内部文档命中 0，公开副本 0 | worker-build.log、worker-meta.json、doc-isolation.json |
| 格式与语法 | git diff --check、gofmt、node --check 均通过 | 命令实际 exit 0 |
| lint | package.json 未配置 lint 脚本 | 已执行 Go vet 与现有定向检查 |

专用测试使用真实 Go 路由、HTTP 请求和 PostgreSQL，覆盖显式路由、六类首次、跨用户/并发/前后端双来源、免费身份复核、字段隐私、限流、数据库约束、用户删除级联、配置完整生命周期、免费 Clone、X 排除、错误注入与表锁超时。桌面测试使用实际 token 签发与认证逻辑。

浏览器测试由 `TestFeatureGateBrowserHTTP` 调用 `scripts/_check_feature_gates_ui.mjs`，通过独立 Chromium 临时目录加载真实组件。展示数据接口模拟，统计接口代理到同一次测试的真实 Go 服务和 PostgreSQL，测试结束后核对数据库首次行。该测试需显式设置 `WRITING_TEST_CHROMIUM`，缺少变量时会 Skip，跳过结果不能作为浏览器通过证据。

首轮数据库测试发现 SELECT 参数 text/varchar 推断冲突，已用 `$2::text` 修复。真实路由回归订正了飞书解绑、仓库分享撤销及整理 apply/undo 的登录权限。首次浏览器运行中公开仓库夹具缺少文件读取响应，已补全夹具，随后完整专用套件重跑通过。

## 边界与回退

本卡新增尽力意图观察，数据库不可用、限流、两秒超时、页面退出或进程终止可能漏记。首次时间表示首次成功记录的意图。迁移时间是观测下界，部署过程服务切换可能存在空窗。相关后端回归中的微信、飞书、支付与对象存储使用仓库既有模拟设施，实际 HTTP 与 PostgreSQL 已执行。浏览器展示数据接口模拟，真实外部服务和生产尚未验收。SPA 构建保留既有大于 500 kB chunk 提示。生产验收由部署与验收环节完成。

回退移除本卡观察 hook、前端调用及专用路由，保留共用表、采集起点和已有事实。内部记录保存在根目录 `internal-docs`，构建后需验证公开文档、SPA、Worker 与 API 文档入口的隔离。

## 执行命令与自审

下列命令在 backend 目录执行，`TEST_DATABASE_URL` 指向上述独立实例。首条还设置独立 Chromium 路径 `WRITING_TEST_CHROMIUM`，实际浏览器用例通过，0 Skip。

```sh
go test -race -p 1 -count=1 -timeout 5m ./internal/server -run '^TestFeatureGate' -v
go test -race -p 1 -count=1 -timeout 10m ./internal/server -run '^(TestMCP|TestConfig|TestAgentRepository|TestPublicAgentRepository|TestPublicRepository|TestWechat|TestFeishu|TestX|TestDesktopAuthorization|TestAllSQLPrepares|TestAccountDeletion|TestAdminActivation)' -v
go test -race -p 1 -count=1 -timeout 5m ./internal/migrations -v
go vet ./...
go build ./...
```

前端从仓库根目录依次执行 `npm run test:mcp`、`test:agent-review`、`test:agent-workspace`、`test:config-vault`、`test:growth-ui`、`test:share-session`、`test:docs-center`、`test:i18n`、`typecheck`、`build`。Worker 使用下列本地编译命令。

```sh
node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=neutral --loader:.md=text --outfile=/tmp/49230b15-gates/worker/index.mjs --metafile=/tmp/49230b15-gates/worker-meta.json --log-level=warning
```

资源检查期间 MemAvailable 为 22–23 GiB。检测到其他会话测试后等待其结束，后续重测试与构建串行，未创建子 agent。首次前端脚本因沙箱阻止 bash 子进程而失败，经获准重试完整批次通过。

自审已逐项检查权限拒绝先后、会话与桌面白名单、固定 DTO、数据库真实类型、后台读取排除、平台开关、事务隔离、费率/扣费邻接、组件真实点击与下游管理聚合。当前没有发现剩余开发阻塞。开发期间远端 main 保持本节开头的基线。

开放 PR #11 在 `agent_repository_sharing.go` 的 Fork 成功及幂等成功出口各增加一行，本卡只在该文件约第 100 行的发布会员拒绝处增加一行，两者改动区间分开。其他开放 PR 与本卡生产文件无交集。0129 的助手、Hub、门槛迁移完整文件名均唯一，沿用现有按完整文件名登记与排序的迁移机制。


## CI 回归修复与完整前端验证

初始实现提交为 `7fa30d7a4377d96defa7b7ba6159ea644b08417c`，PR #16 首轮 CI 的 web 在 `test:saver` 失败。`LiveEditor` 引入共用上报函数后，其隔离测试的 API 模拟缺少 `apiJson` 导出，esbuild 无法打包测试夹具。已补齐模拟并记录调用，增加渲染、保存和后台刷新期间上报数组始终为空的断言。真实组件、保存器、远端更新与草稿恢复链路均由原测试执行，新增统计请求在此用例中采用模拟。

本地完整前端续跑发现公众号草稿源码检查限定 `if (!member)` 分支直接弹升级提示，新增上报调用使该断言失败。已将静态检查更新为同时要求上报调用、升级提示和 return，并保留付款链接与文案校验。该项是静态检查，公众号升级链接的真实鼠标、键盘和失败导航仍以独立 Chromium 套件结果为依据。

修复后 `npm run test:saver` 与 `npm run test:wechat-official` 均 exit 0。保存屏障为 27 通过、0 失败，保存竞态、草稿恢复、生命周期、跨标签退出均通过。公众号检查为 70 通过、0 失败，封面传输为 12 通过、0 失败，草稿网关流式检查通过。

随后完整 `npm test` exit 0，包含 SPA/Worker 类型检查与全部现有前端脚本。最终原始输出为 `/tmp/49230b15-gates/npm-test-full-final.log`，保存定向输出为 `saver-fix.log`。修复只涉及两份测试脚本，上游功能、权限和用户文案沿用首个实现提交。此前 HTTP/PostgreSQL、浏览器、相关后端 race、迁移及构建结果适用于该功能实现。新 HEAD 的远端 CI 结果随 PR 与任务计划记录。


## CI 数据库扩展隔离修复

提交 `795b51a692024d364ca4bf49ff422863aba8102e` 的 CI run 46266652250 中，web、双平台 desktop 和 secrets 通过，backend 多项用例在旧迁移 0069 报 `digest(bytea, unknown)` 不存在。根因是迁移包在空库的临时 schema 中首次安装数据库级 pgcrypto，其他测试包的 public search_path 无法解析它；临时 schema 清理还会级联删除该扩展。首轮相同后端代码曾通过，说明初始调度顺序会影响复现。

在本卡临时 PostgreSQL 新建空库 `gates_migration_clean`，先执行修复前的门槛迁移测试。该测试本身 PASS，但结束后的实际查询显示 public_digest 为空、crypto_extensions 为 0，确认临时 schema 清理删除了共享扩展。此复现只读写本卡临时数据库。

修复位于已有 `backend/internal/migrations/migrations_test.go`。测试包启动时使用现有 `migrationAdvisoryLockName` 串行保护，在 public schema 预装 pgcrypto，专用连接关闭时释放锁。门槛迁移用例在清理临时 schema 后验证 public.digest 仍可调用。受影响链路为各迁移测试、旧迁移及并发执行的 server 测试初始化；生产迁移和业务实现沿用原提交。核对当时开放 PR 后，该共用测试文件无交集。

在上述空库执行一次定向 race 命令，两个包共用同一库，`-p 2 -count=3` 用于重现 CI 的跨包并发。该命令期间没有另起全量测试或构建。实际结果为 84 个顶层、315 个含子测试 PASS，0 FAIL、0 SKIP。迁移包 17.452s，server 包 80.809s，三轮浏览器各完成 12 次真实统计 HTTP 请求。测试结束数据库读回为 crypto_schema=public、shared_crypto_works=t，Go vet exit 0。日志为 `crypto-before.log`、`crypto-isolation-race.log`、`crypto-isolation-readback.log`、`go-vet-final.log`。

```sh
go test -race -p 2 -count=3 -timeout 5m ./internal/migrations ./internal/server -run '^(TestFeatureGate|TestConfigActivationTrackingMigration|TestKoiSkillStorageUpgrade|TestApplyLegacy|TestProductActivationUpgrade|TestRegistrationAttributionUpgrade|TestAccountDeletion|TestAdminActivation|TestAdminLLM|TestAdminStats|TestAgentAutomaticOperation)' -v
```

此命令设置实际 TEST_DATABASE_URL 与 WRITING_TEST_CHROMIUM。数据库与统计 HTTP 均真实执行，浏览器展示数据和外部服务继续采用前文标明的模拟。生产验收仍由后续环节执行。
