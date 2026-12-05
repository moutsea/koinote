# Koinote Hub 目录说明与质量门槛收录

评估日期为 2026-11-29，时区 Asia/Singapore。登记卡为 e7d733ab-f890-42f2-954a-d96b14e534d4。本文件用于内部需求、实现和验收记录，只存于仓库根 internal-docs。

## 需求来源与已核对事实

需求依据为登记卡完整描述及 2026-11-26 前次只读评审。前次会话未修改代码、创建 PR 或落盘需求文档。本轮开始时工作区干净，分支 feature/koinote-hub-kn4，HEAD 为 7b5c59d1f8f99d9011c891f5cb889285a04da0a6。

本轮通过 git ls-remote 和 git fetch 核实远端 main 为 201df9a26308a143e8021ec341aba34a42256514，已包含 P0 卡 4b542254-bf8a-4106-b763-216b82bbddbf 的 PR #6。已比较两个 SHA 的全部文件清单及相关代码。P0 为详情页建立默认 noindex、异常回退、SPA robots 生命周期，并从 Worker sitemap 移除详情页回源。后端 /api/agent/repositories/sitemap 路由仍存在，当前返回所有公开仓库。P0 的实际生产部署结果在本轮未核实。

仓库外 /workspace/seo-reports/2026-11-26/koinote-audit 未挂载。登记卡中的 GSC 数据作为历史需求依据，未经本轮重新查询。近 28 日 13 次点击、1,239 次展示及详情薄页占比等指标均不作为实现验收的替代。

现有链路已核对如下。

- spa/src/i18n/agentWorkspace.ts 提供中、英、法、日四语目录文案。spa/src/seoMeta.ts 共用 title 与 description，Worker 基于这些字段生成 OG。
- spa/src/pages/AgentPublicRepositoriesPage.tsx 渲染目录首屏、来源/分类/可安装筛选和加载更多。worker/seo.ts 的目录首屏目前只包含简短介绍与公开仓库列表。
- spa/src/agentRepositoryDirectory.ts 定义 q、source、category、koiInstallable。现有分页通过 API nextCursor 完成。
- backend/internal/server/agent_repository_sharing.go 的公开快照包含 revision 与 publicationId。publicationId 能区分同一 revision 的再次发布。Fork 写入口要求终身会员，公开发布与撤回使用现有会话和管理员校验。
- backend/internal/server/koi_skill_management.go 的 requireKoiSkillUser 先核对 KOI_SKILL_TEST_ACCOUNTS，再对写操作核对终身会员。账号列表支持 *，文案因此应表达按账号开放，避免推断生产当前覆盖率。
- backend/internal/server/agent_repository_scan.go 与公开文件/blob 的扫描策略摘要和结果可复用。目录已有当前 curation revision 下的可安装校验逻辑，兼容性审查来自 koi_skill_reviewed_repositories.go。
- Clone 统计表示发起请求，无法证明下载或安装完成。首版质量门槛使用已校验可安装条目，不采用 Clone/Star 数字推断使用质量。

## 定位与授权

对外定位沿用已确认文本。

> 个人 AI 知识文档库：Markdown 写作与整理，并通过 MCP 让你的 Agent 安全检索、读取和修改文档。

英文可介绍 MCP-compatible agents，例如 Codex、Claude Code、OpenCode、OpenClaw。title、description、OG 应让首次访问者理解 Koinote 的用途。站内助手可在解释后沿用 Koi AI 名称。

免费版覆盖编辑、同步、图床、导出、分享。MCP 与站内 AI 助手等 Agent 能力要求终身会员。Skills 安装同时受账号开放范围约束。所有文字须符合当时服务端行为。

交付权限止于每张原子卡的独立评审和唯一 OPEN PR。任何后续工作流均须继承用户的禁止合并、禁止自动合并、禁止部署要求。生产观察只能在未来获授权发布后执行。登记卡完成仅表示评估和拆分登记完成。

## 原子拆分与登记

本需求有两个可分别交付的结果，目录入口内容和详情页资格机制。采用两张独立顶层卡，每张一个 PR，独立验收与回滚。资格判定的后端、页面和 sitemap 属于同一完整链路，保留在一张卡内评审。少量文案、内链及参数规则并入目录卡。

| 标识 | 标题 | 任务 ID | 范围 | 验收概要 | 唯一前驱 | 规模与风险 |
| --- | --- | --- | --- | --- | --- | --- |
| A | Koinote Hub 目录说明与参数页索引规范 | f3c51766-bee5-4e33-8e70-489641c16d41 | 原创首屏、四语 meta、条件披露、分类与用法、目录参数规则 | curl 可见说明，SPA 一致，裸目录/语言版可索引，筛选页规范化 | 无，main 已含 P0 | 中规模、低风险 |
| B | Koinote Hub 详情质量门槛与受控收录 | b1028d18-e5ac-467d-96d0-c7b3438e3024 | 运营清单、公开版本资格判定、原创详情正文、Worker/SPA/sitemap 接入 | 默认关闭，单样例全门槛通过才放行，失效自动关闭 | A | 中规模、中风险 |

