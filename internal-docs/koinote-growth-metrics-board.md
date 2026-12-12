# Koinote 流量与转化数据接入看板需求评估

评估日期为 2026-12-12，时区 Asia/Singapore。任务为 `0a504c2d-88a7-468d-af09-f400445ee3fe`，标题为「koinote 流量与转化数据补齐并接入看板」。需求原文为卡面描述，对应 `docs/dev-requirements/design-polish-2026-12-12.md` 第 1 项（该文件不在本仓库，以卡面全文为准）。本文只供内部开发与评审使用，不进入 `docs/`、`public/`、文档 bundle 或 `/api/docs`。

## 需求原文要点

- 背景：本月收入 0 单，看板没有 koinote 的流量、注册、CTA、GSC 数据，无法判断是没流量还是没转化。
- 做什么：核实 GSC 接入状态；流量、注册、付费漏斗接入收入看板，口径与 codebyai 的 growth 段对齐；结论写进任务对话。
- 验收：看板能看到 koinote 流量与漏斗数，或明确写清卡在哪一步、缺什么授权。
- 守住不动：不改计费逻辑；数据只读接入；凭据不写进代码、文档与任务对话。
- 全局约束：价格数字不变；数字只从后端取；一卡一 PR，base `main`，PR 保持 OPEN，不合并、不部署；每个原子任务一个 commit，commit 信息带任务编号。

## 已核对的事实

| 事项 | 证据 | 结论 |
| --- | --- | --- |
| 基线 | `git fetch origin main` 后 `origin/main` 与 HEAD 均为 `75072cdb8d07f0740315ba21206a212d5436f943`，工作区干净 | 本卡 BASE_SHA |
| 现有对外只读接口 | `backend/internal/server/metrics.go` 已有 `/api/metrics/{health,revenue,funnel,agent-usage}`，`METRICS_READ_TOKEN` Bearer、只读 RepeatableRead 事务、`no-store`、每分钟 60 次限流、5 秒超时、`window=7\|28\|90` UTC 完整日 | 复用其鉴权、窗口、事务与错误契约，不另建凭证 |
| 流量数据 | `browser_pageviews`（迁移 0131，第一方 PV、按 Asia/Shanghai 日轮换的访客摘要、来源分组 ai/search/referral/internal/unknown、落地路径），保留 30 天；`browser_growth_actions`（迁移 0133，CTA：home_register、template_try、template_saved、pricing_upgrade、mcp_setup、download_installer、share_copy），同样 30 天清理 | 数据在库，但只有管理后台和 `internal-docs/browser-traffic-report.sql` 人工查询能看，对外接口没有 |
| 注册与付费 | `product_milestones` 的 `registered`、`first_document`、`checkout_started`、`checkout_completed` 已由 `/api/metrics/funnel` 输出；收入由 `/api/metrics/revenue` 输出 | 已可读，缺的是与看板 growth 段对齐的转化视图 |
| 边缘流量 | `cloudflare_analytics.go` 在配置 `CLOUDFLARE_ZONE_ID`/`CLOUDFLARE_ANALYTICS_TOKEN` 时给管理后台提供当日边缘 UV/PV | 边缘口径含爬虫，不作为本卡流量主数据 |
| codebyai growth 口径 | codebyai `src/lib/metrics-api-definitions.ts`：traffic 含 overview（visits/pageViews、visitors）、daily、channels/sources/landingPages；conversions 含漏斗阶段（cta_view/click、auth、topup 等）与注册 cohort；GSC 单独端点，日期为 America/Los_Angeles | 本卡对齐字段语义：PV、日去重访客、来源、落地页、CTA、注册、结账发起与完成 |
| 看板侧约定 | gpthubs 卡 `53d63da8` 记录看板 `revenue-board/pull.mjs` 的 growth 段读取 traffic、conversions、search-console 三类数据，traffic 需 `overview` 数字，conversions 需漏斗；本机未找到 `pull.mjs`，看板接线不在本仓库 | 本仓库只交付数据接口；看板连接器加 koinote 是看板侧一步 |
| GSC 状态 | `spa/index.html:6` 已有 `google-site-verification` meta；仓库后端没有任何 Search Console 代码；看板机 GSC 采集器（服务账号、只读 scope）2026-11-19 列出的 8 个站点里没有 koinote.app | koinote 属性要么未验证，要么未把采集服务账号加为用户。这是授权缺口，不是代码问题 |
| 在途 PR | `gh pr list --state open` 只有 #40（`feature/koinote-0c3`，首页统计），改 `server.go`、`home_stats.go` 等 | 本卡不改 `server.go`（`/api/metrics/` 前缀路由已注册），无文件冲突 |

## 判定：本卡即原子任务

