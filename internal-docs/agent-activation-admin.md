# 管理端 Agent 激活统计交付记录

本卡为 `c8169184-37ec-4e1e-8dc2-6e3cb72ee09d`，标题为「Koinote 管理端 Agent 激活统计」，开发日期为 2026-11-29，时区 Asia/Singapore。工作分支为 `feature/koinote-agent-m8z`，使用本卡独立工作区，PR 目标为 main。

## 基线与依赖核验

10:27 和 10:34 开工核验时，main 为 `863c86c99f79e556b36e53049658edabbbe67280`。A 已正式 PASS，但 PR #9 尚为 OPEN，基线缺少激活存储契约，本卡记录 BLOCKED。

10:48 续办读取 GitHub，确认 PR #9 已于 02:42:10 UTC（10:42:10 Asia/Singapore）合并。A 的正式独立评审 HEAD 为 `953e128894fe479151d9b371d59eac10afb496ee`，合并提交为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`。契约 SQL、MCP 实现和完整需求文件相对 PASS HEAD 无差异，本卡快进至该提交开始实现。实际开发 base 为 `f84b512ccd373f08aa9968a7ca10222239c7ad2a`。最终 HEAD 记录于任务计划和 PR。

完整需求为本仓库 `internal-docs/koinote-agent-library-activation.md`。A 提供事件 CHECK、连接 client、feature 表及五个采集起点，F 复用这些契约。B/C/D/E 允许后续交付，其空起点表示尚未采集。本卡没有新增业务迁移。

11:19 远端 main 前移至 `1c358755effd0c3545cbfe4cbb41ce278543b154`，新增 #8 的 Hub 四语目录与索引调整，10 个文件与本卡文件集合无交集。开放 #10、#11、#12 的主范围分别为渠道事件、Hub 事件和配置事件。本卡使用独立聚合、访问模块和独立四语文案，复用已合入的 apiJson 与事件 writer。

## 根因、实际改动与链路

| 项目 | 根因与改动 | 上下游与交互 | 验证和边界 |
| --- | --- | --- | --- |
| 首次事件统计 | 旧后台仅有原漏斗。新增 admin_activation.go，用一次 PostgreSQL 查询返回 10 个事件、7 feature、5 client 和并集人数 | A 的唯一键事实 → 首次时间落窗 → activation 响应 → 独立面板 | 实际 DB 验证下界包含、上界排除、窗口外首次/窗口内重复、各枚举和零值 |
| 时间与参数 | 统一使用响应的一份 UTC asOf，activationDays 只接受 7/28/90，省略使用 28，空值和重复参数也拒绝 | 管理员鉴权后解析 → UTC 区间 [from, asOf) → 与 generatedAt 一致 | 固定非 UTC 时钟通过真实 HTTP 执行生产统计处理函数，实际路由另有集成测试 |
| 用户并集与 cohort | 模块人数相加会重复计数。全体激活与七 feature 总人数使用 COUNT DISTINCT。注册 cohort 用用户注册时间筛选，每阶段取注册后至 asOf 的首次事实 | 单项人数、全部激活人数、cohort 分母和各阶段分别展示 | 同用户双激活、仅助手激活、跨 feature 重复、注册前事件、付款早于激活和零分母均实际验证 |
| 采集覆盖与客户端 | 未上线模块不能解释成无人使用。保留五个可空起点及既有里程碑起点，前端区分尚未采集、已采集 0 和覆盖不足 | 新 MCP 起点用于 client 分类披露，旧 connected 用既有历史，NULL client 归 other | 真实 DB 测试空起点及晚于窗口起点；四语组件与浏览器验证状态 |
| 查询故障隔离 | 新查询错误需可见且可恢复。返回 activation.error=unavailable，错误日志仅固定 query_failed | 旧统计响应继续可用，新访问模块抛错，面板提供重试；窗口切换传递 AbortSignal | 在本卡独立 schema 改名 feature 表制造实际 SQL 失败，恢复后重新请求成功；组件验证 HTTP 错误、查询错误与迟到响应 |
| 管理员与隐私 | 新观测沿用管理员边界。新字段只含固定枚举、人数和时间，错误使用固定类别 | requireAdmin → 原统计与新增聚合；普通账号和匿名无法读取；前端沿用会话缓存隔离 | 实际路由 401/403/400/200 验证，新 activation 不含用户列表或内容，原响应字段按原契约保留 |
| 四语与旧页面 | 明确首次、发起 Clone、签发同步授权及阶段覆盖。新增独立 i18n 与面板，在增长页接入 | 页面全局刷新同时刷新激活查询，独立 7/28/90 切窗；原 Funnel/Retention/Trend 仍可用 | 组件四语、真实 Chromium 四语及两种宽度、键盘、全局刷新、错误恢复和旧页面区块回归 |