两张卡均以 moutsea/koinote 的 main 为 PR base，各自使用独立 worktree 与 feature 分支。A 建议分支 feature/hub-directory-copy，B 建议 feature/hub-indexing-gate，以 Kandev 实际分配名称为准。开发前重新 fetch 并登记实际 BASE_SHA 与 HEAD_SHA。PR 负责人分别为该卡开发执行 agent，沿用 codex-review 配置 92d67037-1df0-4f19-bf5e-8cb0c4965f2b。

共享文件为 worker/seo.ts、scripts/_check_seo.mjs，详情文案可能共用 spa/src/i18n/agentWorkspace.ts。顺序固定为 P0 #6 → A → B，B 在 A 正式合入 main 后从该 main 开工。B 用 blocked_by A 和 start_when_unblocked=true 表达线性依赖。任务完成状态不能代替核对合并提交已在 main。A 的合并由用户另行决定。

P0 #6 已合并，仅作为只读基线。5f2448cd-ea52-42f8-aa1b-ad5d8b064b5e 与 4ff7da07-07a5-4184-838d-667c10661baf 的统计和归因工作保持独立，本轮对这些卡仅作范围识别。

## A 的实施边界与验收

A 只负责让公开目录说明产品用途、使用条件和浏览方式，并约束目录参数 URL。预期改动集中在目录页面、四语文案、共用 meta、Worker 目录分支、SPA meta 同步以及对应回归。范围外包括详情页放行机制、Clone/Fork/安装业务逻辑、计费、会员权益、支付、MCP 授权、站点首页、定价与指南实体。

1. /repositories 及 ?lang=zh/en/fr/ja 的原始 HTML 包含原创说明。介绍 Koinote 的个人 AI 知识文档库定位，以及 Hub 可浏览、预览和获取公开快照的用途。title、description、OG 与 SPA 导航后的内容一致。
2. 首屏可读地披露访客可浏览/预览，支持快照下载的条目可 Clone。Fork 与私有仓库需要终身会员并受功能启用和容量约束。安装到站内助手需要终身会员，是否可用以账号开放范围为准。兼容标识只代表存在合格条目，具体安装以预览结果为准。
3. 按既有写作、研究、开发等类别补充用途说明。说明 Clone 获取公开快照、Fork 保存独立副本、公开快照与 Git 协议的差异、上游更新需按现有入口确认，以及安装、启用和任务实际加载各自的含义。已有手动更新和同步功能须准确描述。
4. 中英法日含义一致。涉及免费/会员能力时使用上述口径。相关指南链接使用已有真实路由。省去不存在的自接图床、语义检索/RAG、双向链接/图谱/标签、自带 Key 免 credits 等能力表述。
5. 裸目录与合法 lang 单参数版本保持 index,follow，并保留 sitemap 中现有语言组。明确输出 index,follow 或沿用等价默认可索引行为均可，验收记录实际结果。
6. q/source/category/koiInstallable，以及将来输入的 page/cursor 等内容筛选或分页参数，保留可访问性并返回 noindex,follow。canonical 指向同语言裸目录。跟踪参数可剥离 canonical，继续按实际内容判断。无效语言参数沿用现有归一化策略。筛选组合与分页 URL 均不进 sitemap。
7. Worker GET/HEAD、直接打开与 SPA 从详情页/筛选页返回裸目录均验证 robots 清理，保留 P0 对详情页 ?file= 的规则和现有正常入口。
8. 验证桌面及窄屏阅读、筛选、清除筛选、加载更多、返回目录和原有 Clone/Fork/安装入口，说明应在列表失败时仍然可读。

A 的回滚单位为自己的 PR 提交。B 尚未交付时，A 单独运行依然满足以上验收。

## B 的最小方案与验收

B 只交付一个完整的可收录资格链路。采用后端源代码内的运营审核清单，默认空，每项显式 enabled，变更走普通 PR 审核。清单文件放在 backend/internal/server 的功能代码范围。此项属于原需求明确允许的等价收录配置，首版以现有数据完成判定。管理后台、运行时配置中心、新表/迁移、扫描队列、后台任务及自动生成原创内容均在范围外。

每个批准项至少保存 workspaceId、revision、publicationId、Koinote 原创说明、可核对的许可证文件路径与内容摘要。原创说明使用纯文本，至少 300 个去除 Unicode 空白后的字符，明确用途、使用示例和限制。字符数作为机器门槛，人工 PR 评审确认原创性与实际质量。许可证须与当前公开快照文件及声明一致。审核清单的增删、开关与修订操作写入本卡内部文档，使用本地测试样例演示，生产清单初始为空。

复用现有公开查询与校验实现，对详情和 sitemap 使用同一个资格判定。以下条件同时满足才允许放行。

1. 条目显式开启，仓库存在且当前公开，未删除，当前 revision 与 publicationId 均匹配批准项。
2. 原创说明达到 300 字符，并在 Worker 原始 HTML 和 SPA 正文中可见。普通用户提供的 description、文件、query 参数或 API 写入不能设置该批准项。
3. 许可证声明及批准项所指公开文件匹配。不得访问私有草稿作为公开证据。
4. 当前公开文件的敏感扫描记录齐全，扫描策略版本为当前值且全部通过。缓存缺失、过期、敏感命中均拒绝收录，复用既有扫描结果，读取收录资格时无需触发额外外部扫描任务。
5. 至少一个条目通过当前可安装校验，沿用现有 curation revision 和公开版本校验。未知、待校验或失效均拒绝收录。

