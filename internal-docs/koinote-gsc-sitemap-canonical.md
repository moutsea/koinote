# Koinote GSC sitemap 与语言规范网址需求评审

评审日期为 2026-11-30，时区 Asia/Singapore。任务 ID 为 `917f9ba9-b013-404a-bad5-76411b1e9256`，任务标题为「koinote 向 GSC 提交干净 sitemap，并修正 /?lang=en 被指回 / 的 canonical」。本文存于仓库根目录 `internal-docs/`，供需求、开发和验收使用。

## 评审结论与责任

本卡作为一个原子任务交付一个 PR。目标是统一可收录公开页在 Worker 首屏、SPA 导航和 sitemap 中的语言网址规则，并交付对应 GSC 提交操作与验收记录。三个入口共同表达同一组公开页面的索引信息，可以一次评审、随同一个 PR 回滚。GSC 提交属于该交付上线后的运维验收，不需要新增应用模块。本卡无需拆分，无父卡、子卡或新建任务。

优先级为 P1，整体风险为中等。公开页共用的 head 同步会影响搜索索引和语言体验，风险集中在旧标签残留、路由与语言状态不一致，以及覆盖已合入的 Hub 索引规则。安全、权限、计费、数据模型和生产配置均无本卡实施需求。

PR 负责人为本卡「开发中」主会话 Coder 执行者，当前 agent profile 为 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。负责人承担实现、逐提交自审、相关回归和唯一 PR 的交付。「待评审」阶段独立评审完整 base..head。Coder 决定后续合并与发布，GSC 提交由 Coder 或其指定且具备目标属性权限的操作者执行，实际操作者需写入验收记录。

本轮需求评审指令已授权评估完成后转开发，覆盖原始卡面创建时的暂缓状态。后续交付止于开放 PR。禁止 agent 合并、启用自动合并、部署或借 GSC 验收触发发布。该限制须随计划传递给后续工作流。PR 创建并关联后核对 GitHub 与 Kandev 自动合并设置，维持关闭。

## 基线与上一轮工作

- 需求初始基线和当前任务分支 HEAD 均为 `7b5c59d1f8f99d9011c891f5cb889285a04da0a6`。分支为 `feature/koinote-gsc-sitemap-lgu`。
- 上一轮只留下源码调查，未落盘需求文档。2026-11-30 本轮开始时工作树干净、任务无计划、无关联 PR。
- 本轮 GitHub API 只读核实最新 `main` 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，提交时间为 2026-11-30 04:00:36 UTC。本地 `origin/main` 与该 SHA 一致。本轮同时读取了旧 HEAD 与该 main 的相关代码。
- P0 卡 `4b542254-bf8a-4106-b763-216b82bbddbf` 的 PR #6 已于 2026-11-28 13:20:21 UTC 合并。最终评审 HEAD 为 `655c50edff5b959d85916110a501d08e3816be84`，合并提交为 `201df9a26308a143e8021ec341aba34a42256514`。其计划中有最终独立 PASS 与同 SHA CI 成功记录。
- 当前 main 还包含 Hub 目录索引 PR #8、定价 SSR 改动、MCP 知识中心 PR #14、首页定位 PR #17。Worker、AppShell、seoMeta 和 SEO 测试相对旧 HEAD 均已有改动，开发必须先吸收这些已合并提交。
- 本轮查询 GitHub 开放 PR 返回空列表。开发开始及开 PR 前仍需复核当时的 main 与文件冲突。
- 原始审计目录 `/workspace/seo-reports/2026-11-26/koinote-audit/` 当前不存在。卡面中的 2026-11-26 GSC 数据和历史 URL 检查结论保留为历史输入，其当前状态仍需 GSC 回读。

## 当前证据与根因边界

### 已有实现

`worker/seo.ts` 的 `requestedLocale` 已接受 en、zh、fr、ja。`renderPublicPage` 对有效显式 lang 输出同路径自指 canonical，对无参数 URL 输出无参数 canonical。`renderDocument` 输出四语及 x-default，`sitemapXml` 使用相同的 `PUBLIC_PAGE_PATHS` 和语言常量。

