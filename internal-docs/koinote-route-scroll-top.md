# Koinote 路由切换回顶部修复

## 交付与责任

2026-12-12 需求评估。顶层卡 `2f51bc08-d51b-47fe-bf37-457c544ec792`，外部需求文档 `docs/dev-requirements/design-polish-2026-12-12.md` 第 9 项（该文件不在本仓库，内容以卡片描述为准）。

- **问题**：从页脚点「价格」进入 `/pricing`，新页面保留旧页面的滚动位置，停在页脚附近，不回顶部。2026-12-12 三站审查实测确认。
- **判定**：只修一件事（SPA 站内导航后的滚动位置），改动集中在路由层，一个 PR 能审清、整体回退。原子任务，不拆卡。
- **规模与风险**：小规模，低到中风险。风险点：一是误伤页内锚点（`#hash`）跳转；二是误伤刻意设置 `resetScroll: false` 的同页导航（仓库目录筛选、仓库文件切换、Space 子标签），这些导航必须保持原位；三是浏览器后退、前进时的位置预期。
- **PR 负责人**：本卡「开发中」阶段的开发 agent，负责根因定位、实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR 并保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-4f4`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `75072cd`。一个 commit（单原子任务），commit 信息写任务编号 `koinote-polish-9-scroll-top-20261212`（卡片 external_id）。无数据迁移和配置变更，回滚时回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。
- **文件冲突面**：预计改 `spa/src/main.tsx`（`createRouter` 选项），可能涉及 `spa/src/components/AppShell.tsx` 或 `spa/src/layout.ts`。这几个文件被其他公开页卡频繁修改，开 PR 前先 rebase 到最新 `main`。

## 现状（评估时读代码所得，未在浏览器复现）

- 路由：`@tanstack/react-router` 1.170.17（router-core 1.171.14），`spa/src/main.tsx:656` 的 `createRouter` 只配了 `routeTree`、`defaultPendingComponent`、`notFoundMode`，没有配 `scrollRestoration` 或 `scrollToTopSelectors`。
- 页脚：`spa/src/components/AppFooter.tsx` 的 `FooterRoute` 用 `<Link to>`，没有传 `resetScroll`。
- 窗口滚动：公开页面用页面本身滚动（`shellViewportClass` 在非编辑器路径只给 `min-h-[100dvh]`），所以应当是 `window` 需要回顶。
- router-core 的 `setupScrollRestoration` 在 `onRendered` 时，若 `resetScroll` 为真（默认值）且没有 hash，会调用 `scrollTo(0,0)`；有 hash 时调用 `scrollIntoView`。按代码读这条默认路径本应生效，实测却不生效，所以根因还没确定。可能的原因（开发时先复现再定）：
  1. `onRendered` 由根路由下的 `OnRendered` 在 `useLayoutEffect` 中发出。带 `loader` / `pendingComponent` / `lazyRouteComponent` 的路由（`/pricing` 都有）可能在 pending 组件阶段就触发了回顶，真正内容渲染后页面高度变化，浏览器又维持了旧偏移。
  2. 浏览器原生 `history.scrollRestoration` 仍是 `auto`（未开启 `scrollRestoration` 时 router 不会把它设为 `manual`），与回顶逻辑竞争。
  3. 某个仍滚动的容器元素（而不是 window）保留了位置。
- 已有刻意不回顶的导航：`AgentPublicRepositoriesPage.tsx:44,59`、`AgentPublicRepositoryPage.tsx:96,207`、`SpacePage.tsx:109` 传 `resetScroll: false`，必须保持不变。
- `AppShell.tsx:1309` 用 `router.history.replace` 改 URL（语言参数），不能因本修复而回顶。

## 范围

1. **先复现、定根因**：用本地构建的 SPA 加 Playwright（`~/.cache/ms-playwright` 已有 chromium headless shell；`playwright` npm 模块当前未安装，测试按 `_check_browser_analytics_browser.mjs` 的 `PLAYWRIGHT_MODULE` / `CHROMIUM_PATH` 方式可选注入）复现「首页滚到页脚 → 点价格 → 停在页脚」，在 PR 说明里写明根因。
2. **修复**：优先用 TanStack Router 自带能力（如 `createRouter` 的 `scrollRestoration`、`scrollToTopSelectors`，或调整回顶时机），只在路由层统一处理，不逐个页面打补丁。不自建滚动管理框架。若必须自写 `onResolved` 订阅回顶，要满足：仅 PUSH/REPLACE 且 `pathname` 变化时回顶；有 hash 时交给锚点；尊重 `resetScroll: false`。
3. **全站验证**：页脚的每个站内 `FooterRoute` 链接（`/`、`/editor`、`/pricing`、`/docs`、`/templates`、`/docs/ai-assistant`、`/docs/mcp`、`/docs/version-history`、`/settings`、`/privacy`、`/terms`、`/cookies`、`/changelog` 等）从页脚点击进入后都停在顶部；顶栏导航同样回顶。
4. **测试**（同 PR 交付）：加一个可在本机跑的浏览器检查或可单测的纯函数检查，覆盖：跨页导航回顶；`#hash` 导航滚到锚点；`resetScroll: false` 的同页导航保持原位。若浏览器检查依赖未安装的 `playwright` 模块而只能选择性运行，PR 里要如实写明哪些是真实浏览器验证、哪些跳过。
5. **Changelog**：属于用户可见修复，四份 `CHANGELOG*.md` 的 `[Unreleased]` → Fixed 各补 1 条，四语条目数与分类一致，不写 PR 号、卡号或内部路径。