后端公开响应只增加必要的批准结果和可展示原创说明。Worker 和 SPA 读取同一资格结果，缺字段按关闭处理。后端已有 sitemap 接口可增加只查询可收录项的模式，例如 indexable=true，并保留既有默认调用契约。新模式每项必须带显式可收录标识，Worker 对旧后端忽略参数返回的普通 feed 必须全部拒绝，以覆盖滚动发布兼容。

验收要求如下。

- 关闭、未登记、字数不足、许可证缺失/不匹配、扫描缺失/过期/敏感、可安装校验未通过时，详情正常可访问但维持 noindex，并从 sitemap 排除。
- 单个本地公开样例全部满足且开启时，规范详情 URL 的 GET/HEAD、robots 响应头、HTML meta 与 SPA 最终状态均允许 index，sitemap 仅包含该合格 URL。Worker 和 SPA 均展示同一原创说明。
- 任一门槛失败立即影响下次资格计算。重新发布、更换公开版本、撤回后同 revision 再发布、许可证变化、扫描策略变化或兼容审查失效均使旧批准失效。私有草稿编辑不改变既有公开快照资格。
- 开关关闭后的新响应为 noindex 且 sitemap 排除。沿用缓存时必须记录缓存传播上界并覆盖缓存过期后的验证，禁止新增持久资格缓存。
- ?file= 及详情筛选/安装参数继续遵循 P0 的 noindex 与 canonical 行为，即使规范详情页已合格也不放行这些参数 URL。目录本身保持 A 的可索引策略。
- 后端错误、超时、字段缺失和旧版响应保持 P0 的安全回退。sitemap 回源失败保留静态公开页清单。SEO 回源保持现有来源令牌及禁止跟随重定向规则，公开查询不附带用户 Cookie、Authorization。
- 发布者、普通会员和 Agent token 都无法通过现有内容 API 修改运营批准。原有浏览、文件预览、Clone、Fork、安装及会员拦截回归通过。

预期文件包括 agent_repository_sharing.go、agent_repository_directory.go、现有扫描和可安装逻辑的调用处、精简的审核清单/资格函数、worker/seo.ts、spa/src/agentRepositorySharing.ts、spa/src/pages/AgentPublicRepositoryPage.tsx 和对应测试。需要修改哪些共享文件由开发以实际调用关系收敛。B 可独立回滚到 A 与 P0 的基线。

## 验证、风险与资源

A 为低风险页面与 SEO 变更，主要风险是说明夸大权益、SSR/SPA 不一致及 robots 残留。B 为中风险，主要风险是旧版本审核误用、私有数据进入公开响应及 sitemap 与详情判断分叉。两张卡均不涉及实际金额、会员权益规则、支付渠道或 MCP 授权变更。

实施时串行运行 package.json 已存在的相关套件，至少涵盖 test:seo、test:backend-origin、test:agent-workspace、test:koi-skills、test:docs-center、test:i18n，按修改范围选择其余回归，并完成 typecheck 和 build。package.json 当前未配置 lint 脚本，记录该事实即可。新测试应执行实际生产函数或组件以捕获上述回归。

B 必须用隔离的实际 PostgreSQL 验证公开版本与撤回、同 revision 再发布、扫描/许可/兼容状态的查询结果、越权写入和 feed/详情一致性。复用既有 Go 集成测试启动方式，先核对现有 TEST_DATABASE_URL/测试帮助函数和 CI 命令，禁止使用生产数据库。R2/GitHub 等外部依赖可模拟，必须单独标记。Skip、仅 SQL 语法检查、伪造模型或设计示例均不能替代真实数据库结果。

Worker 的 HTTP/ASSETS 模拟验证、React 组件验证、真实浏览器交互、真实数据库与生产验收分别记录。生产 curl 和 GSC 趋势归未来授权后的验收，不能在本轮标为通过。搜索表现观察包括目录展示变化、薄页展示占比及被批准页面的内容质量和有效点击，均属于上线后指标。

每项问题关闭前记录根因、实际改动、上游/共用/下游链路、真实命令与输出、剩余限制。每个小 commit 单独自审，提交信息含对应完整卡号。最终独立评审覆盖实际 BASE_SHA 至最终 HEAD_SHA。

全局最多 4 会话，重测试/全量构建串行。每次重活前查看 load、MemAvailable 和已运行重任务，存在重活或可用内存不足 2 GiB 时等待并说明。禁止并行子 agent 或后台 AI。命令参数以仓库脚本和 help 为准。确需额外框架、队列、迁移或运行时配置时，先说明理由、成本并取得用户同意。

## 内部文档隔离与交接

Vite 使用 spa 为 root，public 为 publicDir，产物为 spa/dist。Wrangler 静态资源目录为 spa/dist，Markdown Text rule 只处理被模块引用的内容。当前公开文档由显式 React 路由与文案渲染，源码未发现 /api/docs 或自动扫描整个仓库 Markdown 的入口。

