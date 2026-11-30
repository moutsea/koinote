# 分享及渠道首次成功事件交付记录

本卡为「koinote 分享及渠道首次成功事件」，卡号 `b6dcdf38-18ea-420c-a380-60baaf972628`。交付范围为实现、验证和 base main 的 OPEN PR，独立评审后由「部署与验收」处理合并及上线。

## 基线与前置

开发基线为 `63e9ebdc52bc1379d2aa0fcdb3a5e45394dccccc`，分支为 `feature/koinote-q5c`。前卡 PR #5 已于 2026-11-29 07:33（Asia/Singapore）合入 main。前卡独立评审会话 `f67d932c-2d38-4ed0-8bdc-669c4b86049f` 对 HEAD `c0254a335b882fc97bdbcde6b8e0194d05e4f911` 给出正式 PASS。合入版本包含相同的注册首触、share_signup 和来源字段实现。本卡将原干净分支从 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6` 快进到上述 main 基线后开始修改。

已读取根 AGENTS.md、完整任务描述与历史计划。原登记需求文档路径读取失败，跨工作区文件名及仓库历史搜索均无结果，按卡面明确提供的自足执行依据实现。此前多轮“前卡尚未合并”的阻塞记录已失效。

## 根因、修改和受影响链路

| 问题与根因 | 实际修改 | 上游、共用及下游链路 | 验证与限制 |
| --- | --- | --- | --- |
| 分享成功没有首次事件，UPDATE 零行仍返回成功 | shareCreate 检查 RowsAffected，成功后记录归一后的 link/password | 正常分享 HTTP → 所有权及有效文档 → documents UPDATE → recordProductMilestone | link/password/旧 public、重复、轮换、撤销重建通过 HTTP 验证；真实行锁竞争验证并发移入回收站后返回 404 且无事件 |
| 既有 CHECK 缺少五类首次行为事件 | 0130 迁移保留主线事件并加入五类新事件、detail 枚举约束和可空采集起点 | 0126 来源契约、0127 激活事件 → 0130 → 共用事件写入 → 后续统计 | 保留主线事件和 share_signup 摘要，既有 shared_at 不用于历史补写 |
| 通用写入缺少渠道枚举 | productMilestoneDetails 承载已有分享来源和新 detail，仍通过同一 recordProductMilestone 写入 | 邮箱/OAuth 来源参数适配 → insertProductMilestone → 唯一约束与 ON CONFLICT DO NOTHING | 每类 12 路真实数据库并发、首次详情和时间保留、非法枚举拒绝、用户级联删除 |
| 微信共用 provider 方法无法表达积分提交结果 | HTTP/流式及 MCP 在各自积分提交成功后采集，MCP 授权免费同步在成功出口采集 | 编辑器/助手/MCP → 原授权、预留和草稿方法 → 原积分提交 → 首次同步事件 | 上游失败、余额不足、实际积分约束失败均无事件；埋点约束失败时原响应及扣费成功 |
| 知乎发布成功没有首次事件 | zhihuPublish 的成功出口记录 | 正常 HTTP → 所有权/账户/上游结果校验 → 首次发布事件 | httptest 上游结合真实数据库验证成功、重复、无权限、失败和埋点失败 |
| X 文章草稿、完整发布和部分发布结果不同 | 草稿成功分支记录 first_sync_x_draft，完整文章和整串成功记录 first_publish_x；文章均在积分提交后记录 | OAuth1/OAuth2 推文串或 OAuth2 文章 → 原响应和积分逻辑 → 枚举事件 | draft-only 只有草稿事件，partial 无完整成功事件，提交失败无新事件；两种推文模式和助手复用均覆盖 |
| 埋点故障诊断可能包含数据库行值 | 记录函数限制两秒，失败日志仅含事件名和错误类型 | 所有事件写入 → 安全诊断 → 原业务继续返回 | 真实 CHECK 失败时分享、微信、X、知乎保持原业务结果；日志检查无正文、标题、口令和原始分享 token |

## 事件契约与采集起点

