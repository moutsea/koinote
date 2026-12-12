# Koinote 首页 CTA 层级整理

## 交付与责任

2026-12-12 需求评估。顶层卡 `8e11acbe-77f2-4a58-8562-991bb9125ec5`，来源为卡片描述（设计打磨需求第 4 项，2026-12-12 三站审查）。卡片引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在仓库中不存在，评估以卡片描述和本次用户决策为准。

本卡只做一件事：整理未登录首屏的按钮层级和小字对比度。改动集中在首页 hero、页头登录按钮、Worker 首页静态正文和对应测试，可一次评审、整体回退，判定为原子任务，不拆卡。

- **规模与风险**：小规模，低风险。不碰注册与登录流程、计费、权限和数据。主要风险：页头登录改描边后在深色主题或窄屏下看不清、被挤压；登录态 CTA 被误改；Worker 静态正文与 SPA 顺序不一致。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，PR 保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-cta-1ie`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `29f6101`。一个 commit，信息带卡号。无迁移和配置变更，回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。
- **文件冲突面**：`spa/src/components/AppShell.tsx` 近期被页头导航卡（`3fd16497`，已合并 #41）改过，本卡以当前 `main` 为基线。若同期有其他卡改 `HomePage.tsx` hero 区或 `worker/seo.ts` 的 `home` 分支，以先合并者为基线后 rebase。

## 现状（main @ 29f6101）

- 未登录首屏有两个朱砂实心按钮：页头「登录」（`spa/src/components/AppShell.tsx:676`，所有公开页共用）和首页「试写示例」（`spa/src/pages/HomePage.tsx:158`）。「免费注册」是加粗描边按钮，「下载桌面版」也是描边按钮。
- 登录态 hero 只有一个实心「开始写作」（`/editor`）加下载描边，本卡不动。
- 对比链接（`publicCompare[locale].index.linkLabel`）和免费说明（`t.home.access`）用 `--ink-mid`：浅色宣纸底 5.10:1，深色玄墨底 6.14:1。达到 AA，但视觉偏弱。
- Worker 边缘注入首页静态正文（`worker/seo.ts` `case "home"`）输出一行「试写示例 · 免费注册 · 下载」，只是文字链接，无样式。
- 现有测试 `scripts/_check_home_page.mjs` 断言访客 hero 有直达 `/register?lang=…&redirectTo=/editor?lang=…` 的链接，且没有 `/editor` 链接。

## 决策（2026-12-12 用户确认）

1. **主 CTA = 免费注册**：改为朱砂实心，并放在 hero 按钮组第一位。保留 `home_register` 埋点与 `authEntryHref("register", …)` 链接。
2. **试写示例降为描边**：与下载按钮同级样式（`border` + `--ink-line` + `--ink-strong` 字色）。
3. **页头登录全站降为描边**：所有公开页一致，不按路由区分。桌面客户端本地模式徽标（`t.desktopLocalMode.badge`）共用此按钮，一并为描边。
4. **小字对比度 ≥7:1（AAA）**：对比链接与免费说明改用 `--ink-strong`（浅色 10.71:1，深色 12.21:1），并把这两组配色加进 `npm run test:contrast`。

## 范围

1. `HomePage.tsx` 未登录分支：免费注册实心在前，试写示例描边在后；下载保持描边。登录态分支不动。
2. `HomePage.tsx`：`t.home.access` 段落和对比链接字色改为 `--ink-strong`。
3. `AppShell.tsx`：页头登录按钮由朱砂实心改为描边（边框 `--ink-line`，字色 `--ink-strong`，hover 用 `--ink-wash-strong`），尺寸与内边距不变，避免窄屏页头测宽变化。同步更新上方「主行动按钮走朱砂」注释。
4. `worker/seo.ts` 首页静态正文：CTA 行顺序改为「免费注册 · 试写示例 · 下载」，与 SPA 一致；链接地址不变。
5. 测试：`scripts/_check_contrast.mjs` 增加 `--ink-strong` 在浅色、深色底上的 ≥7:1 断言；`scripts/_check_home_page.mjs` 增加访客 hero 只有一个朱砂实心按钮且是注册链接的断言（含页头）；SEO 检查如有对 CTA 行顺序的断言随之更新。
6. 四份 `CHANGELOG*.md` 的 `[Unreleased]` 各加一条 Changed：首页突出「免费注册」为唯一主按钮，登录与试写示例改为次级样式，提高说明小字的可读性。

## 不做范围

- 不改注册、登录流程与跳转参数，不改 `authEntryHref`、`/login` 路由。
- 不改按钮文案和 i18n 词条。
- 不改定价页、编辑器入口页、模板页等其他页面的 CTA（页头登录除外）。
- 不改全局色板令牌值。
- 不加新埋点。

## 验收标准

1. 未登录访问首页（四语、浅色与深色），首屏只有一个朱砂实心按钮，即「免费注册」；页头登录、试写示例、下载均为描边。
2. 登录后首页仍是实心「开始写作」+ 描边下载，页头为用户菜单，行为不变。
3. 免费说明与对比链接字色为 `--ink-strong`，浅色与深色主题对比度 ≥7:1，`npm run test:contrast` 覆盖并通过。
4. 注册链接仍为 `/register?lang=<locale>&redirectTo=/editor?lang=<locale>`，点击仍记录 `home_register`；登录仍跳 `/login`，桌面客户端行为不变。
5. Worker 首页静态正文 CTA 顺序与 SPA 一致，链接不变。
6. 390px 与 1440px 下页头和 hero 不溢出、不遮挡，法文最长文案可读；描边登录按钮在深色主题下边框可见。
7. `npm run typecheck`、`npm run test:seo`、`npm run test:contrast`、`npm run test:growth-ui`、`npm run test:header-nav`、`npm run test:changelog` 通过。
8. 一个 PR 面向 `main`，保持 OPEN。

## 验证记录

（开发阶段填写：根因、实际改动、受影响链路、验证结果、剩余限制；区分本地 DOM 测试、浏览器截图与生产验收。）

## 验证记录（开发，2026-12-12）

- **根因**：未登录首屏同时存在页头登录与「试写示例」两个朱砂实心按钮，与「免费注册」争夺主行动视觉；免费说明与对比链接使用 `--ink-mid`（浅色 5.10:1、深色 6.14:1），虽达 AA 但小字偏弱。
- **实际改动**：
  - `spa/src/pages/HomePage.tsx`：访客 hero 改为「免费注册」朱砂实心居首，「试写示例」改为与下载一致的描边；`t.home.access` 说明段与对比链接字色改为 `--ink-strong`；登录态 hero 未动。
  - `spa/src/components/AppShell.tsx`：页头登录（含桌面本地模式徽标）由朱砂实心改为 `--ink-line` 描边 + `--ink-strong` 字色，hover 用 `--ink-wash-strong`，尺寸与内边距不变；同步更新注释。
  - `worker/seo.ts`：首页静态正文 CTA 行改为「免费注册 · 试写示例 · 下载」，链接与顺序和 SPA 一致。
  - `scripts/_check_contrast.mjs`：新增 `--ink-strong` 在宣纸（10.71:1）与玄墨（12.21:1）上的 ≥7:1 断言。
  - `scripts/_check_home_page.mjs`：断言访客 hero 只有一个朱砂实心 CTA 且为注册链接、试写示例为描边，说明段与对比链接为 `--ink-strong`；并静态核对页头登录不是朱砂实心。
  - 四份 `CHANGELOG*.md`：`[Unreleased]` 的 Changed 各加一条，条数与分类一致。
- **受影响链路**：首页访客 hero、全站公开页页头登录、Worker 首页首屏静态正文、对比链接入口；注册链接仍为 `/register?lang=<locale>&redirectTo=/editor?lang=<locale>` 并保留 `home_register` 埋点；登录仍跳 `/login`。
- **验证结果（本地）**：
  - `npm run typecheck`：通过（wrangler 类型检查 up to date，tsc 无报错）。
  - `npm run test:seo`：通过；HomePage DOM 检查 60 次多语言渲染 / 12 次挂载卸载，SEO 导航 232 个公开页 head 检查通过。
  - `npm run test:contrast`：44 passed, 0 failed。
  - `npm run test:growth-ui`、`npm run test:header-nav`、`npm run test:changelog`：通过。
  - Worker 静态正文运行时抽查（zh/en/fr/ja）：顺序均为「免费注册 · 试写示例 · 下载」，链接不变。
  - 浏览器（本地 Vite，fr，390×844 与 1440×900，浅色与深色）：首屏唯一朱砂实心按钮为「Créer un compte」；页头登录、试写示例、下载均为 1px 描边，深色下边框可见；`documentElement.scrollWidth` 无横向溢出，页头无溢出。
- **剩余限制**：未连接真实后端验证登录态首页与桌面客户端本地模式徽标（代码路径未改）；生产验收归「部署与验收」阶段。注册与登录跳转仅验证了 URL 生成与入口，未提交真实注册。
