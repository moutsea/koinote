# A 卡 MCP 激活事件开发与验证记录

本卡为 `e5ab5d4c-593f-4cb5-9711-76943bba0a5c`，开发日期为 2026-11-29，时区 Asia/Singapore。PR base 为 main，工作分支为 `feature/koinote-mcp-n8u`。本次授权截止唯一 OPEN PR 与独立评审。

## 基线与依赖

本卡无前驱，Kandev 返回 blockers 为空。开工 main、本地 HEAD 均为 `201df9a26308a143e8021ec341aba34a42256514`。等待首轮 CI 时，main 合入注册归因并前移至 `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc`。最终分支已 rebase 至该提交，并按此基线完成兼容修复与重验。需求原始基线为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`，其中至开工基线的差异为 Hub noindex 与 sitemap 调整。

已逐字复制完整最终需求至 `internal-docs/koinote-agent-library-activation.md`，包含六个独立任务 ID 和依赖。源与目标 SHA-256 均为 `80a19fe10174ecd186db05d6a7d322f9d1e1d938a8a54830c227bac6ab3f4314`。

开工核对开放 PR #5、#7、#8。#5 已占用 `0126_registration_attribution.sql`，本卡使用 `0127_product_activation.sql`。本卡复用 `insertProductMilestone`，新增实现放在 `product_activation.go`。本卡改动文件与这三个 PR 的文件列表没有交集。#5 后续合入的新事件契约在本卡 0127 中保留。

## 根因、改动与链路

| 项目 | 根因 | 实际改动与受影响链路 | 验证与限制 |
| --- | --- | --- | --- |
| 事件存储 | 原 CHECK 缺少新增模块契约，开发期间 #5 另加入 share_signup | 增量迁移保留原 7 个事件、share_signup 及唯一键，加入 9 个首次事件。增加连接 client、token client、feature gate 表与五个可空起点 | 真实 PostgreSQL 升级、重复应用、原 writer、全部事件枚举与非法字段校验。采集时间为迁移执行下界 |
| MCP token 首次创建 | 共用 token 提交出口没有首次事实 | 网页/HTTP `/api/mcp/tokens` → 会员、scope、配额判断 → INSERT 与 COMMIT → 有界异步 milestone | 文档/仓库四种 scope 验证。publish scope、配置临时授权、校验/配额/事务失败排除 |
| MCP 成功读写 | 原审计只产生 connected | `/mcp` → 原认证、Origin、限流、scope 工具注册 → 业务处理 → 原 success 审计 → connected 与显式分类的 read/write | 初始化与工具列表仅沿协议返回。业务失败、越权、版本冲突保留原错误语义 |
| 客户端跨请求 | Stateless 会话无法直接在后续请求恢复初始化信息 | SDK receiving middleware 在成功 initialize 后归一化并更新 token.client。成功工具调用在独立统计路径读取类别并补 connected.client | 五类、缺失/未知名称、跨请求、历史 NULL/other 补属性与共享 token 均走真实 HTTP |
| 故障与隐私 | 统计失败可能携带数据库错误详情；埋点进入业务事务会影响提交 | 调用原 insert 方法，固定事件名与 write_failed 日志。统计上下文最多两秒，成功事件在事务外异步执行 | 故障注入验证业务仍提交且日志无敏感 DB 详情。进程退出或数据库不可用仍可能漏记 |
| 用户删除 | 新 feature 事实需要跟随用户生命周期清理 | feature 表外键使用 ON DELETE CASCADE，复用原 milestone/token 级联 | SQL 约束与真实账号删除 HTTP 路径分别验证 |

现有会员、Origin、scope、credits、版本锁及业务响应继续由原实现处理。A 没有新增页面交互或用户可见文案。后续管理页展示 client 的约定文案为「首次可识别客户端」，对应 token/用户首次成功识别的尽力归类。

## 最新 main 兼容修复

首次完成的 head `77c9f4001c4423aedccbad23c1ac4f51cd45031c` 在开工基线上通过全部五项 CI，backend 用时 19m33s。最终远端复核发现 #5 已合入。其 0126 在同一 CHECK 增加 `share_signup`，并增加分享来源键约束。A 原 0127 重建白名单时缺少这个新事件，存在分享注册事实会导致升级失败，空库升级后则会拒绝后续分享注册写入。

在新隔离库实际运行 0001–0126、插入带来源键的旧 `share_signup` 行，再执行原 0127，复现 `SQLSTATE 23514`。修复仅在 A 的 0127 白名单中保留该事件，并增强 A 迁移测试核对分享来源键、首次时间及其他旧事件。A 仍复用 main 中的原 writer，可变参数签名保持原三参数调用兼容。P0 的注册、OAuth、分享验证与原约束沿已合入代码执行。本卡额外跑其真实注册与 OAuth 回归，验证新旧采集共同工作。

修复前证据为 `/tmp/e5ab5d4c-activation/main63-upgrade-red.log`。修复后完整验证见下表。原基线测试保留为历史记录，最终验收使用 main63 前缀日志。

## 数据契约

- `product_milestones` 保留 `(user_id,event_name)` 唯一约束。新增 `client varchar(16)` 可空，仅 `mcp_connected` 允许非空。
- `mcp_tokens.client varchar(16) NOT NULL DEFAULT 'other'`。合法值为 `codex / claude-code / opencode / openclaw / other`。字段单独读写，认证 SQL 不依赖该字段。
- `product_feature_gate_hits` 仅含 `user_id / feature / occurred_at`。主键为 `(user_id,feature)`，feature 为 `mcp / assistant / repo / config / wechat / x / feishu`。A 交付存储契约，生产写入由 E 接入。
- `product_analytics_meta` 增加 `mcp_tracking_started_at`、`assistant_tracking_started_at`、`hub_tracking_started_at`、`config_tracking_started_at`、`gate_tracking_started_at`。A 仅设置 MCP，其他四项为空。
- 新增普通事件为 `mcp_token_created / mcp_first_read / mcp_first_write / assistant_first_task / assistant_first_change_applied / hub_first_clone / hub_first_fork / config_first_snapshot / config_first_agent_sync`。后续模块可复用现有 milestone writer。
- 新增事件从上线后采集，保留旧事实，迁移不推测回填新增事件。旧连接 client 为 NULL，统计消费者可按 other 展示，后续成功调用可补已知类别并保留首次时间。

客户端名称先去首尾空白并转小写，然后精确匹配。`codex` 与 `codex-mcp-client` 归 codex，`claude-code`、`opencode`、`openclaw` 各归同名类别。其他名称、版本后缀、包含已知词的任意字符串及缺失字段均归 other。初始化只保存枚举，原 clientInfo 的名称、版本及额外字段不进入统计。token 已有已知类别时保持首次类别，连接已有已知类别时同样保持。共享 token 无法区分多个真实客户端。

## 已注册工具的显式分类

47 个工具均有显式决策，注册覆盖测试会对新增未分类工具失败。各分类统一以原审计 success 为前提。

| 分类 | 工具 |
| --- | --- |
| 首次读取（22 项） | `list_documents`, `search_documents`, `get_document`, `list_document_versions`, `get_document_version`, `list_trashed_documents`, `get_document_history_settings`, `list_folders`, `get_wechat_geo_summary`, `list_document_themes`, `get_document_outline`, `get_document_context`, `compare_document_versions`, `find_text_in_document`, `list_agent_workspaces`, `get_agent_workspace`, `read_agent_workspace_file`, `get_agent_workspace_prompt`, `get_agent_workspace_storage`, `list_agent_workspace_commits`, `get_agent_workspace_commit`, `read_agent_workspace_commit_file` |
| 首次写入（21 项） | `create_document`, `append_to_document`, `update_document`, `restore_document_version`, `trash_document`, `restore_trashed_document`, `update_document_history_settings`, `create_folder`, `rename_folder`, `move_folder`, `move_document`, `batch_move_documents`, `delete_folder`, `update_document_metadata`, `apply_text_patch`, `generate_wechat_geo_summary`, `update_wechat_geo_summary`, `create_agent_workspace`, `manage_agent_workspace`, `update_agent_workspace`, `restore_agent_workspace_commit` |
| 只沿用 connected（4 项） | `list_wechat_accounts`, `get_agent_credits`, `sync_document_to_feishu`, `push_wechat_draft` |

读取包含文档内容、版本、目录、主题及仓库元数据。写入包含文档/目录/仓库变更、历史设置和已保存 GEO 摘要变更。账户列表、credits 查询、飞书同步和微信发布在成功时保留原 connected 定义。

## 验证记录

最终本地验证全部通过，以下为实际执行输出。Go 使用本机现有 1.25.0 工具链，PostgreSQL 为 16.15，Node 为 22.18.0。每个重任务前读取主机 load、MemAvailable 和进程，执行时可用内存约 21–22 GiB，未见其他重任务。所有重测试和构建串行。

| 检查 | 实际结果 | 证据 |
| --- | --- | --- |
| MCP/注册归因/配置授权/账号删除/计费邻接/SQL race 回归 | `ok koinote/backend/internal/server 79.618s`，60 个顶层测试、包含子测试共 1077 个 PASS，0 SKIP、0 FAIL | `/tmp/e5ab5d4c-activation/main63-go-related-race.log` |
| 全迁移包 race 回归 | `ok koinote/backend/internal/migrations 4.716s`，4 个顶层测试通过，0 SKIP。非法内容字段核对 SQLSTATE 42703，枚举 23514、空值 23502、重复键 23505 | `/tmp/e5ab5d4c-activation/main63-go-migrations-race.log` |
| Go vet / build | `go vet ./...`、`go build ./...` 均 exit 0 | `main63-go-vet.log`、`main63-go-build.log` |
| MCP 静态接线 | `MCP 接线：28 通过，0 失败` | `main63-test-mcp.log` |
| 仓库与配置 Node 回归 | `test:agent-workspace`、`test:config-vault` 全部 exit 0 | `main63-test-agent-workspace.log`、`main63-test-config-vault.log` |
| 原增长与文档中心检查 | `growth UI wiring checks passed`；`文档中心：14 通过，0 失败` | `main63-test-growth-ui.log`、`main63-test-docs-center.log` |
| 类型检查 | SPA/Worker tsc 通过，Wrangler 返回 `Types at worker-configuration.d.ts are up to date.` | `main63-typecheck.log` |
| SPA 构建 | `✓ built in 6.09s`、复制 20 个 KaTeX 字体，exit 0。Vite 提示部分 chunk 超过 500 kB | `main63-build.log` |
| Worker 编译 | esbuild 本地 bundle 生成成功，exit 0 | `worker-build.log`、`worker-meta.json` |
| 内部文档隔离 | 扫描 133 个产物文件，泄漏 0；Worker 输入图中 internal-docs 0；spa/src、worker、public 需求引用 0 | `doc-isolation.json` |
| 格式及 lint | gofmt 与 `git diff --check` 通过。package.json 未配置 lint 脚本 | 本卡工作区检查 |

最新 main 上另外执行 `test:share-session`，日志为 `main63-test-share-session.log`。

表中简写证据路径均位于 `/tmp/e5ab5d4c-activation/`。临时运行日志用于本机复核，长期可复跑依据是随 PR 交付的测试与下述命令。

```sh
# TEST_DATABASE_URL 指向独立测试 PostgreSQL。
cd backend
go test -race -p 1 -count=1 -timeout 20m ./internal/server -run '^(TestMCP|TestProductMilestones|TestConfigSync|TestAccountDeletion|TestAllSQLPrepares|TestShareGrowth|TestFolderLimitMCP|TestAgentGeoMCP|TestRegistration|TestEmailRegistrationAttribution|TestOAuthRegistrationAttribution)' -v
go test -race -p 1 -count=1 -timeout 5m ./internal/migrations -v
go vet ./...
go build ./...
cd ..
npm run test:mcp
npm run test:agent-workspace
npm run test:config-vault
npm run test:growth-ui
npm run test:share-session
npm run test:docs-center
npm run typecheck
npm run build
node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=neutral --loader:.md=text --outfile=/tmp/e5ab5d4c-activation/worker/index.mjs --metafile=/tmp/e5ab5d4c-activation/worker-meta.json --log-level=warning
git diff --check
```

新增 server 测试实际验证五类客户端、首次并发读写、文档/仓库创建与更新、旧 files+replaceAll 入口、HTTP 200 内的 IsError、权限/跨用户/版本冲突、配额与 token COMMIT 回滚、原初始化/工具列表语义、NULL/other 补属性与首次时间、配置临时授权排除、统计异常日志及两秒超时、账号删除级联。迁移测试实际执行历史 schema 后再升级，验证原有事件保存、完整新增枚举、七个 feature、旧 writer 与重复应用兼容。

外部服务边界按既有测试设施记录。仓库 MCP 的 database/R2 两种模式回归中的 R2 为测试 Worker，微信与 AI 请求为测试 provider。新增 A 用例自身只用实际本地 HTTP/MCP 和 PostgreSQL，不依赖真实外部服务。前端检查为 Node/静态接线，浏览器人工验收与生产验收未执行。

使用本机独立 PostgreSQL 16，数据目录 `/tmp/e5ab5d4c-activation/postgres`，仅在本卡 0700 目录提供 Unix socket，最新 main 测试库为 `activation_test_main63`，原基线库为 `activation_test`。所有新 HTTP/MCP 用例通过真实路由及实际数据库执行。迁移测试使用独立 schema，实际执行历史迁移后再升级。

初次失败用例误将空文档参数作为错误输入，现有产品允许空文档创建。已改用超长标题触发校验失败，并确认文档/仓库版本冲突用例实际返回 revision conflict。修订后的第二轮 7 个 server 顶层测试与 1 个迁移顶层测试通过，未出现 SKIP。后续新增边界用例纳入最终 race 回归。

初次 npm ci 离线执行因本卡缓存为空返回 ENOTCACHED。按 lockfile 联网安装完成，输出 `added 389 packages in 12s`。依赖文件未变更。

## 回滚与剩余限制

回退本卡 MCP hook 与分类实现时保留增量 schema 和历史事实，旧 writer 仍可使用原 ON CONFLICT 语句。回滚不删除表列和统计数据。B/C/D/E/F 按各自依赖继续独立交付。

成功事实采用现有尽力异步记录模式，服务进程异常、数据库失败或两秒超时会漏记，之后再次成功操作可再尝试。初始化分类最多等待两秒，失败仍返回原初始化结果。共享 token 的类别按首次可识别名称保存，不能恢复实际每次调用来源。采集起点来自迁移时间，发布时迁移与新服务接管之间的空窗需要上线验收另行记录。

本轮验证范围为本机隔离数据库与测试 HTTP。外部微信、AI、R2 等回归使用仓库已有模拟设施。生产验收、真实外部服务、合并与部署均待获得相应授权后由后续流程处理。