旧 HEAD 的 sitemap 仍查询仓库 feed。当前 main 已经由 P0 删除这段回源和所有详情条目。main 的 sitemap 生成过程只有公开页面清单，已有 XML 完整集合、GET/HEAD 和零回源测试。开发复用这些结果，避免重做 P0。

### 仍需修复与验证的链路

1. `spa/src/components/AppShell.tsx` 在路由 effect 中更新 canonical，却没有同步 hreflang。直接打开首页后站内进入定价页，会沿用首页首屏的 alternate 链接。从没有 alternate 的入口进入公开页，也需要补建当前页面的完整语言组。根因为 SSR 生成与 SPA 更新的标签集合不一致。
2. `spa/src/i18n/index.tsx` 仅在 provider 初始化时读取显式 lang。语言菜单在 `AppShell.tsx` 内调用 setLocale 并替换已有 lang 参数，但前进后退或 SPA 进入另一个显式语言 URL 仍需验证 UI 语言是否跟随地址。根因为路由搜索参数与 provider 语言状态分别维护。
3. `scripts/_check_seo.mjs` 已覆盖服务端语言标签与 sitemap，开发需补执行实际客户端 head 更新和路由语言同步的回归，避免仅用源码字符串匹配声明通过。
4. 2026-11-26 URL 检查记录没有区分 `userCanonical` 与 `googleCanonical`。本轮原始 HTML 已符合自指规则，历史 GSC 现象的原因尚未确认。后续需记录检查时间、抓取时间及两类 canonical，按实际结果判断。

### 本轮线上只读抽查

2026-11-30 22:55:02 新加坡时间，使用 curl 抓取 `/`、`/pricing`、`/docs`、`/docs/mcp`、`/repositories` 各自无参数和四语版本，共 25 个 URL，全部 HTTP 200。逐页解析得到唯一正确 canonical、完整四语 hreflang 和 x-default，显式语言的 html lang 正确。无参数请求使用 `Accept-Language: en-US,en;q=0.9`，该样本的 html lang 为 en。

同次请求 `/sitemap.xml` 为 HTTP 200、XML 类型，共 85 个互不重复的 loc。其路径集合为下节 17 个公开页，每页包含无参数和四语版本。loc 与 alternate 链接均未发现仓库详情路径、file 参数、分享页、编辑器、设置或登录路径，五个必需入口全部存在。

临时原始解析结果位于 `/tmp/koinote-gsc-live-audit.json`。本次只读抽查确认当前生产输出，未核对部署 SHA。Python urllib 首次收到 HTTP 403，改用已成功访问的 curl 后完成全部检查，未将首次失败算作页面验收通过。

上述证据支持复用当前 Worker 规则。浏览器执行 JS 后的结果、当前 GSC 属性状态和本卡将来的实现仍待验证。

## 规则定稿与范围

采用显式语言 URL 自指 canonical 的方案，保持现有 Worker URL 结构。

