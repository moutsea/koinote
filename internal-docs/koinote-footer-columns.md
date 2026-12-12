# Koinote 页脚栏高与标题样式统一

## 交付与责任

2026-12-12 需求评估。顶层卡 `c90ad1ff-c899-4f18-bb99-8015b4c1bb00`（external_id `koinote-polish-10-footer-20261212`），外部需求文档 `docs/dev-requirements/design-polish-2026-12-12.md` 第 10 项（该文件不在本仓库，内容以卡片描述为准）。

- **问题**：页脚「产品」栏 11 条，「法律」栏 3 条，「我们还做了」栏 6 条，栏高明显失衡；「我们还做了」标题前挂朱砂色外链图标，另两栏标题没有，样式不一致。2026-12-12 三站审查确认。
- **判定**：只改一个组件（`AppFooter`）的分栏与标题样式，外加一个新栏标题文案。一个 PR 能审清、整体回退。原子任务，不拆卡。
- **规模与风险**：小规模，低风险。风险点：一是内链丢失（agents.md、SKILL.md、llms.txt、llms-full.txt、价格、模板等入口是 SEO 与 Agent 发现入口，现有检查脚本有断言）；二是窄屏（手机两列）下长条目换行难看；三是深色页脚的对比度。
- **PR 负责人**：本卡「开发中」阶段的开发 agent，负责实现、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR 并保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。
- **分支策略**：当前工作分支 `feature/koinote-4or`，目标分支 `main`。评估时本地 HEAD、`main`、`origin/main` 都是 `29906c6`。一个 commit，commit 信息写任务编号 `koinote-polish-10-footer-20261212`。无数据迁移和配置变更，回滚时回退本 PR 即可。本文档随该 PR 一起提交。
- **依赖**：无前驱卡，`blocked_by` 为空。
- **文件冲突面**：
  - `spa/src/components/AppFooter.tsx`：评估时没有 OPEN PR 改它。
  - `spa/src/i18n/{types,zh,en,fr,ja}.ts`：OPEN PR #40（首页信任区）也改这几个文件，但不碰 `footer` 段，预计无实际冲突；谁后合并谁 rebase。
  - 四份 `CHANGELOG*.md` 的 `[Unreleased]`：几乎所有公开页卡都会改，开 PR 前 rebase 到最新 `main`。

## 现状（评估时读代码所得）

`spa/src/components/AppFooter.tsx`：`md:grid-cols-12`，品牌块 `col-span-5`，链接区 `col-span-7` 内 `grid-cols-2 sm:grid-cols-3` 共三栏。

| 栏 | 条目 |
| --- | --- |
| 品牌块 | 定位摘要 `t.home.subtitle`、GitHub / Twitter / 邮箱、更新日志 `/changelog` |
| 产品（11） | `/`、`/editor`、下载（外链 `desktopDownloadHref`）、`/pricing`、`/docs`、`/templates`、`/docs/ai-assistant`、`/docs/mcp`、Agent 接入文件一行（`/agents.md`、`/SKILL.md`、`/llms.txt`、`/llms-full.txt`）、`/docs/version-history`、`/settings` |
| 法律（3） | `/privacy`、`/terms`、`/cookies` |
| 我们还做了（6） | 6 个兄弟站外链，标题带朱砂色 `ExternalLink` 图标 |
| 底栏 | 版权、`https://fomalhautlabs.com` |

现有检查脚本对页脚的断言（改动后必须仍通过）：

- `scripts/_check_home_page.mjs:98`：页脚第一个 `<p>` 是 `t.home.subtitle`（品牌块须保持在最前）；`:100` 页脚有 `/llms.txt`、`/llms-full.txt` 链接。
- `scripts/_check_mcp_wiring.mjs:349`：页脚源码含 `href="/agents.md"`、`href="/SKILL.md"`。
- `scripts/_check_docs_center.mjs:116`：源码含 `<FooterRoute to="/docs">{t.footer.docsCenter}</FooterRoute>` 与 `<FooterRoute to="/docs/ai-assistant">`（正则字面匹配，改写法要同步更新断言）。
- `scripts/_check_changelog.mjs:110`：源码中 `to="/changelog"` 位于 `t.footer.contact` 之后。