查询使用现有 `(user_id,event_name)` 和 `(user_id,feature)` 唯一约束，不通过每次操作或审计次数推导首次事件。首次发生时间早于窗口的用户在窗口内重复操作不会增加该事件或 feature 的新用户数。激活并集对 MCP 首次连接或助手首次任务落窗的用户去重。

注册 cohort 分母直接使用窗口内注册的 users，阶段首次时间必须在用户注册后且早于 asOf。阶段展示不额外要求支付发生在激活后。30 天观察期指标保留在下文，本面板没有将未满观察期的 cohort 转为 30 天结果。

X 沿真实已有事实显示，当前生产者没有 X 会员门槛，因此正常为 0。数据库测试为验证七枚举的并集会显式插入 X 测试事实，同时另测空库中 X 为 0。本卡没有制造业务门槛事件。

## 实际验证

所有日志位于本机 `/tmp/c8169184-activation/`，必要测试已随源码交付。工具链为 Go 1.25.0、PostgreSQL 16.15、Node 22.18.0。每个重任务前核对 load、MemAvailable 和主机进程，发现其他卡 Go race 编译时推迟本卡重测试，测试与构建串行执行。运行时可用内存约 22–24 GiB。

| 检查 | 实际输出 | 证据 |
| --- | --- | --- |
| 实际 PostgreSQL、HTTP 与邻接回归 | `ok koinote/backend/internal/server 26.967s`，30 个顶层测试，含子测试 1003 PASS，0 SKIP、0 FAIL | go-related-race.log |
| 前端增长与新面板 | zh/en/fr/ja 四语组件 PASS，覆盖切窗、零值/未采集、覆盖提示、并集值、HTTP/查询失败重试与迟到响应。原首触归因及注册交互通过 | growth-ui.log |
| 主字典 i18n | `i18n: 880 passed, 0 failed`，新增独立四语字典另由组件实际渲染验证 | i18n.log |
| 原管理员设置与文档中心 | 管理员 LLM 回归通过，`文档中心：14 通过，0 失败` | admin-llm.log、docs-center.log |
| SPA/Worker 类型检查 | tsc exit 0，Wrangler types up to date | typecheck.log |
| SPA 构建 | `built in 5.73s`，20 个 KaTeX 字体已复制，exit 0 | build.log |
| Worker 编译 | esbuild exit 0 | worker-build.log、worker-meta.json |
| Go vet / build | 两者 exit 0 | go-vet.log、go-build.log |
| 真实 Chromium | 4 语 × 390/1440px 共 8 个页面场景，另有匿名与普通账号两种访问场景，共 10 项通过。页面错误 0，横向溢出 0 | browser-results.json、browser.log、admin-*.png |
| 内部文档隔离 | 133 个产物扫描，泄漏 0，Worker 输入中 internal-docs 0 | doc-isolation.json |
| 格式与 lint | gofmt、git diff --check 通过。仓库没有配置 lint 脚本 | 本卡差异检查 |

本卡最终夹具显式模拟只有 A 已开始采集，避免 B/C/D/E 将来设置起点后无法验证“尚未开始”。该测试变更后再次执行本卡两项 race 测试，输出 `ok koinote/backend/internal/server 3.988s`，含子测试 13 PASS、0 SKIP、0 FAIL，记录于 go-activation-final.log。

实际数据库为本卡独立 PostgreSQL，数据目录 `/tmp/c8169184-activation/postgres`，库名 activation_admin。仅在 0700 临时目录提供 Unix socket。两项新增套件分别创建独立 schema，执行真实迁移、写入实际数据，经 HTTP 完整统计处理链读回结果。固定时间套件通过绑定生产 adminStatsAt 处理函数的 HTTP 服务器测试，实际 App.Routes 路由另覆盖默认参数、认证、权限、错误与恢复。测试没有 mock 查询或聚合结果。

