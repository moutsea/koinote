# koinote Agent 入口进 sitemap、发布后提交 IndexNow、robots 区分 AI 爬虫

## 交付与责任

- **卡片**：`fe5329b8-adcb-44c2-a109-abed3add1055`，「koinote Agent 入口进 sitemap 与 IndexNow」。来源为 2026-12-12 三站审查「设计打磨」第 8 项。卡面引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在本仓库 `main@29906c6` 中不存在，以卡面原文为验收依据。
- **决策取代**：前卡 `5f5d5cf0-13d4-463d-935b-b2a2289d18fd`（`internal-docs/koinote-agents-md-skill.md`）定的「两份 Markdown 不进 sitemap」由本卡取代。
- **原子性**：一张卡、一个 PR。三项改动目的相同，都是让搜索引擎和 AI 搜索爬虫发现并抓取公开入口：sitemap 收录什么、robots 放行谁、发布后主动通知。三项可以一次审清，回滚 PR 即恢复原状。卡面明确要求单卡单 PR，不拆卡，不建父卡或子卡。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责实现、逐提交自审、验证记录和唯一 PR。授权止于开 PR：不合并、不开自动合并、不部署、不在开发阶段向 IndexNow 发真实 POST。改动 `deploy.yml` 属于生产发布工作流，合并前需用户对当前 PR HEAD 明确授权。
- **分支策略**：`feature/koinote-agent-sitema-knh`，目标 `main`。评估基线 `origin/main` = `29906c6`。开工和开 PR 前重新 fetch main 并处理冲突。
- **依赖**：无前驱卡，`blocked_by` 为空。复用 wechatai 已上线的口径和实现（见「可复用实现」）。
- **风险级别**：中。理由：改生产发布工作流并调用外部服务；robots 写错会影响全站抓取。IndexNow 提交失败不得让部署失败或回滚。不涉及登录、计费、权限、数据库和用户数据。
- **Changelog**：用户确认 sitemap、robots 与 IndexNow 属于 SEO 内部改动，不写四语 CHANGELOG。

## 现状

- `worker/seo.ts` 的 `sitemapXml` 只输出 `PUBLIC_PAGE_PATHS` 的公开页（五个语言 URL，带 hreflang）、`LLMS_FILE_LASTMOD` 中的 `/llms.txt` 和 `/llms-full.txt`（无 hreflang），以及后端返回的可索引仓库 `/repositories/<id>`。`/agents.md`、`/SKILL.md` 由 `worker/agentDocs.ts` 生成，在 `routeSeoRequest` 精确路由，但不在 sitemap 中。
- `LLMS_FILE_LASTMOD`（`spa/src/seoMeta.ts:136`）同时驱动 `pageBody` 的页脚静态导航（`worker/seo.ts:366`）。页脚已经单独链接 agents.md 和 SKILL.md（`worker/seo.ts:443`）。两份文档如果直接加进这个常量，导航会出现重复链接。
- `robotsTxt`（`worker/seo.ts:1202`）只有一个 `User-agent: *` 组：`Disallow: /mcp$` 加 Sitemap 行。按注释，不挡 `/api/`，也不挡应用页。workers.dev 预览域整站 `Disallow: /`。
- 仓库中没有 IndexNow 证明文件，也没有提交脚本。生产发布在 `.github/workflows/deploy.yml`，由 CI 成功后的 `workflow_run` 触发，用 `cloudflare/wrangler-action@v3` 的「部署 Worker」步骤发布。之后执行「验活（站点）」步骤。`scripts/check_deployment_security.py` 会按步骤名解析这个工作流。
- 根目录 `public/` 是 Vite 的 publicDir，构建后进入 `spa/dist`，由 Worker ASSETS 提供。`/<key>.txt` 带扩展名，`routeSeoRequest` 末尾会把它原样转发给 ASSETS。

## 可复用实现（wechatai，已上线）