## 范围

1. **分栏重排**：把「产品」拆成两栏，链接区变成四栏，使各栏条目数接近（目标每栏 3–6 条）。建议分组（开发可微调，需在 PR 说明里列出最终分组）：
   - 产品：首页、编辑器、下载客户端、价格、模板、设置
   - 文档与接入（新栏标题，新增 i18n 键如 `footer.docs`）：文档中心、AI 助手指南、MCP 接入指南、版本控制指南、Agent 接入文件（agents.md / SKILL.md / llms.txt / llms-full.txt）
   - 法律：隐私政策、服务条款、Cookie 政策
   - 我们还做了：6 个兄弟站
   - 布局：品牌块与链接区比例相应调整（如 `md:col-span-4` / `md:col-span-8`），链接区 `grid-cols-2 sm:grid-cols-4` 或同等效果；手机端两列两行。Agent 接入文件在窄栏里要能读，可拆为每个文件一行或保持一行但换行整齐，不能出现孤立的 `·`。
2. **标题样式统一**：四栏标题同一字号、字重、颜色、间距；去掉「我们还做了」的朱砂外链图标（或给每栏统一加同风格图标，二选一，推荐去掉）。兄弟站外链仍保持 `target="_blank" rel="noopener noreferrer"`。
3. **i18n**：新栏标题在 `types.ts` 与 zh / en / fr / ja 四份文案补齐，`npm run test:i18n` 通过。参考文案：文档与接入 / Docs & integrations / Docs et intégrations / ドキュメントと連携。
4. **测试**（同 PR 交付）：在现有页脚检查（推荐 `scripts/_check_home_page.mjs` 已渲染 `AppFooter` 的位置）加一条「页脚链接清单」断言，把下列 href 全集写成固定列表逐一断言存在：`/`、`/editor`、`/pricing`、`/docs`、`/templates`、`/docs/ai-assistant`、`/docs/mcp`、`/docs/version-history`、`/settings`、`/privacy`、`/terms`、`/cookies`、`/changelog`、`/agents.md`、`/SKILL.md`、`/llms.txt`、`/llms-full.txt`、下载链接、6 个兄弟站、GitHub、Twitter、mailto、fomalhautlabs。该列表即「改前改后链接清单对照」，改前先在 `main` 上跑一遍确认通过。
5. **Changelog**：用户可见的样式调整，四份 `CHANGELOG*.md` 的 `[Unreleased]` → Changed 各补 1 条（如「页脚重新分栏，文档与 Agent 接入入口单独成栏，各栏标题样式统一」），四语条目数与分类一致，不写 PR 号、卡号或内部路径。

## 不做范围

- 不删除、不新增任何链接，不改链接目标与文案（新栏标题除外）。
- 不改页脚底色、墨云背景、品牌块内容和底栏。
- 不改顶栏、首页及其他页面。
- 不改 `SIBLING_SITES` 名单（注释写明与 KeepAsk 同源）。

## 验收标准

1. 桌面宽度（≥768px）页脚链接区为四栏，最多条目栏与最少条目栏相差不超过 3 条；四栏标题样式完全一致，无单独带色图标的标题。
2. 手机宽度（375px）两列排布，无横向溢出，Agent 接入文件行不出现孤立分隔符。
3. 链接清单断言通过：改动前后页脚 href 全集一致（逐条列在测试里）。
4. 深色页脚上的新标题与链接颜色沿用现有 token（`--ink-black` / `--ink-mid`），`npm run test:contrast` 通过。
5. `npm run typecheck`、`npm run test:seo`（含 `_check_home_page.mjs`）、`npm run test:mcp`、`npm run test:docs-center`、`npm run test:changelog`、`npm run test:i18n`、`npm run test:layout` 通过。
6. PR 说明附桌面与手机两个宽度的改前改后截图（本地构建 + Playwright 或浏览器截图均可，如实写明来源），以及最终分组清单。
7. PR 面向 `main`，保持 OPEN，不合并、不部署。

