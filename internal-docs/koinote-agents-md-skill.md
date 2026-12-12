# koinote 发布 SKILL.md 与 agents.md 入口

## 交付与责任

2026-12-12 开发。顶层卡 `5f5d5cf0-13d4-463d-935b-b2a2289d18fd`（外部编号 `koinote-seo-geo-2026-12-10-03`，R3）交付一个 PR：公开 `/agents.md` 与 `/SKILL.md`，在首页、页脚和 `/llms.txt` 加入口。只新增两份面向 Agent 的公开说明及其发现入口，可一次评审、整体回退，判定为原子任务，不拆卡。

- **PR 负责人**：本卡「开发中」阶段的开发 agent。授权上限是开 PR，不合并、不部署、不做生产变更。
- **分支策略**：`feature/koinote-skill-md-age-k84`，目标分支 `main`。开工基线 `a52b8cf`（本地 `main` = `origin/main`）。
- **依赖**：无前驱卡，`blocked_by` 为空。R1 需求文档在「不做范围」中只登记了本卡范围，未提供 R3 正文；卡面描述与 R1 文档中的跨卡约定作为本卡验收依据。
- **风险级别**：低。只新增公开 Markdown 文本与入口；不涉及登录、计费、数据库、配置、部署。主要风险是文档事实与 `/docs/mcp` 漂移、或误把内部文档带进公开响应。

## 现状与可复用实现

- `/agents.md` 与 `/SKILL.md` 当前未注册，Worker 按带扩展名的未知静态资源处理并返回 404。
- 公开 MCP 事实集中在 `spa/src/mcpKnowledge.ts`（端点、连接名、令牌环境变量、四客户端配置块与官方链接）和 `spa/src/i18n/mcpKnowledge.ts`（定位、会员、作用域、边界、外部副作用文案）。`/docs/mcp` 由同一组常量渲染。
- `/llms.txt` 由 `worker/llms.ts` 生成固定公开索引，不经 ASSETS、不读账号数据。
- 首页由 `spa/src/pages/HomePage.tsx` 与 Worker `pageBody("home")` 双端渲染；页脚为 `spa/src/components/AppFooter.tsx`。两者均可直接使用 `<a href>`，无需注册 SPA 路由。
- SEO 测试 `scripts/_check_seo.mjs` 已用 esbuild 打包 Worker、模拟 ASSETS 并覆盖 `/llms.txt`、首页、未知内部文档 404；MCP 接线测试 `scripts/_check_mcp_wiring.mjs` 覆盖客户端配置与公开指南入口。

## 范围

1. **`/agents.md`**：说明 MCP 端点、Streamable HTTP + Bearer、令牌环境变量、会员门槛、四客户端配置（Codex、Claude Code、OpenCode、OpenClaw）与 `/docs/mcp/*` 指南链接、连接类型、只读验证、外部副作用和边界。
2. **`/SKILL.md`**：带 `name`、`description` YAML frontmatter 的可安装 Skill 表面；说明连接、读写流程、revision 校验、回收站语义、scope 与边界。
3. **路由**：Worker 在 `worker/seo.ts` 中精确匹配 `/agents.md` 与 `/SKILL.md`，返回 `text/markdown; charset=utf-8`，支持 GET/HEAD，1 小时公开缓存；内容由 `worker/agentDocs.ts` 从上述共享常量生成，避免与 `/docs/mcp` 漂移。`/agents.md`、`/skill.md` 大小写变体和尾斜杠不新增别名。
4. **发现入口**：`worker/llms.ts` 的 Public pages 增加两条 URL；首页 MCP 区域与页脚产品栏各增加 `agents.md` / `SKILL.md` 链接，文案由四语 `footer.agentDocs` 提供。
5. **测试**：`scripts/_check_seo.mjs` 验证两份文档 200、content-type、缓存头、HEAD、无 ASSETS 依赖、四客户端配置与 `/docs/mcp` 同源、frontmatter、首页与 llms.txt 入口、内部文档 404；`scripts/_check_mcp_wiring.mjs` 验证首页与页脚源码入口。

## 不做范围

- 不新增 HTML 页面、SPA 路由或 SEO 注册；不把两份 Markdown 加入 sitemap（非 HTML 公开页，卡面未要求）。
- 不改 `/docs/mcp` 正文、MCP 协议、工具注册、scope、计费或会员规则。
- 不改首页/页脚其余导航、结构或视觉；不新增服务、接口、数据库或部署配置。
- 不做 GSC 提交、IndexNow、生产验收或合并。

## 验收

