# 首页模板展示区（设计打磨第 5 项）

> 内部文档，仅放 `internal-docs/`，不得进入 `docs/`、`public/`、文档 bundle 或 `/api/docs`。

- Kandev 卡：f5af0887-0815-49a4-a90c-270b80d2b2fc
- 仓库：moutsea/koinote；基线分支 `main`（评估时 HEAD 23fe7a0）；工作分支 `feature/koinote-po0`
- 需求来源：`docs/dev-requirements/design-polish-2026-12-12.md` 第 5 项（文档在 nuc 主机上，不在本机；以下为卡面原文转述）。
  - 背景：模板索引已有 5 个可直接编辑的详情页，首页只有首屏一个“试写示例”CTA，没有展示区。
  - 做什么：首页加模板展示区（模板卡片 + 一句话说明 + 试写入口），链到模板详情页；与功能卡区、MCP 区顺序协调。
  - 验收：首页可见模板展示区且可达详情页；Worker 边缘注入的静态正文同步。
  - 守住不动：不改模板详情页功能；不编造模板数量与说明，内容从现有模板数据取。

## 1. 现状（已读代码）

- 首页 `spa/src/pages/HomePage.tsx` 区块顺序：首屏（含 `/templates/meeting-notes` 试写 CTA）→ 功能卡区（6 张，3 列）→ MCP 区 → FAQ。
- 公开模板数据 `spa/src/publicTemplates.ts`：`PUBLIC_TEMPLATE_IDS`（5 个免费模板）、`publicTemplatePath(id)`、`templateGallery[locale]`（zh/en/fr/ja），其中 `title`、`description`、`browse`、`trySample` 及 `examples[id].heading / description` 均已存在 4 语文案。
- `/templates` 列表页（`PublicTemplatesPage`）和 Worker `case "templates"` 已经用同一份数据渲染卡片，可直接复用写法。
- Worker 首页静态正文：`worker/seo.ts` `case "home"`（约 433 行），当前只有指向 meeting-notes 的一个链接。

## 2. 原子性判定

当前卡是原子任务：只做“首页加模板展示区”一件事，SPA 区块与 Worker 静态正文是同一功能的两端，一个 PR、可独立回滚。不拆卡，不建子任务。

## 3. 范围

做：
- 在首页功能卡区与 MCP 区之间新增模板展示区：区块标题用 `templateGallery[locale].title`，导语用 `description`；按 `PUBLIC_TEMPLATE_IDS` 渲染 5 张卡片，每张显示 `examples[id].heading` + `examples[id].description`，入口文案 `trySample`，链到 `publicTemplatePath(id)`（保留 `keepPublicLocale`）；区块末尾链到 `/templates`（文案 `browse`）。样式复用 `PaperCard`、`PageContainer` 与现有区块间距。
- Worker `case "home"` 在 MCP 段之前加同内容的 `section`：标题、导语、5 个模板标题链接 + 说明、`/templates` 链接。
- 测试：在 `scripts/_check_seo.mjs` 加断言，4 种语言 SSR 首页均含 5 个模板详情页链接与 `/templates` 链接，文案取自 `templateGallery`。
- 四份 `CHANGELOG*.md` 的 `[Unreleased]` 各加一条 Added（用户可见改动）。

不做：
- 不改模板详情页、`/templates` 列表页、`publicTemplates.ts` 数据与文案（如确需新增区块文案先回报）。
- 不改首屏 CTA（PR #45 正在调整其层级），不改功能卡区与 MCP 区内容。
- 不展示会员模板，不新增模板数量或说明文字。
- 不加新埋点事件；不合并、不部署。

## 4. 验收标准

1. 4 种语言首页（`/?lang=zh|en|fr|ja`）可见模板展示区，位于功能卡区之后、MCP 区之前；显示 5 张卡片，标题与说明与 `templateGallery` 一致。
2. 每张卡片的试写入口可达对应 `/templates/<id>` 且保留语言参数；“查看全部模板”可达 `/templates`。
3. Worker 返回的首页 HTML（不跑 JS）含同样的 5 个详情页链接和 `/templates` 链接。
4. 移动端单列、宽屏不出现残行难看的布局（5 张卡建议 sm 2 列 / lg 3 列或 5 列紧凑排布）。不要求截图或富媒体测试链接（2026-12-12 主会话确认）：以实测 HTML 证据判定，即本地 Worker `curl` 首页返回 200、正文含 5 个详情页链接与 `/templates` 链接、原有 JSON-LD 仍齐全，并核对 SPA 源码中的栅格 class。把 curl/读取结果写进卡面后判 PASS。
5. 检查通过：`scripts/_check_seo.mjs`、`npm run test:changelog`、SPA 类型检查与构建（如有 `scripts/_check_home_page.mjs` 一并跑）。重活串行，开工前看 load 与 MemAvailable。
6. 验证记录区分：本地 Worker 模拟请求验证、构建/类型检查、生产验收（不在本卡范围）。

## 5. 风险

风险级别：低。不涉及计费、权限、数据库与后端。
- SEO：首页新增 5 条内链，均指向已在 sitemap 的公开页，无新增 URL。
- 文案一致性：直接取 `templateGallery`，避免两端漂移；SPA 与 Worker 需用同一顺序 `PUBLIC_TEMPLATE_IDS`。
- 合并冲突：见第 6 节。

## 6. 依赖、分支与负责人

- 依赖：无硬前驱。
- 分支：`feature/koinote-po0` 从 `main` 切出，一个 PR 合回 `main`。
- 文件冲突面：`spa/src/pages/HomePage.tsx`、`worker/seo.ts` `case "home"`、四份 CHANGELOG。同期打开的 PR #45（首页 CTA 层级）、#40（首页真实统计）、#46（FAQ 样式）都改 `HomePage.tsx` / `worker/seo.ts`。本卡以当前 `main` 为基线开发；谁后合并谁 rebase，本卡改动只新增独立区块，冲突应局限在相邻行与 CHANGELOG。
- PR 负责人：MoutLiang（沿用仓库 Git 用户与前序卡约定，如需更换请在卡面说明）。
