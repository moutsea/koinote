# Koinote 定价页两卡修复

## 交付与责任

2026-12-12 需求评估。顶层卡 `e34d0b4d-54f2-4656-84a7-133b542f28b5`（external_id `koinote-polish-3-pricing-cards-20261212`），来源为卡片描述，即设计打磨需求第 3 项。卡片引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在本仓库所有分支和本机都不存在，评估以卡片描述和用户在本会话的补充为准。

本卡只改定价页 SPA 一个页面组件、四语一个新词条、对应测试与 changelog，可一次评审、整体回退，判定为原子任务，不拆卡，不建子卡。

- **规模与风险**：小规模，低风险。不碰计费接口、价格数字、checkout 参数、权限和 Worker。主要风险：权益默认展开后手机端两列卡片变长；币种下拉只剩一个后 credits 区仍要跟随切换；按钮换色后深色模式对比度。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR，PR 保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：沿用当前工作分支 `feature/koinote-3pf`，目标分支 `main`。评估时本地 HEAD 与 `origin/main` 都是 `41a7278`。无迁移和配置变更，回退本 PR 即可。
- **依赖**：无前驱卡，`blocked_by` 为空。
- **文件冲突面**：`spa/src/pages/PricingPage.tsx`、四语 `spa/src/i18n/*.ts`（只新增一个 `pricing` 词条）、四份 `CHANGELOG*.md`、`scripts/_check_pricing_page.mjs`。同批设计打磨的其他卡若也改 i18n 或 changelog，以先合并者为基线，后合并者 rebase 解决 `[Unreleased]` 段的追加冲突。

## 现状（main @ 41a7278）

`spa/src/pages/PricingPage.tsx`：

- 两卡容器是 `grid grid-cols-2 items-start`，卡片 `<article>` 不是 flex 列，所以两卡按内容高度，免费卡较短，看起来悬空。
- 终身卡只在已是会员时显示「已激活」徽标，未购买时没有推荐徽标；主按钮（购买 / 登录升级 / 管理会员）背景是 `var(--ink-strong)`（墨黑），首页主 CTA 是 `var(--cinnabar)` 加白字。
- 包含权益放在 `<details>` 里且没有 `open`，首屏看不到两档的权益列表。
- 币种下拉出现两次：终身卡 `priceControl` 一处，credits 区标题下一处。两处已共用同一个 `selectedCurrency` 状态，问题只是重复。
- Worker 边缘注入的定价页正文（`worker/seo.ts`）不渲染卡片、下拉或 `<details>`，本卡不涉及 Worker。

## 范围

1. **两卡等高**：容器去掉 `items-start`（改为默认 stretch），`PricingCard` 的 `<article>` 改为 `flex flex-col`，两卡在同一行等高；免费卡的操作区位置不变，剩余空间留在卡片底部，不拉伸按钮。
2. **推荐徽标**：新增四语词条 `pricing.recommendedBadge`（zh「推荐」、en「Recommended」、fr「Recommandé」、ja「おすすめ」）。终身卡未激活时显示推荐徽标，徽标用朱砂色（参照首页 `--cinnabar` / `--cinnabar-soft` 的徽标样式）；已激活时仍只显示现有「已激活」徽标，不同时显示两个。
3. **主按钮砖红**：终身卡的购买按钮、登录升级链接、管理会员链接，背景从 `var(--ink-strong)` 改为 `var(--cinnabar)`、文字白色，与首页主 CTA 写法一致。免费卡描边按钮不变。
4. **权益默认展开**：两卡的 `<details>` 加 `open`，首屏直接看到描述与权益列表，用户仍可手动收起。
5. **币种下拉只留一个**：保留终身卡内的下拉，删除 credits 区的下拉；credits 包价格与购买参数继续使用同一个 `selectedCurrency`。保留的下拉在会员 checkout 或 credits checkout 进行中都禁用（合并原两处的禁用条件）。
6. **测试**：更新 `scripts/_check_pricing_page.mjs`，覆盖：页面只有一个 `<select>`；切换币种后终身价格与 credits 包价格同时变为新币种；两卡 `<details>` 均为展开；未激活时出现推荐徽标、激活后只显示已激活徽标。
7. **Changelog**：四份 `CHANGELOG*.md` 的 `[Unreleased]` → Changed 各 1 条，四语一致，不写卡号与路径。

## 守住不动（卡片描述原文）

- 价格数字不变：免费 0、终身 29 元、credits 三档不变。价格来自后端 `/api` 定价数据，本卡不碰后端与价格配置。
- 结账流程不变：`createMembershipCheckout(currency)`、`createAgentCreditsCheckout(code, currency)` 的调用时机与参数不变。
- Worker 边缘注入的静态正文与 Offer 结构化数据保持与 SPA 同步：本卡不改 SPA 渲染的价格、币种和权益文案，因此 Worker 侧无需改动；以 `test:seo` 里现有的 Offer 与正文断言通过为准。新增的「推荐」徽标只是视觉标签，不进入 Worker 正文。
- Commit：本卡一个 commit，信息带卡号 `e34d0b4d-54f2-4656-84a7-133b542f28b5`。

## 不做范围

- 不改价格数字、币种列表、默认币种规则、`?currency=` 参数、checkout 接口与参数。
- 不改权益文案、FAQ、Title、Meta Description、Offer 结构化数据、Worker 边缘注入。
- 不改 credits 包卡片样式与购买按钮样式，不改免费卡按钮样式。
- 不改手机端两列布局，不新增组件或设计 token。

## 验收标准

- 桌面（≥1024px）首屏：两卡等高，权益列表默认展开，可直接对比两档权益。
- 终身卡未购买时显示朱砂色「推荐」徽标（四语对应）；已激活会员只显示「已激活」。
- 终身卡主按钮为砖红底白字，与首页主 CTA 颜色一致，浅色与深色模式下文字可读。
- 页面只有一个币种下拉；切换后终身价格和 credits 包价格同时更新，登录升级链接的 `redirectTo` 带新币种，credits 购买请求使用新币种。
- 价格数字与 main 一致（`_check_pricing.mjs` 现有价格断言不改且通过）。
- 手机（375px）两列布局不横向溢出。
- 通过：`npm run typecheck`、`npm run test:seo`（内含 `_check_pricing.mjs` 与 `_check_pricing_page.mjs`）、`npm run test:i18n`、`npm run test:contrast`、`npm run test:changelog`。
- 验证记录区分：本地 linkedom 渲染测试、浏览器手动截图检查（如做）、生产验收（不在本卡授权内）。

## 剩余限制

- 权益展开后手机端两列卡片会变长，本卡按需求接受；如需手机端改单列或折叠，另开卡。
- 删除 credits 区下拉后，滚到 credits 区的用户需回到终身卡切换币种；需求明确只留一个下拉，按此执行。
