# Koinote MCP 笔记场景覆盖与品牌提及

本文件只用于内部需求、开发交接与验收记录，放在仓库根 `internal-docs/`。禁止复制到 `docs/`、`doc/`、`public/`，禁止被应用代码 import/读取，不得进入前端或 Worker bundle、sitemap、llms 索引或 `/api/docs`。

## 评审结论

- 评审日期 2026-12-13（Asia/Singapore）。登记卡 `98dd88d8-4f12-4464-9276-89036e46e285`，外部编号 `aeo-n1-20261213`，标题「MCP 笔记场景覆盖与品牌提及」。
- 卡面范围含两件互不相干的事：站内新增 MCP 场景问答页（代码 PR），以及站外目录站与对比站核查和提交（运营操作，产出收录清单）。两者的评审人、回滚方式和验收证据都不同，塞进一张卡无法一次审清，因此拆成两张独立顶层卡。登记卡评估后置 COMPLETED，只作登记。
- 两张卡可并行，不设 `blocked_by`。目录站提交指向首页和 `/docs/mcp`，不依赖新问答页上线。
- 授权上限：A 到开 PR 为止，不合并、不部署；B 只做免费提交，规则见下文。两卡均不得合并或部署，此限制须传递到后续阶段。

## 需求来源与缺口

- 卡面背景：2026-12-13 ChatGPT 推荐探测。中英文问题「支持 MCP 的 AI 笔记」给出的名单是 Notion、Obsidian、AFFiNE、Anytype、Joplin，koinote 未出现。探测引用源含 Ignlab Launch。
- 卡面引用的 CodeByAi 仓库 `docs/dev-requirements/aeo-baseline-2026-12-13.md` 与探测报告在本机所有 CodeByAi 工作区的 Git 历史中均未找到。同日 wechatai 的基线 `internal-docs/aeo-baseline-2026-12-13.md`（另一仓库）记录了相同缺口，并给出了可复用的目录站清单格式。本文以卡面描述为准，探测原句按卡面口径使用。
- 用户在评审中确认：
  1. 场景页采用问答子页 `/questions/mcp-ai-notes`，复用 `/questions` 机制。
  2. 站外按既有长期规则执行：自有产品可向目录站提交；只交免费站，跳过付费、强制徽章、互换链接、先点赞类要求；提交前查重（站内搜索加收件箱）；浏览器类（JS 表单、上传、登录、验证码）由 Muse 执行，脚本类由用户那边的脚本提交；需要新账号、付费或徽章的停下交用户，不擅自注册或付费。
- 「五语先行（现有四语加回退）」按现有公开页机制理解：zh/en/fr/ja 四个 `?lang=` 版本加无参数默认版（x-default），共 5 个 URL。

## 拆分清单

| 卡 | 标题 | 任务 ID | 规模 | 风险 | 依赖 |
| --- | --- | --- | --- | --- | --- |
| A | koinote 新增 MCP AI 笔记问答页 | 见下文「编排记录」 | 小到中 | 中 | 无 |
| B | koinote 目录站与对比站收录核查与免费提交 | 见下文「编排记录」 | 中（站外操作为主） | 中 | 无 |

### A：新增 `/questions/mcp-ai-notes`

**范围**

1. 在 `spa/src/publicQuestions.ts` 的 `PUBLIC_QUESTION_IDS` 追加 `mcp-ai-notes`，补四语 `question`、`answer`、`body`、`links`。问题措辞对齐探测原句，例如 zh「有哪些支持 MCP 的 AI 笔记工具？Koinote 支持吗？」、en「Which AI note-taking apps support MCP? Does Koinote?」。答案首句直答：Koinote 提供官方托管 MCP 端点。
2. 正文写清：
   - 接入方式：Streamable HTTP 端点 `https://koinote.app/mcp`，文档 PAT 作 Bearer 凭证，只读、读写、仅发布三种令牌，需要终身会员；只支持 OAuth、不能设 Bearer 请求头的客户端不能直连。
   - 工具兼容：Claude Code、Codex 链接到现有 `/docs/mcp/claude-code`、`/docs/mcp/codex`。Cursor 没有专属指南页，只能按「支持远程 Streamable HTTP 与自定义请求头的通用客户端」描述，开发时必须用 Cursor 官方文档核对其 `mcp.json` 是否支持 `url` 加 `headers`，核对不到就不写 Cursor 可用，并在 PR 说明。
   - 与 Notion、Obsidian 的差异：只复用 `spa/src/publicCompare.ts` 已核实的事实（Notion 官方托管 MCP 走 OAuth；Obsidian 无官方 MCP，只有社区插件），并链接 `/compare/notion`、`/compare/obsidian`。不新增竞品事实，不提 AFFiNE、Anytype、Joplin。
