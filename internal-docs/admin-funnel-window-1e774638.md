# 管理端首次事件人数

卡号 `1e774638-d8a0-4596-af96-65a1a4d8e585`，开工基线 `1623cad336da32783f8cd6082f84105332eb2a6b`。交付前已快进至 `eb4dec7e862494e9c31265824fb90300b5e678b0`，作为本卡完整 diff 的评审基线。入口为管理后台的增长与留存页。

## 统计接口

`GET /api/admin/stats?funnelDays=28` 沿用管理员鉴权。可选值为单个 `7`、`28` 或 `90`。空值、重复值和不支持的值返回 400 及 `invalid_funnel_days`。匿名请求返回 401，普通账号返回 403。读取首次事件统计失败返回 500。这些响应与成功响应均携带 `Cache-Control: no-store`。

| 请求 | `funnel.window` | 计数范围 |
| --- | --- | --- |
| 显式窗口 | `cumulative=false`，`days`、`timeZone`、`from`、`to` | 从站点时区内第一个自然日的零点起，到本次 `generatedAt` 前，含今天共 N 个自然日 |
| 省略 `funnelDays` | `cumulative=true`，`days=0`，省略 `from`，`to` 为本次生成时间 | 沿用全量累计口径 |

`product_milestones` 的 `(user_id,event_name)` 唯一键保留首次发生时间。旧统计按事件汇总全表，无法区分发生日期或来源。现在按 `occurred_at` 筛选，通过 `user_id` 左连接注册归因表，再按事件及 `first_source` 聚合。历史账号在窗口内的首次动作计入该窗口。创建文档、上传、导出、MCP 接入、注册、进入 Checkout、完成付款、分享注册、创建分享、同步公众号草稿、发布知乎、完整发布 X 和保存 X 草稿共 13 项，各有独立人数。

原有 `funnel` 的人数属性沿用 camelCase。新增 `sources` 以数据库事件名为键，例如 `sources.checkout_completed`。每个数组仅含 `{source, users}`，没有数据时返回空数组。每个事件的来源人数合计等于该事件人数。已记录的直接访问属于 `direct`，缺失注册首触属于 `unknown`。

## 页面与覆盖

旧界面将各步骤人数除以注册人数。窗口内活动包含以前注册的用户，因此增长页改为显示每项事件人数、来源明细、实际区间及时区。默认显式请求 28 天。窗口进入 React Query 缓存键，切换按钮在读取和失败时仍可用。管理员可以刷新重试。概览、收入、留存和激活面板沿用各自的统计范围。

| `funnel.window` 起点 | 数据来源及适用范围 |
| --- | --- |
| `trackingStartedAt` | 基础首次事件开始采集 |
| `attributionStartedAt` | 注册首触开始采集 |
| `shareSignupStartedAt` | 分享注册开始采集 |
| `actionMilestonesStartedAt` | 分享、公众号、知乎、X 的五类新动作开始采集 |

四个时间均读取 `product_analytics_meta` 对应字段。起点为空时页面标记尚未开始。起点以前的行为和来源没有可靠的历史回填。各事件可能覆盖同一用户，跨事件人数不能相加作为独立用户数。

后续如需 7 日新用户转化，按拥有完整 7 日观察期的注册 cohort 计算。真人访客以独立前端统计为准，与事件统计对齐时区和日期范围。边缘 UV 不能用作真人转化分母。

## 验证与回滚

真实库回归使用隔离 PostgreSQL 的测试 schema，以固定纽约时间覆盖跨月及夏令时结束。浏览器回归使用本地构建产物和模拟 HTTP，按四语分别执行，覆盖桌面与窄屏。Worker 代理测试模拟后端，核对查询参数、状态及响应头。生产数据和发布验收由部署环节另行验证。

回滚本卡的管理端读接口和界面提交即可。上游已采集事件、注册归因及支付写入可继续使用。

### 本地实测（2026-12-10）