## 验证记录（开发阶段填写）

- 根因：页脚链接区固定三栏，产品栏 11 条、法律栏 3 条，栏高失衡；「我们还做了」标题单独挂朱砂 `ExternalLink` 图标，其余栏标题没有。原布局 `md` 下按 5/7 分栏，链接区只有 3 列，无法在不新增栏的情况下平衡条目。
- 实际改动：
  - `AppFooter` 品牌块与链接区改为 `md` 整行、`lg` 4/8；链接区四栏（`grid-cols-2 sm:grid-cols-4`）。768–1023px 品牌不挤在窄列里，640–1023px 兄弟站名不被裁切。
  - 最终分组——产品（6）：首页、编辑器、下载客户端、价格、模板、设置；文档与接入（5）：文档中心、AI 助手指南、MCP 接入指南、版本控制指南、Agent 接入文件；法律（3）：隐私政策、服务条款、Cookie 政策；我们还做了（6）：6 个兄弟站。
  - Agent 接入文件改为标签独占一行 + 四条链接 `flex-wrap`，去掉 `·` 分隔符，窄栏不出现孤立分隔符。
  - 四栏标题统一为 `text-xs font-semibold uppercase tracking-wider` + `var(--ink-black)`；删除 `ExternalLink` 图标与 `FooterColumn` 的 `icon` 参数。
  - 新增四语 `footer.docs`；四份 `CHANGELOG*.md` 的 `[Unreleased]` → Changed 各 1 条。
  - `scripts/_check_home_page.mjs` 新增页脚 href 全集断言：28 个链接逐条比对，四语 × 三种挂载场景全部执行。
- 受影响链路：`AppShell` 挂载的共享页脚，覆盖首页、定价、文档、FAQ、模板、下载、对比、问答、法律页等所有公开页；链接目标与文案未改。
- 验证结果：
  - 改前基线：在 `29906c6` 上先加入新链接清单断言，`npm run test:seo` 通过（60 个 locale 渲染）；Chromium 截图确认旧三栏条目为 `[11,3,6]`。
  - 改后：`npm run typecheck`、`npm run test:seo`、`npm run test:mcp`（29 通过）、`npm run test:docs-center`（16 通过）、`npm run test:changelog`、`npm run test:i18n`（2490 通过）、`npm run test:layout`（149 通过）、`npm run test:contrast`（42 通过）、`npm run build` 全部通过。
  - Chromium headless shell 1248（Vite dev，仅回环）：1280px 四栏条目 `[6,5,3,6]`，四栏标题计算样式一致（12px / 600 / `rgb(247,243,235)` / uppercase / letter-spacing 0.6px）；375px 两列，`document.documentElement.scrollWidth=375`，Agent 四链接无分隔符、无裁切；768px 四栏且 `footer.scrollWidth=768`，640–1023px 无兄弟站名裁切。
  - 截图（本地临时文件，不提交仓库）：`/tmp/footer-before-desktop.png`、`/tmp/footer-after-desktop.png`、`/tmp/footer-before-mobile.png`、`/tmp/footer-after-mobile.png`，PR 说明使用同批文件。
- 剩余限制：截图来自本地 Vite dev 与同源 Tailwind 构建，不是生产环境；本卡不合并、不部署，生产验收不在本卡授权内。375px 页脚的两团装饰墨云仍超出 `footer.scrollWidth`（418px），由既有 `overflow-hidden` 裁剪，页面本身无横向滚动；按要求未改背景。兄弟站名单未动。