可交付的代码改动只有一件事：在现有 metrics 模块里增加流量与转化两个只读聚合端点，供看板 growth 段读取。它在同一模块、同一鉴权边界内，可以一次审清、独立回滚。GSC 与看板连接器都不在本仓库，属于授权和看板侧操作，在任务对话里写明，不另建卡。因此不拆卡，本卡直接进入开发中。

## 开发范围

1. `GET /api/metrics/traffic?window=7|28|90`
   - 数据源 `browser_pageviews`，按 `received_at` 落在 `[from, to)` 过滤，UTC 日分桶，与其他 metrics 端点一致。
   - `overview`：`page_views`、`visitors`（各日去重访客摘要之和，跨日不去重，与 codebyai `traffic.visitors` 同义），`unidentified_page_views`（无访客摘要的 PV）。
   - `daily`：每个 UTC 日的 `page_views`、`visitors`，窗口内补零；采集起点之前为 `null`，与 codebyai `daily.uv` 一致。
   - `sources`：按 `source_group` 和 `source_name` 计 PV 与访客；`landing_pages`：按 `landing_path` 取前 20（路径已在写入时规范化，不含查询串）。
   - `cta`：`browser_growth_actions` 按 `action` 固定枚举计数，枚举外的值不得出现在响应。
   - `sources` 覆盖信息：保留期 30 天，window=90 时覆盖为 `partial`；`browser_action_tracking_started_at` 作为 CTA 采集起点。
2. `GET /api/metrics/conversions?window=7|28|90`
   - 窗口内首次里程碑去重账号：`registered`、`first_document`、`checkout_started`、`checkout_completed`，并给出窗口内 CTA 合计 `pricing_upgrade`、`home_register` 次数，形成「PV → CTA → 注册 → 首篇文档 → 发起结账 → 完成结账」的看板漏斗。
   - 注册 cohort：窗口内注册账号中，截至窗口末已完成 `first_document`、`checkout_started`、`checkout_completed` 的人数（复用 `admin_activation.go` 的 cohort 写法）。
   - 付费笔数：窗口内两张支付表 `status='paid'` 的订单数（复用 revenue 查询口径，不含金额，金额继续看 `/api/metrics/revenue`）。
   - 每个阶段在响应 `definitions` 里写一句口径说明，标明 CTA 是浏览器次数、注册以后是账号人数，两者不能直接相除当转化率。
3. 测试：在 `metrics_test.go` 补真实数据库用例（`TEST_DATABASE_URL`），覆盖三个窗口边界、补零与 `null`、来源与 CTA 枚举、cohort、鉴权失败、`invalid_window`、数据库失败 503；`scripts/_check_backend_origin.mjs` 的 Worker 代理用例把两个新路径加入允许列表。
4. 文档：更新 `internal-docs/koinote-metrics-api.md` 的接口表与口径，本文补开发交付记录。

## 不做范围

- 不改计费、支付、会员、积分与价格；不写任何表，不加迁移，不改采集端与保留期。
- 不在 koinote 后端接 Search Console API，不新增 GSC 凭据或同步任务。
- 不改看板 `pull.mjs`，不改 `/api/metrics/` 以外的路由，不新增凭证类型。
- 不输出访客摘要、事件 ID、用户 ID、邮箱、完整 referrer URL 或原始查询串。
- 无用户可见改动，不写 CHANGELOG。

## 验收标准

1. 两个端点用现有 `METRICS_READ_TOKEN` 鉴权，错误、限流、超时、`no-store` 行为与现有四个端点一致，有测试覆盖。
2. 真实测试数据库下，窗口边界、补零、`null`、来源、CTA、注册、结账与付费笔数计数正确；`go test ./...` 与 `npm run test:backend-origin` 通过；`go vet` 无新告警。
3. 响应里没有任何账号或访客可识别字段；枚举外 CTA 与来源不出现在响应。
4. PR 描述和任务对话写清：数据现在卡在哪一步（接口未部署、看板连接器未加 koinote、GSC 属性未授权给采集服务账号），以及各需要谁操作。生产数字（没流量还是没转化）只能在部署并由持有令牌的人拉取后给出，开发阶段不得编造或估算。
5. 一个 PR，base `main`，保持 OPEN；提交信息带任务编号 `0a504c2d`。

## 风险级别：中低

只读查询、复用现有鉴权与事务边界，不触及计费。主要风险是口径误读（CTA 次数与账号人数混除、30 天保留导致 90 天窗口偏低、Asia/Shanghai 访客摘要与 UTC 分日的边界差），通过响应 `definitions` 与覆盖信息说明。

## 依赖与授权缺口（需用户或运维操作）