- 对支持的公开路径 P，`P?lang=en|zh|fr|ja` 的 canonical 为规范化路径 P 与该 lang 参数组合，跟踪和其他非规范参数不进入 canonical。
- 对 P、`P?lang=` 或不支持的 lang，canonical 为无参数 P。继续沿用现有语言回退，避免增加新语言参数归一化跳转。
- 每个公开页输出恰好一组 alternate，en、zh-CN、fr、ja 分别指向同一 P 的对应 lang URL，x-default 指向无参数 P。每个语言版本都输出同一组链接，且包含自身。
- SPA 首次挂载、跨公开页导航、从应用页进入公开页，以及前进后退均使用当前路由的 pathname/searchStr 更新标签。页面进入或离开公开页时补建、替换或清理相关 alternate，防止重复与旧页面链接残留。
- 进入有效显式 lang URL 后，正文语言、html lang 和规范网址保持一致。用户通过语言菜单主动选择时，已有 lang 参数随选择更新并保留其他参数与 hash。无 lang URL 延续现有 x-default 和用户语言偏好行为。
- 复用 `PUBLIC_PAGE_PATHS`、`LOCALES`、`HTML_LANG` 和现有路由 API。必要时在现有 seoMeta 中加入小型纯函数复用 URL 构造，避免建立新的 SEO 框架。Worker 已正确的输出以回归保证。
- 沿用当前大小写和尾斜杠的一次路径归一化，正常 URL 不新增跳转。目录筛选参数继续遵循已合入的 `repositoryDirectoryNoindex`，目录详情及 file 参数继续遵循 P0 的 noindex 与 canonical。
- 现有公开页 title、description、OG 和结构化数据消费者继续使用既有来源。验证 URL 同步时检查 og:url 与当前 canonical 一致。

允许进入 sitemap 的公开路径在本轮为下列 17 项。

```text
/
/pricing
/docs
/docs/mcp
/docs/mcp/codex
/docs/mcp/claude-code
/docs/mcp/opencode
/docs/mcp/openclaw
/docs/version-history
/docs/ai-optimization
/docs/ai-optimization/case
/docs/wechat-official-account
/changelog
/privacy
/terms
/cookies
/repositories
```

四篇 MCP 客户端指南属于评审明确保留的现有公开页。当前应为 17 × 5 = 85 个 loc。开工时如 main 增加公开页面，应逐项核对实际路由和收录规则，再更新测试集合及本记录。不得用历史的 65 或约 681 条作为固定新验收值。

### 范围外

P0 的详情 noindex、file 参数处理和 feed 清理已由对应卡交付。本卡不重做详情资格审核、增加收录白名单后台、修改首页/定价营销正文、增添公开页面或对外产品能力。图床、会员权益、支付、credits、MCP 授权、数据库和现有分析事件沿用各自实现。禁止新增队列、重试系统、数据迁移、生产配置键、凭据文件或部署流程。

## 分支策略、依赖与冲突顺序

PR base 为 `main`，沿用 `feature/koinote-gsc-sitemap-lgu`。开发开工先检查工作树和最新远端 main，以包含已合入 P0 的 main 为实际基线。当前分支没有功能提交，可在妥善保留本文后快进到最新 main。PR 说明同时记录初始需求基线、实际 BASE_SHA、最终 HEAD_SHA 以及期间吸收的相关改动。

P0 代码前驱已合入，且生产 sitemap 清理的只读抽查通过，当前没有需要新增的 blocked_by 开发前驱。GSC 的写权限、实际发布与提交回读是生产验收条件，写入验收记录，不建立没有必要的新任务链。若以后确需拆出线性前驱，使用独立顶层卡的 blocked_by 与 start_when_unblocked，禁止嵌套。

| 文件冲突面 | 已合并前驱与基线顺序 | 本卡操作边界 |
| --- | --- | --- |
| `worker/seo.ts`、`scripts/_check_seo.mjs` | P0 #6 先合并，随后已合入目录 #8、定价 SSR、MCP #14、首页 #17，统一以当前 main 为基线 | 复用清理后的 sitemap 与实际公开页，仅补语言一致性所需逻辑与测试 |
| `spa/src/components/AppShell.tsx`、`spa/src/seoMeta.ts` | 已合入目录 #8、MCP #14 和首页 #17，先吸收其 main 提交 | 补 head 生命周期和路由语言同步，保留既有社交元数据与产品定位 |
| `spa/src/i18n/index.tsx` | 本轮与旧 HEAD 相同，仍以开发时 main 为基线 | 仅在路由语言同步需要时调整，保留主动偏好和桌面菜单语义 |
| `scripts/`、`package.json` | 当前 main 已有实际 React/路由测试模式 | 复用现有测试入口，新增入口仅限现有入口无法执行所需回归时 |
| `internal-docs/koinote-gsc-sitemap-canonical.md` | 本卡新文件 | 保存需求、GSC 操作和分阶段证据 |