- `public/robots.txt`：搜索与答案引擎爬虫（`OAI-SearchBot`、`Claude-SearchBot`、`PerplexityBot`、`Bingbot`、`Googlebot`）放行；训练爬虫（`GPTBot`、`ClaudeBot`、`Google-Extended`、`CCBot`、`Applebot-Extended`、`Bytespider`、`Amazonbot`、`Meta-ExternalAgent`、`cohere-ai`、`Diffbot`）`Disallow: /`；其余走 `User-agent: *`。这是本卡说的「wechatai 既有口径」。
- `scripts/indexnow-submit.mjs` 与 `scripts/indexnow-submit.node-test.mjs`：从 `public/` 下唯一的 32 位十六进制 `.txt` 证明文件读 key；校验 URL 属于本站 HTTPS；每批最多 10,000 条；不跟随跳转；日志中脱敏 key；`--changed-since <旧 sitemap>` 只提交新增 URL 或 lastmod 变化的 URL，差异为 0 时成功退出，旧文件解析不出 loc 时报错。
- `deploy-edge.yml`：发布前用 curl 只读快照线上 sitemap（`continue-on-error`），发布成功且快照成功后运行 `--changed-since`（`continue-on-error: true`，`timeout-minutes: 2`）。

koinote 的 sitemap 由 Worker 动态生成，不在构建产物中。所以「新 sitemap」改为部署后从线上读取，其余逻辑照搬。

## 范围

1. **sitemap**：`/agents.md` 和 `/SKILL.md` 各输出一条 `<url>`。不带 `?lang=`，不带 hreflang，`lastmod` 取两份文档内容最近的实际变更日期（首版为 `2026-12-12`，即 `worker/agentDocs.ts` 的引入日期），不用构建时间。日期放在新的独立常量中（例如 `AGENT_DOC_LASTMOD`），不并入 `LLMS_FILE_LASTMOD`，避免页脚导航出现重复链接。
2. **robots**：`robotsTxt` 的正式域分支改为三组：
   - 搜索与答案引擎爬虫组（上述 5 个 UA）；
   - 训练爬虫组（上述 10 个 UA），`Disallow: /`；
   - `User-agent: *` 组。
   搜索爬虫组和 `*` 组都保持 koinote 现有规则：只写 `Disallow: /mcp$`，不挡 `/api/`，不挡应用页。保留 `Sitemap:` 行。workers.dev 预览分支不变。不照搬 wechatai 的 `/api/`、`/*?` 或登录页规则，因为 koinote 依赖 `?lang=` 规范网址和 `/api/` 渲染数据。
3. **IndexNow 证明文件**：生成一个随机的 32 位小写十六进制 key，新增 `public/<key>.txt`，内容只有 key，不带换行。key 本来就是公开验证值，不算 secret。不加进 `.env`、`wrangler.jsonc` 或 GitHub Secret。
4. **提交脚本**：移植 `scripts/indexnow-submit.mjs` 及其 node:test 用例。站点改为 `https://koinote.app`。`--changed-since <旧>` 的新 sitemap 来源改为部署后线上 `https://koinote.app/sitemap.xml`（可用 `--current <文件>` 传入，供测试和工作流复用）。保留 `--url`、`--file`、默认全量和 `--dry-run`。新增 `npm run test:indexnow` 并加进 `npm test` 链。
5. **deploy.yml**：在「部署 Worker」之前加只读快照步骤（`continue-on-error: true`，curl 设超时）。在「验活（站点）」之后加提交步骤，条件为发布成功且快照成功，设 `continue-on-error: true`、`timeout-minutes: 2`。不新增 secret、权限、依赖、重试或通知。`scripts/check_deployment_security.py` 若需要识别新步骤，只做最小补充。
6. **测试**：`scripts/_check_seo.mjs` 中把两份文档加进 sitemap 期望 URL 集合，断言它们有且仅有一个 lastmod、没有 hreflang；断言训练爬虫组为 `Disallow: /`、搜索爬虫组和 `*` 组没有 `Disallow: /api` 或 `Disallow: /` 整站禁止、`Disallow: /mcp$` 仍在；断言证明文件路径经 Worker 转发到 ASSETS 并返回 key 原文。
7. **文档**：在 `docs/DEPLOYMENT_SECURITY.zh.md`（或语义最近的部署文档）补一段：发布后自动提交变更 URL、失败不阻断发布、手动全量与单 URL 兜底命令、IndexNow 回执不等于已收录。公开文档只写 `public/<key>.txt`，不写 key 值。

## 不做范围