本文件保持在 internal-docs，应用代码不得 import/read/glob/copy 它，公开导航、sitemap 和 llms 也不得引用。开发验收须同时检查源码引用、SPA 产物、Worker 打包输入/输出，确认内部文档文件名、卡号和正文独有标识未进入 bundle 或 /api/docs。

A 负责将本评估文件随自己的 PR 交付，并在其中登记 A 的验证。新 worktree 可从登记卡工作区的 internal-docs/koinote-hub-directory-indexing.md 读取此文件。B 从包含 A 的 main 承接同一文档并追加自身记录。每张卡描述亦保存足以独立执行的验收摘要。

## 本轮实际结果

已完成任务描述、前次会话、仓库代码、公开文档入口、P0 diff 和远端 main 的只读核对。本轮仅产出内部需求文件和编排记录。

两张独立顶层卡已创建并登记上表。B 创建时提交 blocked_by=[A]、start_when_unblocked=true，成功回执保留延迟启动意图。A 已移入开发中，move_id 为 980ce44e-4c0e-4a35-b660-fdd7e2120478。启动回执显示全局会话为 4/4，已按容量排队，当前尚未运行开发。B 等待前驱。登记卡随后置为 COMPLETED。

跨卡依赖的二次核查受到工具权限限制。add_task_dependency 仅允许当前卡，list_related_tasks 对独立卡返回 FORBIDDEN。本轮依据 B 创建时的成功回执记录其依赖和延迟启动，没有绕过访问限制。

本地检查已通过文件位置、两张任务 ID、空白、应用源码无内部文件引用及既有脚本名称核对，git diff --check 通过。当前文件为未提交内部交付，由 A 复制并随功能 PR 提交。功能测试、构建产物隔离、数据库验证、外部服务验证、浏览器验收和生产验收均尚未执行。

## A 开发与验收记录

开发日期为 2026-11-29，时区 Asia/Singapore。本卡为 f3c51766-bee5-4e33-8e70-489641c16d41，使用 Kandev 分配的独立工作区及 feature/koinote-hub-6ee 分支。需求文件从登记工作区原样复制，以下为 A 的追加记录。

开工重新 fetch main，实际 BASE_SHA 与初始 HEAD_SHA 均为 201df9a26308a143e8021ec341aba34a42256514。本卡 blocked_by 与 blockers 均为空。P0 #6 已由 moutsea 合并，合并 SHA 与本卡基线相同。P0 的 PR 描述及原卡交接均明确记录独立评审 PASS，五项 CI 检查均为 SUCCESS。P0 的生产验收没有作为本卡开工前提，也没有在本轮重新验证。

登记基线 7b5c59d1f8f99d9011c891f5cb889285a04da0a6 至实际基线的差异只有 P0 提交，涉及 7 个文件、454 行增加和 70 行删除。本卡直接继承其详情页默认 noindex、文件参数 canonical、异常回退与 sitemap 清理。开放 PR #7 的 worker/seo.ts、scripts/_check_seo.mjs、scripts/_check_i18n.mjs 与本卡重叠，它的提交未作为本卡依赖或基线。

### 逐项根因、修改与链路

1. 原目录首屏只介绍发现工作流和安装 Koi AI，首次访客无法了解 Koinote 的用途及使用条件。四语 agentWorkspace 文案现补齐个人 AI 知识文档库、Markdown 写作整理、MCP 按授权检索读写、访客浏览与预览、可下载条目的 Clone、Fork 与私有仓库的会员/功能/容量条件、安装的账号开放与预览条件，以及免费和会员能力范围。Worker 与 React 使用同一组文本，列表加载失败时仍展示这些说明。
2. 原目录缺少分类用途与使用边界。沿用现有 8 个分类，补齐各分类用途、Clone 快照与 Fork 独立副本、Git 协议限制、GitHub 来源更新与个人副本同步边界、已安装技能的手动更新，以及安装、启用、按任务实际加载的区别。内容依据现有公开仓库、Fork、GitHub 同步、Skills 管理与运行时调用链核对。关联指南使用已有 /docs/mcp 与 /docs/ai-optimization 路由。
3. 原 publicPageMeta 直接复用过短的 hubIntro，SPA 只同步 title/description/canonical，OG 会停留在首个页面。目录现提供四语专用摘要并沿用共同标题函数，AppShell 在公开页导航时同步现有 meta 的 OG 与 Twitter 标题/摘要、OG URL、类型和语言。这一共同生命周期也覆盖离开 Hub 后进入其他公开页的清理，页面实体文案沿用原值。
4. Worker 原先对目录所有查询参数采用同一可索引策略。新增共用的 repositoryDirectoryNoindex 检查原始 URL 的 q、source、category、koiInstallable、page、cursor 是否出现，空值与非法值同样输出 noindex,follow。Worker 同时写 HTTP 头和专用 HTML meta，canonical 沿用现有合法语言归一化并剥离筛选、分页和跟踪参数。裸目录、合法语言版和仅跟踪参数继续使用默认可索引行为。sitemap 继续只包含原有 65 个静态公开 URL 和语言组。
5. SPA 需要在筛选变化与详情往返时保持索引状态一致。目录组件依据路由 searchStr 管理 data-repository-directory-robots，接管 Worker 节点并在清除参数或卸载时移除。详情组件继续使用 P0 的独立标记。调整或清除筛选时保留合法的显式 lang，避免语言版 canonical 因操作丢失。现有路由会把被校验拒绝的空值/非法筛选归一化为裸目录，浏览器最终地址已去掉参数时清理 noindex。