本轮无开放 PR 文件冲突。以后出现同文件未合并改动时，开 PR 前明确具体 PR 的先后基线并复跑受影响回归，不依赖另一张卡未合并的工作区内容。预计规模为小至中等，一个 SEO 评审单元，无 schema 或服务部署改造。

## 开发与验收标准

### 提交安排

同一 PR 内按两次可审阅提交推进。第一提交完成公开页 canonical/hreflang 的最小共用规则与 AppShell 标签生命周期，附相应服务端和客户端回归。第二提交完成显式语言 URL 的导航/历史同步与回归，补齐 GSC 操作和最终验证记录。两次提交均包含完整卡号 `917f9ba9-b013-404a-bad5-76411b1e9256`，每次提交单独自审，最终独立评审覆盖实际 base 到最终 head 的全部 diff。已有正确逻辑以回归确认，避免为了提交数量制造改动。

### PR 实现验收

1. 对上述全部公开页按无参数和四语运行服务端回归。canonical 唯一，hreflang 五项互指且与同一页面路径对应，x-default 无参数。HEAD 无正文，GET 返回成功。无效 lang、普通跟踪参数和已有路径归一化不会新增重复 URL 或多跳链。
2. 执行实际客户端代码验证以下路径。首页进入定价、文档进入 MCP、应用入口进入公开页、公开页进入应用/详情再返回，以及四语切换和前进后退。每次检查 canonical、全部 hreflang、x-default、html lang 和正文语言。确保 canonical 从 router 当前 searchStr 得到，避免使用上一页地址。
3. 从带 lang URL 主动切换语言后刷新，URL 与正文仍一致。进入另一显式语言 URL 时优先使用该 lang。无参数导航与主动语言偏好保持现有体验，hash、非语言查询参数和目录筛选继续可用。
4. 复跑已有 sitemap XML 完整集合检查。当前 85 个 loc 与每组 alternate 匹配，所有 loc/alternate 均不含详情路径、file、分享和登录后应用路径，GET/HEAD 均无仓库 feed 回源。已有详情 noindex、目录筛选 noindex、公开目录可索引和真实 404 均通过回归。
5. 文档只留在根目录 internal-docs，运行时无该文件 import、复制或路由。核查 Vite 的 publicDir、Worker 的 Markdown import 与构建依赖及产物，确保不进入公开资源、文档 bundle、`/api/docs` 或 llms.txt。
6. 逐项记录根因、实际改动、影响链路、命令与真实结果、剩余限制。适用 CI 和最终 HEAD 的独立评审通过后，交付唯一 OPEN PR。

### 验证命令与环境

已从 package.json 核对现有命令。开发优先串行执行 `npm run test:seo`、`npm run test:i18n`、`npm run test:header-nav`、`npm run test:docs-center`，并执行承载新增客户端回归的实际入口。接着运行 `npm run test:backend-origin`、`npm run test:share-og`、`npm run test:security-headers`，覆盖共用 Worker 出口。涉及目录或详情生命周期时执行 `npm run test:agent-workspace`。

最终运行 `npm run typecheck`、`npm run build`、修改脚本的 `node --check` 和 `git diff --check`。当前 package.json 未配置 lint 命令，记录实际状态。PR CI 已有完整 npm test、build 和后端检查，沿用现有 CI。Worker 产物隔离可沿用仓库已有本地 dry-run 检查，执行前查询已安装命令帮助并确保不发布。

重活前核查 load、MemAvailable 与宿主机已有重任务。全量测试和构建串行，发现已有重活或可用内存小于 2 GiB 就等待并说明。遵守全局四会话限制，禁止并行子 agent 或后台 AI。本轮评估仅运行轻量检查，尚未安装 npm 依赖。

HTTP/ASSETS、路由适配器或 GSC mock 均须明确标为模拟。实际数据库验证单独记录，涉及的既有数据库 CI 以其真实结果为准。生产 URL 读取、浏览器导航、GSC 提交回读分别保留证据，避免混用。