- 基线上的同一 HTTP 测试将 35 天前的首次创建文档计入 7/28 天（`firstDocument = 1, want 0`），匿名响应的 `Cache-Control` 为空。修复后，在 PostgreSQL 16.16 的 `koinote_stats_test` 上，`go test -race -count=1 -timeout 20m ./internal/server -run '^(TestAdmin|TestProductMilestones|TestAllSQLPrepares)' -v` 通过 14 个顶层测试（6.678s），零跳过。包含按窗口核对注册与支付事件的三类来源、四个不同采集起点、空集、半开边界和数据库错误。
- 浏览器旧版在 7 天请求等待期间点击 90 天时超时（1800ms）。选择器与待加载的结果分开渲染后，Chromium 实测中文、日文 375px，英文、法文 1280px 均通过。每次记录到的请求天数依次为 28、7、90、90（末次为失败后的刷新）。旧的 7 天响应晚到后页面仍显示 90 天，再选 7 天才显示缓存的 7 天人数。独立激活面板保留其先前选择。界面日期按站点时区校验，浏览器自身时区设为 UTC。
- 浏览器复现命令为 `npm run build` 后执行 `node scripts/_check_admin_funnel_browser.cjs`。可用 `PLAYWRIGHT_CORE` 和 `CHROMIUM_PATH` 指定本机相应安装。该脚本模拟管理员会话及统计响应。
- `npm run test:growth-ui`、`npm run test:backend-origin`、`npm run typecheck`、`npm run build`、`go vet ./...`、`go build ./...` 均退出 0。单独运行 Worker 代理脚本共 16 项通过，包含五种统计响应状态。四语 `npm run test:i18n` 输出 `1147 passed, 0 failed`。仓库未设置独立的 npm lint 脚本，改动的 JS 使用 `node --check`，Go 文件使用 `gofmt -l` 和 `go vet` 检查。
- 全量 `go test -race -count=1 -timeout 20m -json ./...` 在全新 PostgreSQL 16.16 实例退出 0。4 个测试包通过，4,166 个测试及子测试通过。本卡数据库用例、迁移包及 SQL 预编译实际运行并通过。Go 套件中有 11 项需要独立浏览器、在线服务或外部测试输入的既有测试跳过。全量 `npm test` 退出 0，包含 SPA 和 Worker 类型检查、增长页检查及上述 1,147 条国际化检查。复跑的 `go vet ./...`、`go build ./...` 和 `git diff --check` 均退出 0。

### 最终证据核对

| 问题及根因 | 实际修复与受影响链路 | 修前失败与修后通过 |
| --- | --- | --- |
| 统计入口在鉴权前缺少缓存限制 | 在共用统计处理入口设置 no-store，覆盖鉴权、参数、数据库错误和成功响应，再由 Worker 传递 | 基线 `TestAdminStatsRequiresAuthentication` 得到空缓存头，修后 HTTP 回归和 Worker 代理的 200/400/401/403/500 检查通过 |
| 聚合忽略事件时间与注册来源 | 请求严格解析窗口，按站点自然日生成边界，查询首次事件并关联注册首触，返回人数、来源和四类采集起点 | 基线把 35 天前事件计入 7/28 天，修后真实 PostgreSQL 的三个窗口、半开边界、历史用户、幂等及来源求和通过 |
| 页面请求和缓存缺少窗口，人数被换算为同期注册转化率，加载时选择器卸载 | 将窗口贯穿 API、React Query 和事件展示，选择器在加载和错误期间可用，四语显示独立人数、来源、区间及采集起点 | 旧页面等待 7 天响应时选择 90 天超时，修后四语 Chromium 交互通过，晚到响应及缓存切换均符合当前所选窗口 |

最终 Chromium 运行退出 0，日志 `/tmp/koinote-lxs-browser-verified.log` 的四行均为 PASS，请求顺序均为 `[28, 7, 90, 90]`。修前界面失败记录保留在 `/tmp/koinote-lxs-browser.log`，修前 HTTP 失败记录保留在 `/tmp/koinote-lxs-red-http.log`。此前 `/tmp/koinote-lxs-final-browser.log` 的沙箱启动失败由本次成功运行补齐。

全量 Go 结果保留在 `/tmp/koinote-lxs-verify.cNfzBd/go-race.jsonl`。测试实例使用私有 Unix socket、关闭 TCP、预装 public.pgcrypto，运行完成后已停止。此前共享库的 search_path 和 pgcrypto 解析失败记录由此次全新实例的完整成功复跑补齐。前端全量日志为 `/tmp/koinote-lxs-web.kZG0Rk/npm-test.log`，最终构建日志为 `/tmp/koinote-lxs-final-build.log`。

11 项既有跳过逐项记录如下。

- `TestAgentWireAuthenticatedCallbackAndMCP`
- `TestAgentEmptyFolderLive`
- `TestAgentIntentLiveHost`
- `TestAgentFolderMergeLive`
- `TestCuratedAgentRepositories`
- `TestAgentConversationLive`
- `TestAnthropicAnnouncementTranslatorLive`
- `TestBrowserPageviewBrowser`
- `TestFeatureGateBrowserHTTP`
- `TestKoiImportRequestContract`
- `TestWritingAgentLive`

浏览器回归模拟管理员会话和统计 HTTP，Worker 回归模拟后端。外部服务的线上联调及生产验收待后续授权。构建仍有仓库既有字体、动态导入和 chunk 大小提示。历史会话曾在工具输出暴露旧测试库凭据。用户已明确决定本次暂缓轮换 `koinote_stats_test` 凭据。本卡保留现有凭据配置，并继续交付已验证结果。旧库验证曾因凭据事件暂停，随后全量 Go race 已使用上述全新隔离实例完成，最终结果为 4,166 项通过、11 项既有跳过、零失败。