受影响链路为目录请求 → Worker 原始 HTML/响应头 → React 接管 → 筛选/详情/返回导航 → AppShell meta 同步。公开后端鉴权与列表接口、Clone/Fork/安装实现、容量与计费规则均未产生代码变更。本卡新增文本经过 Worker HTML 转义和 React 文本渲染。每处变更已自审上游输入、共用函数、下游页面及对应回归。

### 本地测试与构建的实际结果

以下最终命令均退出 0。重活前检查宿主机负载、MemAvailable 和已有重任务，最小可用内存仍高于 20 GiB，重测试和构建均串行。全程单 agent 执行。

- npm run test:seo 输出 SEO checks passed。新增 168 个目录 GET/HEAD 组合，覆盖默认、中英法日、无效 lang，筛选、空值、非法值、组合与分页参数、跟踪参数、四语正文/meta/OG/canonical。后端异常、503、无效 JSON、缺失数据与超时仍有原创说明。原 P0 的详情、file、异常回退、预览域名、robots.txt 和完整 sitemap 集合断言通过。
- npm run test:backend-origin 输出 tests 24、pass 24、fail 0、skipped 0。执行真实 Worker 入口与 HTTP 模拟，验证来源凭据隔离和禁止跟随重定向。最初沙箱运行只报告 3 个脚本级结果，未作为内部断言通过的依据，已在完整本地进程环境重跑确认 24 项实际用例。
- npm run test:agent-workspace 四段脚本通过。最终输出包含 agent workspace checks passed、repository robots lifecycle passed，以及 Repository HTTP Retry-After, 601-file resume, shared cooldown, cancellation and withdrawal checks passed。新增四语列表失败说明、目录 SSR meta 接管、原始参数、语言保留及清除筛选的组件断言。既有真实 React 组件、React Query 与实际路由解析器覆盖筛选、分类、分页、返回、Star、Clone、Fork、安装和账号隔离。API、会话与导航订阅为模拟适配器。
- PATH=/tmp/d43ace76-tools/go/bin:$PATH GOCACHE=/tmp/koinote-a-go-cache npm run test:koi-skills 通过。输出 ok koinote/backend/internal/server 0.006s，以及 Koi Skill UI passed，覆盖账号开放、安装预览、迁移、重试与账号隔离。使用本机 Go 1.25.0 执行现有 TestKoiImportRequestContract，真实 Go 解码器验证浏览器组件产生的请求格式，该测试未连接数据库。
- npm run test:docs-center 输出 文档中心：14 通过，0 失败。
- npm run test:i18n 输出 i18n: 963 passed, 0 failed，新增目录文案逐语言非空及缺译检查。
- npm run test:security-headers 输出 安全响应头：39 通过，0 失败。
- npm run test:share-og 输出 share OpenGraph checks passed。
- npm run typecheck 的 SPA 与 Worker tsc --noEmit 通过，Wrangler 输出 Types at worker-configuration.d.ts are up to date。期间发现并修正了保留 lang 的导航参数类型问题，最终完整重跑通过。
- npm run build 通过，输出 built in 与已复制 20 个字体到 assets/fonts。保留现有动态/静态混合导入及大于 500 kB 分包提示，构建没有错误。
- node_modules/.bin/wrangler deploy --dry-run --outdir /tmp/koinote-a-worker --metafile /tmp/koinote-a-worker-meta.json 完成本地 Worker 编译并输出 --dry-run: exiting now。此处只执行本地编译。
- 三个修改的检查脚本分别通过 node --check，完整 diff 通过 git diff --check。package.json 未配置 lint 脚本，lint 记为未配置。

依赖安装的第一次受限执行退出异常，随后按 package-lock.json 完成 npm ci，锁文件未改变。工作区测试的 shell 子进程、Skills 套件的 Go 路径、Wrangler 日志目录及浏览器监听分别遇到环境限制后完成对应重跑。最终结果采用重跑的成功记录，失败或仅有设计描述的过程均未计为通过。

### 浏览器、HTTP 与隔离验证

浏览器使用本机 Chromium，执行本卡生产 SPA 构建、真实 AppShell 和路由，以及打包后的 Worker fetch。HTTP 服务只绑定本地回环随机端口，公开仓库 API、会话、文件数据和 ASSETS 读取由本地适配器提供。匿名浏览器验证属于真实浏览器加模拟服务环境。

中英法日分别在 1365×900 与 390×900 完成 8 组页面交互，覆盖首屏条件、title/description/OG/canonical、分类/来源/可安装/关键词筛选、清除、加载更多、文件预览、Clone/Fork/安装入口、浏览器返回及列表错误后的正文。四语均无横向溢出，浏览器 pageerror 为空。已检查桌面截图及法语、中文窄屏首屏。