- GSC：在 Search Console 确认 `https://koinote.app/` 属性已验证（index.html 已有 meta 验证码），并把看板 GSC 采集服务账号加为该属性的受限用户。完成后看板机现有采集器即可拉取 koinote 数据，无需本仓库改代码。
- 部署：本 PR 合并与部署须用户授权；生产 `METRICS_READ_TOKEN` 已有配置流程（见 `koinote-metrics-api.md`），令牌经私密渠道交给看板，不进入代码、文档或任务对话。
- 看板：看板连接器增加 koinote 的 traffic、conversions 读取，属于看板侧任务。

## 分支策略与负责人

- 分支 `feature/koinote-qyj`，base `main`（`75072cd`）。与在途 PR #40 无共同文件；若 #40 先合并，开发前 rebase 即可。
- PR 负责人为本卡开发执行 agent，负责实现、自审、验证记录与返工；独立评审由「待评审」步骤负责。不合并、不部署。
- 重活（全量 Go 测试、npm 测试）串行执行，开工前查看 load 与 MemAvailable。

## 开发交付记录（2026-12-12）

- 分支：`feature/koinote-qyj`，base `main` `75072cdb8d07f0740315ba21206a212d5436f943`；需求提交 `7ec4793`。PR 头提交即本记录所在提交，实际 HEAD_SHA 以 PR 为准。
- 提交信息包含任务编号 `0a504c2d-88a7-468d-af09-f400445ee3fe`。一个 PR，保持 OPEN，不合并、不部署。
- 实际改动：
  - `backend/internal/server/metrics_growth.go`：新增 traffic 与 conversions 的 DTO、固定 SQL 和聚合。
  - `backend/internal/server/metrics.go`：注册两条路由，扩展数据源覆盖到 `browser_pageviews` 与 `browser_growth_actions`，按保留期标记 partial。
  - `backend/internal/server/metrics_queries.go`：覆盖查询改为接收完整窗口，用于保留期判断。
  - `backend/internal/server/metrics_test.go`：真实 PostgreSQL 用例覆盖窗口边界、补零与 null、来源、落地页前 20、CTA 起点与固定枚举、cohort、付费订单、鉴权、错误与数据库失败。
  - `scripts/_check_backend_origin.mjs`：Worker 代理回归加入 traffic 与 conversions。
  - `internal-docs/koinote-metrics-api.md`：接口表、字段口径、覆盖与限制。
- 响应口径：
  - traffic：`overview / daily / sources / landing_pages / cta / coverage`。`sources` 是 `source_group + source_name` 的来源明细；采集覆盖在 `coverage`。
  - conversions：`stages / cta / cohort / paid_orders / definitions / coverage`。
  - CTA 固定七个动作；conversions 只输出 `pricing_upgrade` 与 `home_register`。CTA 是浏览器动作次数，账号阶段是人数，`definitions` 明确不可直接相除。
  - `daily` 在首个保留 PV 之前为 `null`，之后补零；该截断只是最早保留观测，不代表采集上线时间。`browser_pageviews` 与 `browser_growth_actions` 保留期均为 30 天，`window=90` 覆盖为 `partial`。
  - 访客数为每个 UTC 日的 `visitor_digest` 去重后求和，跨日不去重；摘要按 Asia/Shanghai 日轮换，和 UTC 分日存在边界差，已在文档说明。
- 实际验证（本机 PostgreSQL 16，`TEST_DATABASE_URL` 指向独立测试库，session timezone 为 Asia/Singapore）：
  - `go test -race ./internal/server -run 'TestMetrics' -count=1`：PASS，45.5 秒。
  - `go vet ./...`：退出 0。
  - `go build ./...`：退出 0。
  - `go test -count=1 -timeout 20m ./...`：退出 1；metrics 用例全部通过，失败项为与本卡无关的既有测试 `TestSystemRepositorySyncUpdatesAtomicallyAndIsIdempotent`、`TestAgentAutomaticSkillsCatalogAndLazyLoad`、`TestKoiHubReadFailureCancelsSiblingReads`、`TestKoiHubSourceReadsPublishedPackageOnly`。四项单独重跑仍失败，失败点在文件顺序、嵌套 skill 发现和 Hub 读超时，未触及 metrics 代码，保留为既有问题。
  - `npm run test:backend-origin`：27 通过，0 失败。
  - `npm run test:docs-center`：16 通过，0 失败。
  - `git diff --check`：退出 0。
- 未验证与授权缺口：
  - GSC：`koinote.app` 不在看板采集服务账号当前可见的 8 个站点内。需要用户在 Search Console 把该服务账号加为属性用户；本仓库不接 GSC API。
  - 部署与 `METRICS_READ_TOKEN` 交付需用户授权；生产数字只能在部署后由持有令牌的取数方拉取，开发阶段不估算。
  - 看板 `pull.mjs` 增加 koinote 的 traffic、conversions 读取属于看板侧任务，本仓库只交付接口。
  - 真实生产流量、支付对账和看板展示未验证；本文只记录本地真实 PostgreSQL 与 Worker 模拟上游结果。