| event_name | detail | 成功边界 |
| --- | --- | --- |
| first_share | link 或 password | 有效分享 UPDATE 实际更新一行 |
| first_sync_wechat_draft | NULL | 微信返回有效草稿且积分提交成功，或授权免费 MCP 同步成功 |
| first_publish_zhihu | NULL | 已有知乎发布结果校验通过 |
| first_publish_x | oauth1_thread、oauth2_thread 或 oauth2_article | 整串或文章完整成功，文章积分提交成功 |
| first_sync_x_draft | oauth2_article | X 已返回有效 DraftID，且文章积分提交成功 |

X 完整文章发布过程中也确实创建草稿，因此首次成功文章可以同时形成草稿和发布两类事件。draft-only 返回原有 `x_article_draft_only`，仍按原规则收取 20 积分，只计草稿事件。本文列出的事件详情均由后端成功路径生成。数据库 CHECK 限制可存储值。

`product_analytics_meta.action_milestones_started_at` 在第一次成功写入上述新事件时设置，与事件 INSERT 位于同一 SQL 语句，之后保持不变。部署迁移和旧事件写入均不会设置该值。历史分享时间可撤销，现有 X 账本覆盖有限，因此没有进行历史回填。历史空记录不能据此解释为用户流失。

已有 `(user_id,event_name)` 唯一约束及 `ON CONFLICT DO NOTHING` 保留首次记录。新增数据不含文档 ID、标题、正文、文件名、搜索词、上游 URL/内容 ID、支付输入、读者 IP 和原始 token。前卡 share_signup 专用摘要规则继续适用。

## 入口覆盖

| 入口 | 采集位置及验证方式 |
| --- | --- |
| 分享 link/password/public、撤销重建、轮换 | first_action_milestones_test.go 的正常路由及真实数据库竞争用例 |
| 微信编辑器 HTTP 和流式 | 扩展 TestWechatDraftHTTPChargesAndReleasesFixedCredits，同步检查响应、余额、预留、事件 |
| 微信 MCP 收费及免费 | 扩展 TestMCPPushWechatDraftEndToEnd，实际 MCP ClientSession；免费分支单独重置测试事件验证首次写入 |
| MCP 权限及失败 | TestMCPWechatMilestoneFailureBoundaries，read scope 工具不可见、provider/积分/埋点失败 |
| 助手微信与 X | 原确认发布 HTTP 入口，预览、未完成任务、拒绝、重复确认、跨任务复用和 draft-only |
| 知乎 | TestFirstPublishZhihuMilestoneHTTP，正常发布 HTTP 与本地 httptest provider |
| X OAuth1/OAuth2 推文串 | TestFirstPublishXThreadMilestoneHTTP，完整成功、partial、失败、取消、埋点失败与零积分变动 |
| X OAuth2 文章 | 扩展 TestXArticlePublishingChargesAndReleasesFixedCredits，完整、草稿、失败、积分提交失败和埋点失败 |
| first_document | document_service.createDocument 在事务提交后采集；agent_approval 的 create 批次提交后、agent_operations 自动应用新 create 和手动 approve create 提交后采集。已核对源码并运行原有助手回归；新增正常 HTTP 建档验证事件 |
| first_upload / first_export | 正常内部图片记账 HTTP 验证预留与完成边界，导出 HTTP 重复上报仍一行 |
| mcp_connected | 正常 MCP list_documents 成功后异步采集，真实数据库有界等待检查 |
| checkout_started / checkout_completed | 正常 checkout/confirm HTTP，模拟 Stripe 响应，真实数据库核对事件与现有交易处理；触发条件沿用现有入口 |
| 注册与 share_signup | 前卡邮箱/OAuth/并发/故障用例回归，新增详情参数只包装原已验证来源 |
| 公共事件 API | 五种新事件从 /api/analytics/events 上报均返回 400，既有 first_export 继续接受 |

## 验证记录

使用本卡 PostgreSQL 16 实例，数据目录及 Unix socket 均为 `/tmp/b6dcdf38-postgres`，库名 koinote。首次尝试监听 55438 时被已存在实例占用，随后关闭 TCP 监听并使用独立 socket。没有使用生产数据库。Go 为 `/tmp/d43ace76-tools/go/bin/go`，依赖缓存使用已有 GOMODCACHE，Go 构建缓存使用 `/tmp/d43ace76-go-cache`。前端通过 `npm ci --no-audit --no-fund` 安装 lockfile 依赖，输出 `added 389 packages in 2s`。