另在 390×844 补验直接打开 q 空值、q=null、非法 source/category、koiInstallable=false、page、cursor、语言与跟踪组合共 10 项，并验证详情 file 深链接 → 裸目录 → 定价 → 首页的 robots 和共享 OG 更新。空值与非法筛选被已有路由移除后，最终裸目录恢复可索引。page/cursor 保留在 URL 时维持 noindex,follow。浏览器脚本位于本机 /tmp/koinote-a-browser.mjs，报告与截图位于同前缀临时路径；可重复的 Worker/组件断言随本卡源码交付。

实际运行 curl 对本地 Worker 的 /repositories 与四个 lang 版本获取原始 HTML，均为 200 且包含相应语言原创说明。同五组 URL 加 page=2 的 HEAD 均返回 noindex,follow。后端 HTTP 为模拟服务，此结果不代表生产 curl 或真实公开仓库数据验证。

内部文档隔离检查通过。Vite 输出 132 个文件、Worker 输出 7 个文件和 44 个打包输入中，均没有 internal-docs、本文文件名、A/B 卡号及正文独有标识。Worker dry-run 的静态目录日志显示 135 个扫描项，文件级检查数为 132。源码检索未发现运行时引用本文或 internal-docs、自动导入整个仓库 Markdown、公开 /api/docs 文档路由。sitemap 的完整 URL 集合测试通过，源码与产物未出现本文进入 sitemap/llms 的引用。

### 验证范围与交付限制

本轮没有连接实际 PostgreSQL，没有向真实 GitHub、R2 或 Agent 服务执行业务请求，也没有执行生产验收。数据库与线上公开快照状态沿用已有实现，本卡没有数据库或业务逻辑修改。Skills 的 Go 契约测试仅验证实际解码器，浏览器与 Worker 测试中的公开内容和会话均为样例。生产 curl、账号灰度范围、真实外部服务兼容性与 GSC 观察留待未来获授权上线后验收。

每个提交信息包含 A 的完整卡号。最终 HEAD_SHA、唯一 PR 及远端 CI 结果以交付回执和该 PR 绑定记录为准。独立评审覆盖上述 BASE_SHA 至最终 HEAD_SHA 的完整 diff。PR 保持 OPEN，禁止合并、启用自动合并、部署和生产写操作的限制继续有效，后续工作流须继承。

## B 开发记录

本卡为 b1028d18-e5ac-467d-96d0-c7b3438e3024，工作区分支为 feature/koinote-hub-l6k。用户于 2026-12-05 明确豁免前驱最终提交的正式独立 PASS 要求，并确认前置条件满足。已 fetch main 并将干净开发分支快进至 ea756e6fc991dec44631c4c2874f8ce2a09265c4。该 BASE_SHA 包含前驱 PR #8 的合并提交 1c358755effd0c3545cbfe4cbb41ce278543b154。

### 判定与展示链路

1. 详情原来统一 noindex，缺少受控放行依据。新增 backend/internal/server/agent_repository_indexing.go 内的审核清单，生产初始为空。每项包含 Enabled、WorkspaceID、Revision、PublicationID、OriginalDescription、License、LicensePath 和 LicenseSHA256。匹配重复项时关闭资格。普通内容接口无法修改该源代码清单。
2. loadPublicAgentRepositoryForViewer 在现有只读 RepeatableRead 事务内调用共用判定。读取同一公开快照的版本、发布时间、许可证及文件摘要，核对 Unicode 非空白字符数至少 300、当前 blob 扫描策略及结果、现有可安装缓存的 rulesVersion 与当前 curation revision。敏感路径和元数据检查复用既有纯函数。未知、缺失、旧版本和任一失败均关闭。读取资格只访问数据库保存的证据。
3. 公开详情增加显式 indexable 和通过资格后才返回的 originalDescription。sitemap 的 indexable=true 模式只遍历启用的审核项，并调用同一个公开详情 loader。原来的无参数 feed 保持原字段和全目录行为。Worker 对 feed 的每一项要求 indexable 严格等于 true，并核对正整数 ID，过滤重复项。缺字段、无效 JSON、错误或超时时继续输出静态公开 URL。
4. Worker 与 SPA 共用 agentRepositoryIndexing.ts 处理显式结果、纯文本说明及参数策略。沿用既有不带查询参数的详情 canonical，仅裸详情可开启索引。file、安装、筛选、分页、lang 和跟踪参数详情均为 noindex，并 canonical 至裸详情。语言协商使用 Accept-Language，四语标签对应同一审核正文。A 的目录语言与筛选策略继续由原目录函数处理。
5. 原创说明经 Worker HTML 转义和 React 文本节点展示。详情 GET/HEAD 与 sitemap 每次重新回源，响应为 no-store，HTML 经既有安全头处理后另含 no-transform。SPA 使用现有 React Query 内存缓存。进入详情、从带参数的详情返回规范 URL、窗口重新聚焦或恢复联网时，页面重新读取公开快照。复核期间、离线暂停或请求失败时，页面使用 noindex 并隐藏原创说明。复核成功后按返回的资格展示。持续停留且没有刷新事件的页面会保留上次结果，直到下次复核。

