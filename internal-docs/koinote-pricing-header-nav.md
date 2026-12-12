# Koinote 定价入口进顶部导航

## 交付与责任

2026-12-12 需求评估。顶层卡 `3fd16497-048f-4f2b-8e2a-4775f798f9de`，来源为卡片描述（设计打磨需求第 2 项，2026-12-12 三站审查）。卡片引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在仓库和 `~/workspace/koinote/docs/dev-requirements/` 中都不存在，评估以卡片描述为准。

本卡只改 SPA 页头一个组件和导航词条，可一次评审、整体回退，判定为原子任务，不拆卡。

- **规模与风险**：小规模，低风险。不碰计费逻辑、价格数字、权限和 Worker。主要风险：手机窄屏（320px、法文）页头放不下导致 logo 字样或登录按钮被挤掉；桌面客户端本地模式误出现价格入口；404 页把价格入口标成当前页。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，PR 保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-hgf`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `75072cd`。一个 commit，信息带卡号。无迁移和配置变更，回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。

## 现状（main @ 75072cd）

- 桌面（`sm` 以上）页头 `AppShell.tsx` 已有 `/pricing` 链接，但词条是「升级/credits」「Upgrade」「Mettre à niveau」「アップグレード」，语义像操作按钮，不像页面入口。
- 移动端（`sm` 以下）整个 `<nav>` 是 `hidden sm:flex`，没有任何价格入口，只能从页脚到达。
- 宽度不够时入口按 `spa/src/headerNavCore.ts` 的顺序收进「更多」菜单；「更多」菜单里各项的激活态用 `isUnder(pathname, route)`，未排除 404。
- Worker（`worker/seo.ts`）的边缘注入只输出 `<main>` 正文与 head，不渲染页头，也不使用 `t.nav.pricing`，本卡不涉及 Worker。

## 决策

采用「改名为价格」而非新增第二个入口：页头已有 `/pricing` 链接，再加一个会重复。词条改为 zh「价格」、en「Pricing」、fr「Tarifs」、ja「料金」。`t.nav.pricing` 只在 `AppShell.tsx` 使用（页头与「更多」菜单、测宽文字），改名无其他影响面。`t.pricing.upgrade` 等定价页内按钮文案不动。

## 范围

1. **词条**：四语 `nav.pricing` 改名（见上）。
2. **桌面导航**：保留现有入口与自适应收起顺序；两个分支里重复的价格 `HeaderLink` 合并为一处，桌面客户端本地模式（`desktopRuntime && localMode`）不显示，与现有 `navKeys` 一致。
3. **移动导航**：`sm` 以下在 logo 与右侧按钮之间显示一个独立的价格链接；页头测宽 `navMinimum` 在小屏为它预留宽度，放不下时先收起 logo 旁的「Koinote」字样（沿用现有 `compactBrand` 逻辑），不挤掉右侧语言、主题、登录。
4. **激活态**：价格入口在 `/pricing` 下为朱砂色并带 `aria-current="page"`；404 页不激活；收进「更多」时，菜单按钮与菜单项的激活态同样排除 404。
5. **Changelog**：四份 `CHANGELOG*.md` 的 `[Unreleased]` → Changed 各 1 条，四语一致，不写卡号与路径。

## 不做范围

- 不改定价页内容、价格数字、Offer、FAQ、Title、Meta Description。
- 不改 Worker、页脚、`headerNavCore.ts` 收起顺序、桌面客户端菜单。
- 不新增汉堡菜单或新导航组件。

## 验收标准

1. 桌面宽屏（≥1280px）四种语言页头可见价格入口，点击到 `/pricing` 且保留当前语言；窄到入口收起时，「更多」菜单内可达。
2. 手机宽度 320px、375px 四种语言页头可见价格入口，可点击到达 `/pricing`；logo 图形、语言、主题、登录按钮都在且不换行、不溢出（法文 320px 为重点）。
3. 在 `/pricing` 时入口为激活态且带 `aria-current="page"`；在 `/`、`/editor`、未知路径 404 时不激活。
4. 桌面客户端本地模式页头不出现价格入口。
5. Worker 边缘注入不受影响：`npm run test:seo` 通过，`/pricing` 等公开页初始 HTML 与改前一致。
6. `npm run typecheck`、`npm run test:header-nav`、`npm run test:seo`、`npm run test:i18n`、`npm run test:changelog`、`npm run build` 通过，记录实际命令与结果。重活串行，开工前查看 load 与 MemAvailable。
7. 本文件只存于仓库根 `internal-docs/`，不进入公开页、文档 bundle、`/llms.txt` 或 `/api/docs`。

## 文件冲突面

`spa/src/components/AppShell.tsx`、`spa/src/i18n/{zh,en,fr,ja}.ts`（仅 `nav.pricing` 一行）、四份 `CHANGELOG*.md`。评估时看板上没有其他在途卡改 `AppShell.tsx` 页头；若有，先合并者为基线，后合并方 rebase。

## 现有草稿

上一会话已在工作区留下未提交草稿，覆盖范围 1–5（`git diff` 共 9 个文件）。草稿未经测试与浏览器验证，开发阶段须逐项按验收复核后再提交，不得视为已验证。

## 证据与上线后观察

开发阶段（2026-12-12，基线 `main` = `75072cd`）实现并复核了上一会话草稿，补齐 404 激活态：

- 四语 `nav.pricing` 改为「价格 / Pricing / Tarifs / 料金」；桌面两个分支重复的价格 `HeaderLink` 合并为一处，桌面客户端本地模式不渲染。
- `sm` 以下新增独立价格链接；测宽在导航隐藏时按 `gap + width("pricing")` 预留，放不下沿用 `compactBrand` 先收 `Koinote` 字样。
- 导航激活态统一走 `!notFound && isUnder(...)`；`HeaderLink` 与「更多」菜单项加 `activeOptions={{ exact: true }}`，阻止 TanStack 模糊匹配在 `/pricing/xxx`、`/space/xxx` 404 上自动写 `aria-current="page"`。
- `internal-docs/koinote-pricing-header-nav.md` 加入 `scripts/_check_seo.mjs` 的私有路径 404 与敏感 token 断言。

命令与实际结果（串行执行；开工时 load 2.86、MemAvailable 21 GiB，构建前 load 11.27、MemAvailable 22 GiB）：

| 命令 | 结果 |
| --- | --- |
| `npm run typecheck` | 通过（spa + worker） |
| `npm run test:header-nav` | `header nav checks passed` |
| `npm run test:i18n` | `2490 passed, 0 failed` |
| `npm run test:changelog` | `changelog checks passed` |
| `npm run test:seo` | `SEO checks passed`；FAQ / AI assistant / Pricing SSR / Pricing React / `/faq` / HomePage / SEO navigation 全通过 |
| `npm run build` | `✓ built in 7.13s` |

真实浏览器（headless Chromium，Vite dev `http://localhost:5273`）：