原始日志目录为 `/tmp/b6dcdf38-evidence`。全部重测试与构建串行，开始前检查宿主 load、MemAvailable 及编译/测试进程。开工 MemAvailable 为 21896 MiB，后端全量测试前为 21314 MiB。

真实数据库定向回归命令使用以下共同环境。

```sh
PATH=/tmp/d43ace76-tools/go/bin:/usr/local/bin:/usr/bin:/bin
GOCACHE=/tmp/d43ace76-go-cache
GOMODCACHE=/var/lib/kandev/go/pkg/mod
GOTELEMETRY=off
TEST_DATABASE_URL='postgres://koinote@/koinote?host=/tmp/b6dcdf38-postgres&sslmode=disable'
```

- 首轮分享、迁移和前卡并发/故障回归退出 0，15 条 PASS、0 条 SKIP，日志 first-share.jsonl。
- 渠道定向回归首轮暴露两处新测试误用既有契约，read scope 调用发布工具产生协议层 unknown tool，助手拒绝路径为 reject/rejected。测试已按真实接口修正，修正无需变更业务契约。
- 最终定向命令 `go test -p 2 -count=1 -timeout 8m ./internal/migrations ./internal/server -run 'Test(FirstAction|FirstShare|FirstPublish|WechatDraftHTTP|XArticlePublishing|MCPPushWechatDraftEndToEnd|MCPWechatMilestone|AgentPublication)' -json` 退出 0，100 条 PASS、0 条 SKIP，日志 channels-fixed.jsonl。

```text
ok koinote/backend/internal/migrations 1.170s
ok koinote/backend/internal/server 3.753s
```

后端完整回归及静态检查已完成。

- `go test -p 2 -race -count=1 -timeout 20m ./... -json` 退出 0，3,833 条 PASS，9 条具名 SKIP，日志 go-race.jsonl。
- 在开发自查中补强“结果集中每类事件必须只有一行”的测试断言，随后以 `-race` 复跑上述定向命令，退出 0，100 条 PASS、0 条 SKIP，日志 final-related-race.jsonl。最终测试版本已验证。
- `go vet -p 2 ./...`、`go build -p 2 ./...` 均退出 0，日志 go-vet.log、go-build.log 均为空。

```text
ok koinote/backend/cmd/sync-agent-repositories 1.025s
ok koinote/backend/internal/config 1.019s
ok koinote/backend/internal/migrations 5.178s
ok koinote/backend/internal/server 714.770s
```

全后端套件的九个跳过项及条件如下，均未记为真实验证通过。

- TestAgentWireAuthenticatedCallbackAndMCP 需要上游 checkout 与 test:koi-agent-contract。
- TestAgentEmptyFolderLive、TestAgentFolderMergeLive 需要显式线上验收。
- TestAgentIntentLiveHost、TestAgentConversationLive、TestWritingAgentLive 需要显式付费远端验收。
- TestCuratedAgentRepositories 需要 KOINOTE_CATALOG_ARCHIVES 专用档案。
- TestAnthropicAnnouncementTranslatorLive 需要 ANNOUNCEMENT_LLM_LIVE_API_KEY。
- TestKoiImportRequestContract 需要前端 test:koi-skills 提供请求契约。

前端与构建均已完成，以下命令退出 0。

- `npm test` 包含 SPA/Worker 类型检查及完整既有脚本，覆盖 media-export、wechat-official、growth-ui、share-session、share-preview、MCP 接线、权限、计费界面和注册归因，日志 npm-test.log。Wrangler 类型检查返回 `Types at worker-configuration.d.ts are up to date.`。
- `test:koi-skills` 在完整 npm 回归中实际运行 TestKoiImportRequestContract，补齐该项在全 Go 套件中的环境性跳过。
- `npm run build` 返回 `built in 5.75s`，复制 20 个 KaTeX 字体，日志 spa-build.log。保留既有大于 500 kB 的 chunk 提示。
- `node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=neutral --loader:.md=text --outfile=/tmp/b6dcdf38-evidence/worker.mjs` 构建通过，输出 1.5 MB bundle，日志 worker-build.log。
- 公开产物检查通过，SPA index、JS、CSS、20 个字体完整，扫描 SPA/Worker 共 133 个文件，交付说明路径、标题与需求文档路径匹配数为 0，日志 bundle-isolation.log。
- 修改的 Go 文件经 `gofmt -l` 检查无输出，`git diff --check` 退出 0。package.json 无独立 lint 脚本，使用 Go vet、类型检查及仓库静态脚本。