### 审核清单维护与本地演示

- 新增条目前，读取当前公开详情的 workspaceId、revision、publicationId 和 license，并从同一公开快照读取许可证文件核对完整内容、路径及 SHA-256。许可证证据使用公开文件，私有草稿不参与批准。
- 编写原创纯文本说明，覆盖用途、实际示例和限制。机器检查去除 Unicode 空白后的字符数，PR 评审负责核实原创性、说明质量及许可证。将上述值写入审核清单的一项，明确设置 Enabled。启用、停用、删除和修改均走代码 PR 及既有发布流程。
- 停用时将 Enabled 改为 false，或移除对应项。新代码生效后下一次详情和 feed 查询会关闭资格。重新发布即使 revision 相同，也需要重新核对 publicationId。新版本审核不得沿用旧发布标识。
- 本地演示使用 TestAgentRepositoryIndexing。它通过现有仓库创建、发布、敏感扫描和安装兼容检查建立真实 PostgreSQL 样例，再在测试进程中临时启用审核项，调用真实公开 HTTP 路由验证详情和 feed。测试结束恢复空清单。测试中的 R2 使用现有模拟适配器，资格查询会断言没有新增对象读取。
- 隔离数据库使用本卡独占的 /tmp/koinote-b-indexing-pg PostgreSQL 16 实例，仅通过权限受限目录内的 Unix socket 连接，数据库名为 koinote_indexing_test。TEST_DATABASE_URL 指向该实例。禁止把此演示连接替换为生产库。

### 验证记录

实际验证跨 2026-12-05 至 2026-12-06，时区 Asia/Singapore。下面记录的最终命令均退出 0。后端使用 Go 1.25.0，GOCACHE=/tmp/koinote-b-go-cache，TEST_DATABASE_URL=postgres://kandev@/koinote_indexing_test?host=/tmp/koinote-b-indexing-pg。重测试前检查宿主机 load、MemAvailable 和已有重任务，发现其他仓库的全量测试后等待其退出，再逐项执行。最终各次开工可用内存均高于 20 GiB。

- backend 目录执行 go vet ./...，通过且无诊断输出。go build -o /tmp/koinote-b-server ./cmd/server 成功生成后端二进制。
- backend 目录执行 go test -race -count=1 -timeout 20m ./internal/server -run '^(TestAgentRepository|TestPublicAgentRepository|TestAgentWorkspace|TestKoiHub|TestKoiSkill|TestAllSQLPrepares)' -json。真实输出为包通过，用时 56.217s。82 个顶层测试、连同子测试共 1,245 项通过，失败 0、跳过 0。覆盖原有浏览、文件读取、Fork、发布撤回、扫描、安装兼容、公开快照、会员和 SQL 查询回归。
- 最终测试调整后重跑 go test -race -count=1 ./internal/server -run '^(TestAgentRepositoryIndexing|TestInternalAssistantGuideNotPublished)$' -v，输出 PASS、ok koinote/backend/internal/server 1.632s。资格测试含 33 个子场景，文档隔离含 12 个 GET/HEAD 子场景。对同 revision 再发布及撤回后再发布，先重新计算真实兼容结果，再验证旧 publicationId 仍无法放行，避免把兼容缓存待计算误作版本失效验证。
- npm run test:seo 输出 SEO checks passed，同时通过 80 组既有助手 GET/HEAD、12 组 DOM meta、60 组首页语言渲染、107 项公开页导航检查。新增四语合格详情 GET/HEAD、11 类参数 GET/HEAD、正文转义、旧 feed 拒绝、无效字段、去重、开关关闭和 feed 故障/超时断言。故障注入期间的 seo render failed 为被测预期输出。
- npm run test:agent-workspace 四段脚本全部通过，最终输出 repository robots lifecycle passed 及 Repository HTTP Retry-After, 601-file resume, shared cooldown, cancellation and withdrawal checks passed。新增实际 React 组件四语原创正文、参数切换、资格关闭和缓存数据刷新失败后的 noindex 检查。既有 Clone、Fork、安装、账号隔离与导航回归通过。
- npm run test:backend-origin 输出 tests 26、pass 26、fail 0、skipped 0。真实 Worker 入口加 HTTP 模拟覆盖来源凭据、用户凭据隔离和重定向规则。
- npm run test:koi-skills 输出 ok koinote/backend/internal/server 0.007s，以及 Koi Skill UI passed，覆盖账号开放、设置、安装预览、迁移、重试和账号隔离。此脚本内的 Go 请求契约检查独立于上述真实数据库回归。
- npm run test:docs-center 输出文档中心 16 通过、0 失败。npm run test:i18n 输出 1147 passed, 0 failed。
- npm run typecheck 的 SPA 和 Worker tsc --noEmit 通过，Wrangler 输出 Types at worker-configuration.d.ts are up to date。最终格式整理后完整重跑通过。package.json 的 lint 项为未配置，Go 文件通过 gofmt 核对，三个修改的 JavaScript 检查脚本通过 node --check，git diff --check 通过。
- npm run build 输出 built in 6.40s，并复制 20 个 KaTeX 字体。构建保留现有字体路径、混合导入与大分包提示。Worker 使用 node_modules/.bin/wrangler deploy --dry-run --outdir /tmp/koinote-b-worker --metafile /tmp/koinote-b-worker-meta.json 编译，输出 --dry-run: exiting now。
- 内部隔离检查遍历 SPA 136 个文件、Worker 7 个文件及 48 个 Worker 打包输入，文件名、卡号与内部正文标记均未进入产物。运行时源码也通过引用检查。现有 public_docs_test.go 增加本文件路径，实际路由返回 404。Worker 的内部路径、sitemap 和 llms 断言通过。