3. `QuestionLinkPath` 加入 `/compare/notion`、`/compare/obsidian`，必要时加 `/compare`。
4. `spa/src/seoMeta.ts` 的 `PUBLIC_PAGE_LASTMOD` 补 `mcp-ai-notes` 的实际日期。sitemap、canonical、hreflang、FAQPage、`/llms.txt` 题目列表、`/questions` 索引都由现有机制自动带上，开发时逐项读回确认，不另写分支。
5. 测试：`scripts/_check_seo.mjs` 与 `scripts/_check_i18n.mjs` 里写死的题数 10 改为 11；为新页加断言：四语加默认版 200、FAQPage 单题且与可见文本一致、正文含 `https://koinote.app/mcp` 与两个 compare 链接、sitemap 含 5 个 URL、llms.txt 含英文题目。
6. 四份 `CHANGELOG*.md` 的 `[Unreleased]` → Added 各补一条，条目数与分类一致。

**不做**：独立落地页或新路由类型；Cursor 指南子页；新竞品对比页；修改其余 10 题、`/compare`、`/docs/mcp`、首页和定价页；改 MCP 协议、鉴权或计费；`/llms-full.txt` 结构调整（若其已遍历问答则随之变化，不另改）；GSC 提交或 IndexNow 手动推送。

**验收**

- 本地 Worker/预览下 `/questions/mcp-ai-notes` 及 `?lang=zh|en|fr|ja` 返回 200，canonical 正确，5 条 hreflang，FAQPage 一题且与正文逐字一致。
- sitemap 含该页 5 个 URL；`/llms.txt` 列出该页英文题目；`/questions` 索引显示 11 题。
- 文案事实与 `spa/src/mcpKnowledge.ts`、`publicCompare.ts` 一致；不承诺语义检索、RAG、OAuth 直连、被 AI 收录或推荐。
- `npm run test:seo`、`test:i18n`、`test:docs-center`、`test:changelog`、typecheck、build 串行通过。生产 200 与 sitemap 读回属于上线后验收，本卡不能标为已通过。

**分支与冲突面**：基线 `main`（评估时 `e231bbd`），Kandev 新工作区分支，一个面向 `main` 的 PR。改动文件 `spa/src/publicQuestions.ts`、`spa/src/seoMeta.ts`、`scripts/_check_seo.mjs`、`scripts/_check_i18n.mjs`、四份 CHANGELOG。看板上「问答页按探测问题扩量」类卡若属于 koinote 并同样修改 `publicQuestions.ts` 与题数断言，则谁先合并谁为基线，后合并方 rebase 后按实际总题数改断言。A 负责把本文件随 PR 提交。

**PR 负责人**：A 卡「开发中」阶段的开发 agent，负责事实核对、实现、测试证据和单一 PR；「待评审」阶段独立评审；合并由用户决定。

### B：目录站与对比站收录核查与免费提交

**范围**