## 不做范围

- 不改路由结构、路由路径与 URL（含查询参数与 hash 格式）。
- 不改编辑器内部的滚动记忆（`documentScrollPosition.ts`、`LiveEditor`、`MarkdownEditor`）和 Agent 面板的滚动逻辑。
- 不改页脚、顶栏的链接、文案和样式。
- 不加后退时的滚动位置恢复作为新功能；若所选方案（如开启 `scrollRestoration`）顺带改变后退行为，要在 PR 说明里写清楚并验证合理。

## 验收标准

1. 任意页面滚到底部，点击页脚任一站内链接，新页面停在顶部（`window.scrollY === 0` 或页头可见）。`/pricing` 必须点名验证。
2. 页内锚点（带 `#id` 的链接或导航）仍滚到对应元素。
3. 带 `resetScroll: false` 的同页导航（仓库目录筛选、仓库文件切换、Space 子标签跳转）和切换语言保持当前位置。
4. 编辑器页（`/editor/*`）打开文档的滚动行为不变。
5. 路由表、URL 无改动。
6. `npm run typecheck`、`npm run test:seo`、`npm run test:layout`、`npm run test:changelog` 通过；新增的回顶检查通过，或如实记录跳过原因。
7. PR 面向 `main`，保持 OPEN，不合并、不部署。

## 验证记录（开发阶段填写）

- 根因：
  - 跨页导航：本地构建与线上现网都用 Chromium 从页脚点 `/pricing` 实测，内容渲染后 `window.scrollY` 为 0，原报告“停在页脚”未能复现。但路由未开启 `scrollRestoration`，`history.scrollRestoration` 仍是 `auto`，浏览器按 URL 保存的历史滚动位置可能与 SPA 的回顶逻辑竞争。改为显式开启 TanStack Router 自带的滚动恢复，由路由接管并把它切到 `manual`。
  - 语言切换：实测 `?lang=en` 页面滚到 700 后切中文会回到 0。`LocaleSwitcher` 直接调用 `router.history.replace`，不经过 `commitLocation`，`_scroll.next` 仍为 true；随后 `onRendered` 按新导航执行 `scrollTo(0, 0)`。改为 `router.navigate({ replace: true, resetScroll: false })`。
- 实际改动：
  - `spa/src/main.tsx`：`createRouter` 增加 `scrollRestoration: true`。
  - `spa/src/components/AppShell.tsx`：语言切换改用 `router.navigate` 并设置 `resetScroll: false`。
  - `scripts/_check_route_scroll_browser.mjs` 与 `package.json` 的 `test:route-scroll`：Playwright 检查跨页回顶、锚点、`resetScroll: false`、语言切换、前进/后退和刷新。
  - 四份 `CHANGELOG*.md` 的 `[Unreleased]` → Fixed 各 1 条。
- 受影响链路：页脚与顶栏跨页导航、带 hash 的导航、`resetScroll: false` 的同页导航、语言切换、浏览器前进/后退与刷新；路由表和 URL 未改。
- 验证结果（真实浏览器验证与模拟验证）：
  - 真实浏览器（Playwright + Chromium headless shell 1248，本地 `vite build` 产物）：页脚 `/pricing` 从页底进入后 `scrollY === 0`；顶栏 `/repositories` 同样；页脚 13 个目标中除 `/` 同页自链接外的 12 个跨页目标全部回顶，含 390px 视口和中文；`#history-settings` 锚点落到距顶 80px；仓库目录筛选 `resetScroll: false` 保持 500；`?lang=en` 切中文从 700 变为 681（文本重排，未回顶）；前进/后退分别恢复 1200/0；刷新 `/docs` 恢复 900；`history.scrollRestoration === "manual"`。`npm run test:route-scroll` 通过。
  - 静态检查：`npm run typecheck`、`npm run test:seo`、`npm run test:layout`（149 passed）、`npm run test:changelog` 通过；`npm run build` 通过。
  - 未做真实后端/数据库验证；公开页数据依赖用请求拦截的模拟响应。
- 剩余限制：Safari、Firefox 未在真机验证；原报告“停在页脚”在 Chromium 未能复现。开启 `scrollRestoration` 后，前进/后退和刷新改由路由恢复（上述位置已验证），原行为由浏览器恢复。