## GSC 提交操作与上线验收

目标网址前缀属性为 `https://koinote.app/`，sitemap 完整地址为 `https://koinote.app/sitemap.xml`。域名属性 `sc-domain:koinote.app` 属于可选后续项。

1. 获授权发布完成后，记录发布版本及时间。再次 GET sitemap，核对 XML 完整集合、禁止路径及语言组，并抽查五类页面的原始 HTML 和浏览器最终 DOM。若线上仍有详情薄页，先处理对应发布依赖，再提交 sitemap。
2. 具备该属性权限的操作者进入 Google Search Console，选择准确的网址前缀属性，打开 Sitemaps 页面，在该属性前缀后的输入框填 `sitemap.xml`，核对最终完整地址后提交。若已经有相同地址记录，先查看现有状态及时间。
3. API 操作可由现有授权工具执行 `sitemaps.submit`，参数 `siteUrl` 为上述属性、`feedpath` 为 sitemap 完整地址。该方法需要 `webmasters` 写 scope，请求体为空。本文不新增认证代码或保存令牌。
4. 提交后回读 `sitemaps.list` 与对应 `sitemaps.get`，匹配目标 path，记录 lastSubmitted、isPending、lastDownloaded、errors、warnings。提交 API 的空响应只记录为已受理。验收须有 UI 显示成功/处理中或等价 API 回读，且没有读取失败。处理中单独标记，随后补录实际抓取状态。
5. 由操作者保留截图或脱敏 API 回读，写明账号角色、属性、sitemap、提交时间及状态。截图不含令牌、服务账号密钥或其他私有属性。没有写权限时，将本节复制到 PR 交接，记录实际接手人和未完成项。缺少真实回读时，本卡 GSC 验收保持待完成。
6. 对首页英文及至少其他语言样本做 URL 检查，记录 userCanonical、googleCanonical 和 lastCrawlTime。站点声明与 Google 最终选择分别保留。重新抓取后的 Google 选择及覆盖趋势进入观察记录，不通过改回统一无参数 canonical 来掩盖结果。

Google 文档说明了语言互指与 x-default、声明 canonical 和 Google 选择的区别，以及 sitemap 提交与读取字段。本需求按以上明确规则验收站点输出，后续效果以实际 GSC 数据记录。参考资料在 2026-11-30 核对。

```text
https://developers.google.com/search/docs/specialty/international/localized-versions
https://developers.google.com/search/docs/crawling-indexing/canonicalization-troubleshooting
https://developers.google.com/webmaster-tools/v1/sitemaps/submit
https://developers.google.com/webmaster-tools/v1/sitemaps/list
https://developers.google.com/webmaster-tools/v1/sitemaps
```

## 风险、回滚与关闭记录

整体回滚单位为本卡 PR，只回退本卡的语言标签/状态同步和相关测试改动，保留已合并 P0、目录与营销改动。回滚执行仍需 Coder 授权。GSC 登记与代码回滚分别留记录，通常仍可沿用同一干净 sitemap 地址，删除登记如确有需要应单独取得权限。

关闭时逐项补齐以下记录。

| 项目 | 根因或依赖 | 实际改动及影响链路 | 验证结果与限制 |
| --- | --- | --- | --- |
| SPA alternate 残留 | AppShell 未同步 hreflang，HomePage 卸载还原旧 og:url | 同一路由 effect 更新 canonical、完整语言组和最终社交标签，离开公开页时清理 | 修前残留已复现，修后 106 次客户端 head 检查通过，完整浏览器验收留在上线阶段 |
| 路由与语言同步 | provider 初始化与路由后续变动分离 | 显式语言导航更新会话状态，菜单主动选择继续保存偏好，菜单 URL 从 router 读取 | 修前 en/zh 不一致已复现，菜单、重挂载刷新、前进后退和偏好隔离通过 |
| sitemap 干净集合 | 已由 P0 #6 实现，后续 MCP 扩充公开页 | 复用现有生成逻辑，补全部公开路径的语言回归 | 85 loc 完整集合、GET/HEAD 零 feed 回源及 119 组服务端 GET/HEAD 通过 |
| GSC 提交 | 授权写入和 Google 处理 | 操作者执行后填写，准确地址和步骤已交付 | 尚未提交或回读，当前状态未知，留在授权上线验收阶段 |
| 文档隔离 | 内部需求禁止进入公开输出 | 本轮新增本文 | SPA 135 个文件、Worker 47 个输入及 7 个产物均扫描通过，相关标识零命中 |