1. 目标站以探测引用源为准：Ignlab Launch 必查；参照同日基线补查 Toolify、AlternativeTo、Product Hunt、AIbase（含其 MCP 目录）、SaaSHub、Futurepedia；MCP 专门目录（如 mcp.so、Smithery、Glama）若接受远程 HTTP 服务也纳入核查。其他站点须注明来源理由，不为凑数加站。
2. 每站记录：核查入口与日期、是否收录、详情页 URL、现有描述是否准确（定位、免费与会员边界、MCP 端点）、提交或更正方式、是否免费、是否要求账号/徽章/互换。
3. 提交执行规则（用户确认的长期规则）：先查重（站内搜索加收件箱）；只交免费站；跳过付费、强制徽章、互换链接、先点赞；浏览器类交 Muse，脚本类交用户脚本；需新账号、付费或徽章的停下交用户。已收录但描述错误的优先走更正。
4. 统一提交文案取自现有公开文案：定位句「个人 AI 知识文档库：Markdown 写作与整理，并通过 MCP 让你的 Agent 安全检索、读取和修改文档」及英文对应句，免费版能力与终身会员边界，官网 `https://koinote.app`，MCP 文档 `https://koinote.app/docs/mcp`。不写售价数字，不承诺未上线能力。
5. 产出 `internal-docs/koinote-directory-listings-2026-12.md`：收录清单、提交回执或待办、交给用户的事项。通过一个只含该内部文档的 PR 交付。

**不做**：付费提交、软文或品牌提及采购、刷评或代写评价、注册新账号、任何站内代码或页面改动、CHANGELOG（纯内部）。

**验收**

- 清单落盘，覆盖范围内全部站点，每站有核查日期和结论，403/验证码等无法核查的如实标注。
- 可免费且无需新账号的站点已提交或已更正，记录回执（确认邮件、提交成功页或站内状态）；转交 Muse 或用户脚本的列明交接对象与状态；需用户决定的单列。
- 不把「已提交」写成「已收录」；收录生效属于后续观察。

**分支与冲突面**：基线 `main`，只新增上述内部文档，与 A 无文件冲突。

**PR 负责人**：B 卡「开发中」阶段的 agent，负责核查、在授权范围内提交、记录和单一内部文档 PR。

## 资源约束（两卡共用）

全局会话上限 4，全量测试和构建串行。开工前看 load 与 MemAvailable，已有重活或可用内存 <2 GiB 就等待并说明。禁止并行子 agent 或后台 AI。命令参数以仓库 `package.json` 和 help 为准。不新增框架、队列、重试机制、迁移或配置。

## 编排记录

2026-12-13 用 create_task_kandev 创建两张独立顶层卡，均在 workflow `1a609d7f-8fc7-4fea-a5d9-3c5cf9c0ceef` 的开发中步骤 `ce7108c3-7888-4c98-9347-512e71ef0989`，repository `0c869e74-317c-486e-b25c-aaf15df014d4`，base `main`，独立新工作区，无 parent_id、无 blocked_by：

| 卡 | 任务 ID | external_id |
| --- | --- | --- |
| A koinote 新增 MCP AI 笔记问答页 | `add30aec-6a5f-4f43-8934-6bfab890aca2` | `aeo-n1-20261213-cardA` |
| B koinote 目录站与对比站收录核查与免费提交 | `459fa2a2-e0d9-4923-b0f5-371e86de627b` | `aeo-n1-20261213-cardB` |

创建回执状态均为 CREATED，实际开工由工作流按全局会话容量调度。看板上同名的「问答页按探测问题扩量」（`812b0cc2`）属于另一仓库（`7be86b53`），与 A 无文件冲突。

本文件在登记卡工作区未提交。A、B 新工作区从 `main` 建出，看不到这份文件：A 开工时须从登记卡工作区 `/var/lib/kandev/tasks/mcp_7gsqeh0a/moutsea-koinote/internal-docs/koinote-mcp-notes-aeo.md` 复制并随自己的 PR 提交；B 读取同一路径，只在自己的清单文档中引用。两卡描述已带足够独立执行的摘要。

本轮只做需求评估与编排：读取了卡面、仓库公开页注册表、问答与对比页实现、llms 索引、测试脚本和同日 wechatai 基线。没有运行测试、构建、站外核查或提交，上述内容均为计划，不构成已验证实现。登记卡随后移入完成列，只作登记。