1. `/agents.md`、`/SKILL.md` GET/HEAD 均为 200，content-type 为 `text/markdown; charset=utf-8`，HEAD 无正文，响应不依赖 ASSETS 或后端。
2. `/agents.md` 含文档与仓库 MCP 端点、四客户端配置块和 `/docs/mcp/*` 链接；与 `/docs/mcp` 共用同一组端点、客户端、会员、边界文案。
3. `/SKILL.md` frontmatter 可解析出 `name: koinote` 和描述；正文覆盖连接、revision、回收站、scope 与边界。
4. `/llms.txt`、首页静态 HTML、SPA 首页与页脚均含两份文档入口。
5. 公开响应不含 `internal-docs`、任务 ID、内部需求文本或真实令牌；本文件在 `/internal-docs/...` 仍为 404。
6. `npm run test:seo`、`npm run test:mcp`、`npm run typecheck`、`npm run build`、`node --check scripts/_check_seo.mjs`、`git diff --check` 通过；Wrangler 本地 HTTP 复核两份文档。

## 验证记录

### 2026-12-12 开发

- **基线与分支**：`main@a52b8cf`，工作分支 `feature/koinote-skill-md-age-k84`，未 rebase 其他卡。
- **改动文件**：新增 `worker/agentDocs.ts` 与本文；`worker/seo.ts` 注册两个精确路由；`worker/llms.ts` 增加两条 URL；`spa/src/pages/HomePage.tsx` 与 `spa/src/components/AppFooter.tsx` 增加入口，四语 `footer.agentDocs` 文案；`scripts/_check_seo.mjs` 与 `scripts/_check_mcp_wiring.mjs` 增加检查。
- **本地 HTTP（Wrangler 4.107.0 + `spa/dist` 构建产物，`npx wrangler dev --port 8799`）**：`/agents.md`、`/SKILL.md` 均 200，`Content-Type: text/markdown; charset=utf-8`，`Cache-Control: public, max-age=3600`；`/llms.txt` 200 且含两条新 URL；`/` 静态 HTML 含 `href="/agents.md"` 与 `href="/SKILL.md"`；`/skill.md`、`/AGENTS.md`、`/SKILL.md/` 均 404；`/internal-docs/koinote-agents-md-skill.md` 404。
- **真实浏览器（本地 headless WebKit）**：首页 MCP 区域显示 `agents.md`、`SKILL.md` 两个可见链接；页脚产品栏同时显示两个链接；点击首页 `agents.md` 后 URL 为 `/agents.md`，`document.contentType` 为 `text/markdown`，正文首行为 `# Koinote for agents`。
- **自动检查（全量重活串行，开始前 load 1.68、MemAvailable 22 GiB）**：
  - `node --check scripts/_check_seo.mjs`、`node --check scripts/_check_mcp_wiring.mjs`、`git diff --check` 通过。
  - `npm run test:seo` 通过：FAQPage 20、AI 助手 Worker 80、AI DOM 12、定价 SSR 四币种、定价 React 四语、首页 DOM 60 语种渲染、SEO 导航 207 个公开页；其中新增断言覆盖两份 Markdown 的 GET/HEAD、content-type、缓存、无 ASSETS 依赖、四客户端配置与 `/docs/mcp` 同源、frontmatter、llms.txt 与首页入口、内部文档 404。
  - `npm run test:mcp` 通过：MCP 接线 29 项、MCP 知识库 49 个工具 / 5 种 PAT scope / 4 种语言。
  - `npm run test:i18n` 通过：1748 项。
  - `npm run test:docs-center` 通过：16 项；`npm run test:header-nav` 通过。
  - `npm run typecheck` 通过：SPA、Worker 与 `wrangler types --check` 均无错误。
  - `npm run build` 通过：release announcement 生成，Vite 构建成功，20 个 KaTeX 字体复制完成。
- **公开边界**：`spa/dist` 中检索本文文件名与任务 ID 无命中；两份 Markdown 响应不含 `internal-docs`、任务 ID、内部需求文本或真实令牌；`/internal-docs/koinote-agents-md-skill.md` 为 404。
- **验证性质**：本地 Wrangler HTTP 与真实浏览器为实际运行验证；Worker 测试中的仓库与定价接口为模拟后端响应，不代表生产后端验收。未执行合并、部署、GSC/IndexNow 或生产环境验证。
- **剩余限制**：卡面引用的 R3 原始需求文档 `~/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md` 本机不存在；实现以卡面描述和 R1 文档的跨卡约定为准。两份 Markdown 未加入 sitemap（非 HTML 页，卡面未要求）；首页/页脚不随 `?lang=` 翻译 Markdown 内容，入口标签已四语化。