浏览器使用正式 SPA 构建与实际 Chromium，API 响应为受控模拟。Node 组件测试使用 React、React Query、LinkeDOM 和真实 apiJson，fetch 为模拟。浏览器模拟与真实数据库/HTTP 的证据分开记录。真实第三方服务与生产验收尚未执行。

首轮数据库测试因隔离 schema 找不到 public 中的 pgcrypto digest 失败，原因是测试 search_path 严格隔离。夹具仅提供实际 digest 函数的转发，同时避免 public 表混入测试；修复后定向与 race 回归通过。首轮浏览器脚本的嵌套定位器超时，修正定位器后全部页面场景通过。此前失败日志保留，均未计为通过。

## 可复跑命令

```sh
# TEST_DATABASE_URL 必须指向隔离测试 PostgreSQL。
cd backend
go test -race -p 1 -count=1 -timeout 10m ./internal/server -run '^(TestAdmin|TestProductMilestones|TestAllSQLPrepares|TestRegistration|TestEmailRegistrationAttribution|TestOAuthRegistrationAttribution|TestMCPActivation)' -v
go vet ./...
go build ./...
cd ..
npm run test:growth-ui
npm run test:i18n
npm run test:admin-llm
npm run test:docs-center
npm run typecheck
npm run build
node_modules/.bin/esbuild worker/index.ts --bundle --format=esm --platform=neutral --loader:.md=text --outfile=/tmp/koinote-worker-check/index.mjs --metafile=/tmp/koinote-worker-check/meta.json --log-level=warning
git diff --check
```

新增面板测试通过现有 test:growth-ui 入口运行，CI 的 npm test 自动包含。Go 测试自然纳入原有全量后端 CI。

## 上线后观察口径与剩余限制

- 注册后 30 天会员激活率只使用已满 30 天观察期且覆盖充分的注册 cohort。分母为同 cohort 会员，分子为注册后 30 天内成功连接 MCP 或创建助手任务的会员。仅能取得当前会员身份时，必须使用“当前会员”标题。
- feature 后 7/30 天支付转化按该 feature 首次意图建立 cohort，仅采用已满观察期且起点覆盖完整的用户，支付须晚于意图且落在观察窗内。同一用户可进入不同 feature cohort，各自去重。
- 当前新生产者尚未获本卡生产验收，空起点显示尚未开始采集。起点为迁移下界，服务切换和尽力采集可能漏记。此前已发生但未采集的行为不会推测回填。
- client 每用户一个类别，历史 NULL 归 other，共享 token 是首次可识别客户端的尽力归类。客户端分类起点与旧连接历史分别披露。
- 切窗通过现有完整 admin stats 入口取数，依照本卡复用要求会同时执行旧统计查询。没有额外统计端点或后台调度。
- 构建有已有的大 chunk 提示。浏览器人工/手机真机和生产数据验收尚待后续「部署与验收」完成。

## 回滚与授权

回退本卡新增聚合、访问模块、面板与增长页接线即可恢复旧展示。A 的采集表列和已有事实保留。本卡交付到唯一 OPEN PR 与独立评审，merge、部署和生产操作交由相应流程。

## 首轮 CI 的 UTC 断言修复

首轮 PR CI run 46220425453 的 Web、macOS、Windows、secrets 通过，backend 的全量测试返回失败，server 用时 1072.988s。实际失败集中在本卡固定时钟套件的 7/28/90 三个旧统计一致性断言，其余新增激活聚合断言通过。该轮 CI 失败未计为完成。

在本机设置 `TZ=UTC` 后，使用实际 PostgreSQL 和 HTTP 重现同样的三个失败，证据为 utc-red.log。详细输出显示旧漏斗与留存人数、时间点全部相同。根因是 pgx 用 time.Local 保存时间，JSON 解码可使用 time.UTC，reflect.DeepEqual 比较了内部 Location 表示。本机 Asia/Singapore 下没有触发此差异。

修复限于测试断言，时间用 Time.Equal 比较相同瞬间，旧漏斗及留存各窗口人数仍逐项精确比较。UTC 与 Asia/Singapore 两种环境分别重跑本卡 race，均 13 个含子测试 PASS、0 SKIP/FAIL，证据为 utc-green.log 与 singapore-green.log。生产统计代码没有因本次断言修复而调整。随后推送同一 PR 并等待新 HEAD 的 CI 结果。