- 不改公开页、仓库条目、llms 文件的 sitemap 规则和 lastmod，不改 hreflang 或 canonical。
- 不给 agents.md、SKILL.md 加大小写或尾斜杠别名，不做 HTML 页面或 SPA 路由。
- 不接 Bing Webmaster API，不提交 GSC，不提交已删除的 URL，不做失败重试、队列、状态持久化或告警。
- 不改应用页的 `x-robots-tag` 策略，不挡 `/api/`。
- 不写 CHANGELOG（用户已确认）。

## 文件冲突面

`worker/seo.ts`（`sitemapXml`、`robotsTxt`）、`spa/src/seoMeta.ts`（新增常量）、`scripts/_check_seo.mjs`、`scripts/indexnow-submit.mjs`（新）、`scripts/indexnow-submit.node-test.mjs`（新）、`public/<key>.txt`（新）、`.github/workflows/deploy.yml`、可能涉及的 `scripts/check_deployment_security.py`、`package.json`（`test:indexnow` 和 `test` 链）、部署文档、本文档。

评估时开放 PR：#45（首页 CTA）改 `worker/seo.ts`，#40（首页统计）改 `worker/seo.ts` 和 `scripts/_check_seo.mjs`。两者的 diff 不涉及 `sitemapXml`、`robotsTxt` 或 sitemap 断言，冲突面只在同一文件。先合并的 PR 作为基线，后合并的一方 rebase，并保留对方的条目。#42 不涉及上述文件。没有其他开放 PR 改 `deploy.yml` 或 `package.json`。

## 验收标准

1. `GET /sitemap.xml` 包含 `https://koinote.app/agents.md` 和 `https://koinote.app/SKILL.md` 两条。各自只有一个日期格式的 lastmod，没有 `xhtml:link`。其余条目集合与改动前一致。HEAD 行为、`no-store` 和回源次数断言不变。
2. 正式域 `GET /robots.txt` 返回三组规则。训练爬虫组为 `Disallow: /`。搜索爬虫组和 `*` 组都保留 `Disallow: /mcp$`，没有 `Disallow: /api`，也没有整站 Disallow。`Sitemap:` 行仍在。预览域仍为整站 `Disallow: /`。
3. `/<key>.txt` 经 Worker 返回 200，正文等于 key。构建产物 `spa/dist/<key>.txt` 存在。
4. `npm run test:indexnow` 覆盖以下场景：新增 URL、lastmod 变化、旧条目缺 lastmod、未变 URL 不提交、删除 URL 不提交、差异为 0 时成功且不发 POST、旧文件无 loc 时失败且不发 POST、参数互斥、`--dry-run` 不发 POST、key 文件缺失或内容不一致时报错、非本站 URL 被拒、日志中没有 key 原文。
5. 工作流审查：快照在「部署 Worker」之前执行，失败不阻断；提交只在部署成功且快照成功时执行；提交失败不改变部署结论；没有新增 secret 或权限。`npm run test:deployment-security` 通过。
6. 本地用 `--dry-run` 对线上只读快照与本地 Worker 生成的 sitemap 运行 `--changed-since`，列出的 URL 至少包含 `/agents.md` 和 `/SKILL.md`，与人工 diff 一致，并记录条数。
7. `npm run test:seo`、`npm run typecheck`、`npm run build` 通过。PR 附命令结果、dry-run 证据、base/head SHA 和改动文件清单。

## 验证计划（本地，串行）

开工前检查 load、`MemAvailable` 和已有重活进程。依次运行 `npm run test:indexnow`、`npm run test:seo`、`npm run test:deployment-security`、`npm run typecheck`、`npm run build`，再做 dry-run。全量 `npm test` 在其余检查通过后单独跑一次，不与其他重活并行。

验证性质：Worker 测试中的后端和 ASSETS 为模拟响应。dry-run 只读线上 sitemap，不发 POST。真实 IndexNow 提交、Bing 回执和生产 robots 与 sitemap 回读属于上线后验收，不在开发阶段执行。

## 上线后验收（合并与部署由用户另行授权）

1. 合并后首次 main 部署：在 Actions 日志中核对快照步骤成功，提交步骤输出变更 URL 数和 HTTP 状态（200 或 202 为接受）。首次应至少包含 agents.md 和 SKILL.md。
2. 线上只读回读 `/robots.txt`、`/sitemap.xml`、`/<key>.txt`。
3. 回执只表示 IndexNow 已接受提交，不代表已收录。