```text
registration attribution runtime checks passed (first touch, privacy, CTA context, malformed/disabled storage); entry wiring checked statically
registration page runtime checks passed (email payload, both OAuth buttons, redirect, independent CTA, disabled storage; API responses mocked)
ok koinote/backend/internal/server 0.007s
Koi Skill UI passed: rollout gate, settings, folder installation/replacement, GitHub/Hub previews, migration selection/retry, Hub continuation, empty-library recovery, file preview and account isolation
PASS: SPA index, JS, CSS and 20 KaTeX fonts exist; scanned 133 SPA/Worker files; internal document markers found=0
```

Go 版本为 1.25.0，PostgreSQL 为 16.15，Node 为 22.18.0，npm 为 10.9.3。数据库断言、外部响应模拟、静态接线与类型/构建证据按上述方式登记，生产验收仍待后续阶段。

## 开发自查与提交

- `6216e08eb838eacc5adbb3d3bf278e2fda6f2097` 为共用事件契约、最小迁移和分享入口。自查覆盖旧来源调用兼容、枚举约束、两秒故障边界、日志隐私、零行更新与幂等性，定向数据库回归通过。
- `5bf37eca0a6d2b2d7116e91b9a16f4ac6a4f0a5b` 为渠道成功采集及收费边界测试。自查覆盖 HTTP/流式/MCP 收费与免费出口、X partial/draft-only/完整结果、助手复用入口，定向数据库回归通过。
- 第三个提交包含跨入口回归、明确的重复行断言和本内部说明。自查覆盖正常路由、MCP scope、助手拒绝与旧事件链路，最终定向 race 及完整前端回归通过。最终提交 SHA 在卡面及 PR 交接记录中登记。

## PR #10 迁移修复

按主线 `067f5599c46f5ef7a8bd8aa74a3a9f703eb7ee01` 复核。原迁移与 `0127_product_activation.sql` 分别重建同一个事件 CHECK。全新安装由后执行的主线文件覆盖新增事件，已有主线激活数据的库升级时会报 `23514`，尚无激活数据的库则会拒绝后续主线事件写入。

将本卡迁移移至 `0130_first_action_milestones.sql`，延续主线的 17 类事件并追加五类首次行为事件。MCP、助手、Hub 和配置激活，以及注册归因与 Admin 统计继续使用共用约束。发布和分享沿用原请求入口、积分提交顺序和响应。

在独立 PostgreSQL 16.11 上，只调整编号时用全量主线历史事件复现了 `23514`。合并白名单后，升级测试验证了 17 类旧事件、时间、分享来源摘要和 MCP 客户端分类的保留、旧写入兼容，以及五类新事件写入。空库和正常入口回归使用同版本真实数据库，微信、知乎、X 和 Stripe 响应仍使用测试替身。

## 剩余限制与验收分界

数据库迁移、唯一约束、并发、故障注入及账本检查使用真实 PostgreSQL。微信、X、知乎和 Stripe 结果由本地 httptest 或现有 HTTP transport/client 模拟提供。生产迁移、真实平台账户和线上数据验收由后续阶段执行。

沿用尽力埋点，数据库故障、请求上下文取消或业务完成后进程退出可能漏记事件。写入等待上限两秒，单次 X 文章涉及两个独立事件，极端故障下可能只写入其中之一。没有将事件写入失败转为发布重试，已有发布和积分结果继续按原接口返回。

应用回滚可停止新采集，保留 0130 的兼容约束和已采集数据。新字段默认 NULL，升级前已支持的 17 类事件继续可写。后续管理员统计窗口和用户文案属于后卡范围，本内部说明只存于 internal-docs。