- 320px、375px 四语：页头均可见价格入口（价格 / Pricing / Tarifs / 料金）；logo 图形、语言、主题、登录/账户按钮可见；header 高 56px、无换行、`document.scrollWidth == innerWidth`。法文 320/375 与英/日 320 触发 `compactBrand` 只留 logo 图形；中文 320 仍显示 `Koinote` 字样。
- 1280px 四语：价格入口可见；从首页真实点击均到达 `/pricing`，UI 语言保持（`html lang` 与页头文案不变），入口为朱砂色且 `aria-current="page"`。320/375/1280 × 四语共 12 组点击均通过。
- 激活态：`/pricing` 激活；`/`、`/editor`、`/no-such-page`、`/pricing/nope`、`/space/nope` 404 不激活且无 `aria-current`；`/editor/doc-1`、`/space/settings`、`/repositories/7` 仍正确激活。
- 法文 640px 价格收进「更多」：`/pricing` 时「Plus」按钮与 « Tarifs » 菜单项点亮并带 `aria-current="page"`；`/pricing/nope`、`/space/nope` 时二者均不激活。
- Tauri 本地模式模拟（`window.__TAURI_INTERNALS__` + 本地模式选择位）：1280px 与 320px 页头均无价格入口，导航仅 Éditeur / Mon espace / Skills/Agent Hub，并显示本地模式徽标。
- 截图（本机 `/tmp`，不提交）：`kn-header-320-fr.png`、`kn-header-375-fr.png`、`kn-header-320-zh.png`、`kn-header-1280-fr.png`。

剩余限制：

- 桌面本地模式为 Tauri 运行时的 headless 模拟，未在真实桌面安装包内点验；该分支只读 `desktopRuntime && localMode`，本次未改其来源。
- 自适应收起顺序未改；900px 法文/日文仍会按现有规则把价格收进「更多」。
- 未做生产验收；按卡要求不合并、不部署。上线后 2–4 周观察 `/pricing` 的移动端入口点击与跳出，不作为合入条件。