实际数据库测试使用独占 PostgreSQL 16，R2 对象服务和 GitHub 使用测试适配器。资格查询额外 R2 读取数为 0。Worker/React 套件执行实际入口及组件，HTTP/API 采用模拟响应。浏览器使用 Chromium、实际生产 SPA 构建和 Worker 入口，ASSETS 从本地构建目录读取，服务只绑定回环地址。中英法日分别在 1365×900 与 390×900 完成 8 组，覆盖合格正文和 robots、参数 canonical、目录往返、关闭开关、后端错误、文件预览和 Clone/Fork/安装入口。横向溢出及 pageerror 均为 0，已查看中文窄屏和法语桌面截图。真实 curl 对本地 Worker 验证详情 GET/HEAD 的 200 与 index,follow，并验证 sitemap 开关。

浏览器脚本、报告和截图保存在 /tmp/koinote-b-browser.mjs、/tmp/koinote-b-browser-report.json 与同前缀图片。主要命令输出保存在 /tmp/koinote-b-*.log，真实数据库完整 JSON 输出为 /tmp/koinote-b-go-regression.jsonl。可重复的业务与页面断言随源码提交。

首轮测试数据曾违反扫描字段的成对空值及策略摘要约束，已按真实数据库约束修正并重跑。另修正了既有 no-transform 头和首尾空白处理的测试预期。隔离扫描曾将已有公开路由隔离测试中的内部路径误判为运行时引用，核实其用途后将检查限定至运行时源码，同时保留产物与 HTTP 断言。最终结果采用以上成功重跑记录。

npm ci 按原 package-lock.json 安装 389 个包，审计输出为 51 项依赖问题，包含 4 moderate、46 high、1 critical。本卡没有依赖版本改动，该审计结果作为既有依赖限制记录。真实外部 R2/GitHub、生产 curl、生产灰度范围及 GSC 效果仍待上线验收。生产审核清单为空，测试临时批准由 cleanup 恢复。交付遵循本次用户“不要另开 PR、不要合并”的指令，开发成果提交到现有任务分支，进入独立评审。

提交前自审覆盖公开快照事务、扫描缓存、安装兼容缓存、内容 API 授权、Worker 回源和渲染、SPA 缓存生命周期、参数 canonical 及内部需求文档隔离。最终 HEAD_SHA 以任务交付回执为准。

### B 返工验证（2026-12-06）

评审在 5ef33d4 上复现了两条路径。从文件预览后退到规范详情时，组件保持挂载，详情查询也沿用原缓存。同 revision 重发已使公开 API、Worker 和 sitemap 撤销资格，SPA 却没有发起详情请求。另一条路径是离线从目录重访，React Query 保留了上次成功的数据，暂停中的请求也满足原来的展示条件。

详情组件现使用同一个查询在返回规范 URL 时重新读取公开快照。从返回的首帧到请求结束，robots 和原创正文共用关闭状态。离线暂停及刷新失败同样关闭，成功后采用当前发布的审核结果。该改动保留了文件预览、安装和 Clone/Fork 操作所用的组件状态与查询键。

- 组件回归使用真实 React Query 和模拟 API。两条新增断言在修前分别得到在线请求数 0、离线 robots 为 `index,follow`。修后 `npm run test:agent-workspace` 通过，覆盖后退时恰好一次查询、慢响应期间隐藏旧正文、重发撤销，以及重连后恢复仍有效的批准。
- 隔离 PostgreSQL 16 的相关 Go 回归使用 `-race -count=1`，83 个顶层测试，含子测试 1,258 项通过、0 失败、0 跳过。R2 和 GitHub 使用测试适配器。
- 复用评审样例，通过本机 PostgreSQL、Go HTTP、Worker 和构建后的 SPA 在 Chromium 中重走两条路径。同 revision 重发后，从 LICENSE 后退发出 1 次详情请求，页面得到 `noindex`，旧正文消失，sitemap 已移除该 URL。断网从目录重访同样是 `noindex` 且无旧正文，重连拿到已撤销的响应后仍保持关闭。两项测试均通过，日志为 `/tmp/koinote-b-rework-live.log`。生产验收留给上线阶段。
- SEO、后端来源（26 项）、Koi Skills、文档中心（16 项）、四语文案（1,147 项）、完整类型检查、Go vet、后端与 SPA 构建及 Worker dry-run 均通过。仓库未配置 lint。新构建包含 136 个 SPA 文件、7 个 Worker 文件及 48 个 Worker 打包输入，均未检出内部文档标记。模拟页面 API 下的四语桌面和手机 Chromium 交互共 8 组通过。