GSC 覆盖异常、语言重复与公开页展示变化在上线后观察，保留卡面原始统计区间和太平洋时区口径。这些长期指标不作为本 PR 合并条件。

## 本轮评估验证记录

- 本轮实际改动限于新增本文和 Kandev 计划/流转记录，功能修复在开发阶段执行。
- 读取旧 HEAD、最新 main、相关调用入口、已有测试、构建配置和 CI。GitHub 只读查询确认 main、P0 已合并和开放 PR 为空。
- `node scripts/_check_docs_center.mjs` 在旧 HEAD 执行，结果为「文档中心 14 通过，0 失败」。这是源码静态断言，不代表新功能或最新 main 已通过运行时回归。
- 线上只读结果为 25/25 页面原始 HTML 符合既有语言规则，sitemap 85 个唯一公开 loc，详见本轮线上抽查。
- 本轮未执行功能测试、类型检查、构建、实际数据库验证或外部服务模拟验证。尚未进行浏览器 JS 导航验收、GSC 读写或新实现生产验收。
- 文档写入后必需章节和逐行空白检查通过，`git diff --check` 退出 0。旧 HEAD 与已核实 main 的 spa/src、worker、public、backend、vite.config.ts 中，对 internal-docs、本文文件名、`/api/docs` 和 import.meta.glob 的扫描均无命中。Vite 公开目录为 public，构建目录为 spa/dist，Wrangler assets 指向 spa/dist。最终 SPA/Worker 构建产物的隔离验收留在功能交付阶段。

## 本轮流转结果

需求评审与计划已完成。按用户指定调用 move_task_kandev，将当前卡移入开发中 `ce7108c3-7888-4c98-9347-512e71ef0989`，服务返回 CONFLICT，原因为本卡存在 active session。查询确认当前会话 `9d30f477-13b3-4e86-b9fa-9f4016bab1dd` 为 RUNNING，旧主会话为 CANCELLED。随后省略交接 prompt 再提交同一目标，仍得到相同拒绝，未获得延期流转回执。

任务尚未转入开发中，后续需在当前会话结束后由看板重新执行该移动。本文与任务计划保留完整开发交接，本轮未开始功能实现。

## 开发记录一 · 2026-12-01

本轮收到开发阶段明确指令后继续实施。已读取 P0 最终独立评审 PASS 和同 HEAD 的 CI 成功记录，并 fetch 最新 main。任务分支快进到 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，该 SHA 为本卡实际 BASE_SHA。通过 git merge-base 确认 P0 合并提交在基线历史中。此前流转错误作为历史记录保留。当前开发顺序为单会话串行。

第一项根因为 AppShell 仅更新 canonical，SSR 的 hreflang 在跨页后继续指向旧页面。先新增真实 AppShell、HomePage、I18nProvider 与 TanStack MemoryHistory 的客户端回归，修前首页进入中文定价页时，五个 alternate 均仍指向首页，测试失败。最小改动在现有 AppShell effect 中按 PUBLIC_PAGE_PATHS 和 LOCALES 生成当前语言组，离开公开页时移除旧组，同时清理应用/未知页残留的 canonical，公共路径使用现有规范路径。

同一回归发现首页组件卸载会恢复旧社交标签，导致定价页的 og:url 被写回首页。AppShell 在 resolvedLocation 更新后再次同步最终 head，修复导航生命周期的覆盖顺序。此项只同步已有标签，未调整首页营销正文。

服务端实现沿用基线。扩展 `_check_seo.mjs` 的公开路径/语言矩阵，客户端回归接入既有 `test:seo`。第一轮扩展测试插在 sitemap 后端请求计数区间内，导致计数被普通页面请求影响；将页面矩阵移至该独立断言之后，保留原有 sitemap 零回源断言。

第一提交前验证结果如下。

- `npm run test:seo` 退出 0，输出 SEO checks passed；Pricing SSR 与 React 原有回归通过；HomePage DOM checks passed，60 次语言渲染、12 次挂载/卸载；SEO navigation checks passed，93 次公开页 head 检查。
- `npm run typecheck:spa` 退出 0。两个修改测试脚本语法及 git diff --check 通过。
- 本地 HTTP/ASSETS、账号和无关后台组件采用模拟，实际执行真实 Worker、AppShell、HomePage、I18nProvider 和 TanStack 路由，DOM 为 linkedom。该结果属于运行时代码回归，完整浏览器视觉、真实登录与外部服务未在本项执行。
- 单独自审了 AppShell 路由输入、规范路径集合、meta effect、首页 effect 清理、页面语言组和现有 noindex 组件职责。第一提交仅覆盖网址标签生命周期，下一提交完成语言状态同步。


## 开发记录二 · 2026-12-01

本轮读回卡面为 IN_PROGRESS，前一阶段的流转错误保留为历史。工作流配置为开发完成后进入独立评审，独立 PASS 后进入「开 PR」阶段，由该阶段创建本卡唯一 OPEN PR。实际 BASE_SHA 为 `fb1aa987966ffebfb6466d345f4b69768d7148f7`，第一提交为 `f062a175db3d8a61d949ffee558cd65559892ee4`。最终 HEAD 记录在 Kandev 计划和开发交接中。

第二项根因为 I18nProvider 只在初始化时读取 URL lang，后续路由搜索参数变化没有更新正文和 html lang。修前真实路由由英文首页导航至中文定价时，断言期望 zh、实际 en。修复在现有 context 增加 setRouteLocale，直接复用状态 setter，由 AppShell 监听当前 searchStr 并传入已支持的语言。主动选择继续走 setLocale 保存偏好。菜单构造 URL 时读取 router 当前地址，保留其他查询参数与 hash。

受影响链路为路由搜索参数、I18nProvider 状态、页面翻译、html lang、桌面菜单语言以及 AppShell head 更新。完整客户端回归覆盖所有公开页、有效和无效语言、应用入口、详情往返、未知页、大小写及尾斜杠、四语菜单选择、前进后退和保存偏好隔离。刷新场景使用 provider 重挂载。实际执行 AppShell、HomePage、I18nProvider 和 TanStack Router，其余页面正文用读取同一 context 的简单标题组件承载，账号和无关后台组件使用适配器。DOM 为 linkedom。

服务端新增 17 路径乘以无参数、空 lang、无效 lang 和四种有效 lang，共 119 组 GET/HEAD。沿用 sitemap 的 85 个 loc 完整集合和零 feed 回源断言。test:seo 输出的 asset fetch/body failed 来自既有故障注入场景，各自断言通过。

第二提交自审已检查路由输入、菜单 replace、持久偏好、HomePage 清理、meta 生命周期及相关消费者。运行时代码只改 AppShell 和 I18nProvider。需求范围内复用现有 Worker、路由和 sitemap 实现。

### 已执行的本地验证

- `npm run test:seo` 退出 0。SEO checks passed，Pricing SSR 与 React 原有回归通过，HomePage DOM checks passed，60 次语言渲染和 12 次挂载/卸载，SEO navigation checks passed，106 次公开页 head 检查及菜单、刷新、前进后退、偏好隔离通过。
- `npm run test:i18n` 退出 0，1116 passed，0 failed。
- `npm run test:header-nav` 退出 0，header nav checks passed。
- `npm run test:docs-center` 退出 0，14 通过，0 失败。
- `npm run test:backend-origin` 退出 0，24 passed，0 failed，0 skipped。记账失败日志来自错误路径模拟。
- `npm run test:share-og` 退出 0，share OpenGraph checks passed。
- `npm run test:security-headers` 退出 0，39 通过，0 失败。
- `npm run test:desktop-menu` 退出 0，22 actions wired。
- `node --check scripts/_check_seo.mjs`、`node --check scripts/_check_seo_navigation.mjs` 与 `git diff --check` 已通过。
- package.json 和仓库均未配置 lint 命令或 ESLint/Biome 配置。

- `npm run test:agent-workspace` 退出 0，耗时 24.7 秒，包含 Hub 路由、robots 生命周期、账户/路由切换、导入错误恢复和分享回归。输出包含 MockTimers 实验 API 提示。
- `npm run typecheck` 退出 0，耗时 13.5 秒，SPA 和 Worker tsc 均通过，Wrangler types --check 输出 Types at worker-configuration.d.ts are up to date。
- `npm run build` 退出 0，命令耗时 9.0 秒，Vite 输出 built in 8.33s。构建包含字体路径解析和大于 500 kB chunk 的提示，现有字体复制插件输出已复制 20 个字体，随后确认 20 个 woff2、index.html、JS 和 CSS 均存在。
- 扫描 SPA 全部 135 个产物文件的路径与字节，internal-docs、本文文件名、卡号及本文标题均为零命中。

启动工作区套件、类型检查和构建前分别检查宿主机负载与内存。等待其他 Go/Node 重任务退出后串行执行，三项启动时 MemAvailable 分别为 22,445,068 / 21,428,328 / 22,347,112 kB，一分钟 load 分别为 1.00 / 1.52 / 1.51。

临时日志位于 `/tmp/koinote-gsc-seo-final.log` 与 `/tmp/koinote-gsc-validation/`。两个修前失败分别保存在 `/tmp/koinote-seo-navigation-before.log` 和 `/tmp/koinote-gsc-locale-before.log`。Worker 编译前另一次等待其他 npm 重测试结束，启动时一分钟 load 为 2.07，MemAvailable 为 22,263,908 kB。

执行已核实帮助参数的本地命令如下。

```bash
WRANGLER_LOG_PATH=/tmp/koinote-gsc-validation/wrangler ./node_modules/.bin/wrangler deploy --dry-run --env production --env-file /dev/null --outdir /tmp/koinote-gsc-validation/worker --metafile /tmp/koinote-gsc-validation/worker-meta.json
```

命令退出 0，末行输出 `--dry-run: exiting now.`。Wrangler 提示 production.vars 缺少顶层 BACKEND_URL 和 IMAGE_READ_FALLBACK_BASE。wrangler.jsonc 与实际基线一致，其中既有说明将 BACKEND_URL 配为 secret，真实生产绑定需在授权发布时核对。扫描 metafile 的 47 个输入及 7 个输出文件，内部文档路径、文件名、卡号和标题均为零命中。Markdown 产物为四语 CHANGELOG 和 Wrangler 生成的 README。源码检查确认公开目录为 public，Worker assets 读取 spa/dist，运行时没有本文 import、复制规则或 /api/docs 路由。SPA 和 Worker 隔离扫描结果分别保存在 spa-isolation.json 与 worker-isolation.json。

### 验证边界与上线交接

HTTP/ASSETS 和账号属于模拟验证，Worker、React 组件、翻译 provider 与路由执行了实际代码。真实数据库、真实登录和完整浏览器视觉未执行。前述 2026-11-30 生产只读抽查发生在本卡新实现之前。本卡新的生产版本、GSC 提交及回读需在授权发布后另行验收。GSC 操作者、实际提交时间、截图/API 回读和 userCanonical/googleCanonical 均待上线阶段补录。
