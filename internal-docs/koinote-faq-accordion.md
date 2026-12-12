# Koinote FAQ 样式全站统一为折叠列表

## 交付与责任

2026-12-13 需求评估。顶层卡 `f1cdda5b-7181-4533-ace3-b313e95a7925`「koinote FAQ 样式全站统一」，来源 `docs/dev-requirements/design-polish-2026-12-12.md` 第 7 项（该文件不在本机，以卡面原文为准）。与已上线的独立页 `/faq`（R6，PR #39）是两回事：本卡只改问答的展示方式，不改问答内容与 FAQPage 数据。

判定为原子任务：所有 FAQ 区块改为同一个折叠组件，Worker 静态正文同步，一个 PR 可一次审清、整体回退，不拆卡。

- **规模与风险**：中等规模，低到中风险。改动集中在一个组件和 Worker 的问答渲染，但牵动 5 个页面的 SEO 测试断言。最可能影响用户的问题：问答折叠后 Worker 首屏或 SPA 漏掉部分答案文本；FAQPage 与可见问答不一致；定价页权益列表的 `<details>` 被测试或样式误伤；标题层级变化影响已有 H2/H3 结构。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责实现、测试、四语 changelog、验证记录和一个面向 `main` 的 PR。授权上限是开 PR 并保持 OPEN，不合并、不部署、不做生产变更，此限制须传递到后续阶段。commit 信息写卡号。
- **分支策略**：沿用当前工作分支 `feature/koinote-faq-pe9`，目标 `main`。评估时 HEAD、`main`、`origin/main` 都是 `29906c6`。无数据迁移与配置变更，回滚即回退本 PR。
- **依赖**：无前驱卡，`blocked_by` 为空。

## 现状

| 位置 | SPA | Worker 静态正文 |
| --- | --- | --- |
| 首页 `/` | `PublicFaq`：全部 `<details open>`，问题为 `summary` 内 H2 | `renderFaq`：同上 |
| MCP 总览 `/docs/mcp` | `PublicFaq` | `renderFaq` |
| 助手指南 `/docs/ai-assistant` | `PublicFaq` | `renderFaq` |
| 定价页 `/pricing` | 两列 `PaperCard`，H3 + 段落（`PricingPage.tsx` 约 296 行） | `pageBody` pricing 分支：H3 + 段落 |
| 独立页 `/faq` | `PublicFaqPage.tsx` 的 `FaqGroup`：`PaperCard` 内 H3 + 段落 | `pageBody` faq 分支：H3 + 段落 |

FAQPage 由 `useFaqStructuredData` 与 Worker `renderDocument` 生成，与展示方式无关。测试集中在 `scripts/_assert_public_faq.mjs`（`assertPublicFaq` 依赖 `details[open]`，`assertPricingFaq`、`assertFaqPage` 依赖 H3 的下一个兄弟节点），调用方为 `_check_seo.mjs`、`_check_home_page.mjs`、`_check_seo_navigation.mjs`、`_check_pricing_page.mjs`。

## 范围

1. **一个折叠组件**：改造 `spa/src/components/PublicFaq.tsx`，用原生 `<details>/<summary>`（不引入新依赖、不写 JS 状态），放在 `PaperCard` 内，条目间用分隔线，`summary` 右侧加 `ChevronDown`（lucide-react，已在用）随展开旋转，隐藏浏览器默认三角。默认只展开第一条，其余收起（卡面允许二选一，此为默认决定）。标题层级用参数控制：首页、MCP、助手指南保持 H2；定价页、`/faq` 保持 H3，不改各页现有标题结构。
2. **五处统一使用该组件**：首页、MCP 总览、助手指南直接沿用；定价页把两列卡片换成该组件（单列，宽度与本区块一致）；`/faq` 的 `FaqGroup` 换成该组件，分组 H2 与返回链接保留。FAQPage 继续各页单独调用一次 `useFaqStructuredData`，不重复挂载。
3. **Worker 静态正文同步**：`renderFaq` 增加标题层级参数，第一条 `<details open>`，其余 `<details>`；定价页与 `/faq` 分支改用 `renderFaq`。所有问题与答案全文仍在初始 HTML 内（收起只影响显示，不删节点）。
4. **测试同步**（同 PR）：`_assert_public_faq.mjs` 三个断言改为按 FAQ 区块内的 `details > summary` 取问题、`details` 内段落取答案，并断言只有第一条带 `open`；`_check_seo.mjs` 约 1048 行助手指南参考文档 FAQ 改为查 `details` 而非 `details[open]`；`_check_pricing_page.mjs` 约 127 行权益列表 `details` 计数改为只统计权益区，避免把 FAQ 计入。
5. **Changelog**：四份 `CHANGELOG*.md` 的 `[Unreleased]` → Changed 各补 1 条（常见问题改为可折叠列表，样式各页一致），四语条目数与分类一致，不写 PR 号、卡号或内部路径。

## 不做范围

- 不删改任何问答内容、顺序、数量，不改 FAQPage 实体字段。
- 不改各页 Title、Meta Description、H1、canonical、hreflang、Offer、BreadcrumbList。
- 不改定价页权益列表的 `<details>`，不改价格卡（卡 `e34d0b4d` 已合入）。
- 不做“全部展开/收起”按钮、搜索、URL 锚点定位或动画框架。
- 不改 `/questions` 问答子页（一页一问，不是 FAQ 列表）。

## 验收标准

1. 首页、MCP 总览、助手指南、定价页、`/faq` 的问答外观一致（同一组件、同一卡片样式、同一图标），默认只展开第一条；点击与键盘（Tab + Enter/Space）可展开收起。真实浏览器截图或录屏记录桌面与移动宽度各一组。
2. 本地 Wrangler 运行构建产物，curl 上述 5 页的无参数与 `?lang=zh|en|fr|ja` 入口均 200；禁用 JS 的初始 HTML 含每条问答的完整问题与答案，第一条带 `open`，其余不带。
3. 每个入口恰有一个 FAQPage，`mainEntity` 与可见问答逐字一致（首页 5、定价 8、`/faq` 13，MCP 与助手指南按现有条数）；用 Google 富媒体结果测试或 schema.org validator 抽查至少首页、定价页、`/faq` 各一个语言并记录结果；若无法访问外部校验工具，说明并以本地 JSON-LD 断言代替，不得写成“已通过外部校验”。
4. 站内跳转（首页 → 定价 → `/faq` → 历史返回）与切换语言后，只有当前页一个 FAQPage，展开状态不报错。
5. 定价页权益列表仍默认展开且数量为 2；各页 Title、H1、canonical、hreflang、Offer 与改前一致。
6. `npm run typecheck`、`npm run test:seo`、`node scripts/_check_pricing.mjs`（会导入 `_check_pricing_page.mjs`）、`npm run test:i18n`、`npm run test:contrast`、`npm run test:changelog`、`npm run build` 通过，记录实际命令与结果。重活串行，开工前看 load 与 MemAvailable，可用内存低于 2 GiB 或已有重活时等待。
7. 公开页、文档 bundle、`/llms.txt`、`/api/docs` 不含本文件名、卡号或内部正文；本文件只存于仓库根 `internal-docs/`。

## 文件冲突面

`spa/src/components/PublicFaq.tsx`、`spa/src/pages/PricingPage.tsx`、`spa/src/pages/PublicFaqPage.tsx`、`spa/src/pages/HomePage.tsx`（若需调整外层容器）、`worker/seo.ts`（`renderFaq`、pricing 与 faq 分支）、`scripts/_assert_public_faq.mjs`、`scripts/_check_seo.mjs`、`scripts/_check_pricing_page.mjs`、四份 `CHANGELOG*.md`。

在途卡重叠（均并行，不设 `blocked_by`，先合并者为基线，后合并方 rebase）：

- `8e11acbe` 首页 CTA 层级（REVIEW，分支 `feature/koinote-cta-1ie`）：改 `HomePage.tsx` 首屏与 `worker/seo.ts` home 分支，不碰 FAQ 区，预计只有 changelog 冲突。
- `7bc65e0c` 首页信任区、`f5af0887` 首页模板展示区：可能改 `HomePage.tsx` 与 `worker/seo.ts` home 分支的区块顺序；若其先合并，本卡保持 FAQ 区位置不动，只改其内部。
- `c90ad1ff` 页脚：只在 changelog 上可能冲突。

## 证据与上线后观察

本次评估核对了卡面原文、`main` 源码、FAQ 相关测试与看板在途卡；需求文档 `design-polish-2026-12-12.md` 在本机不存在，未读到原文。评估阶段没有运行测试，未连接数据库，未访问生产。功能、浏览器与结构化数据校验由开发阶段验证。

## 默认决定（开发中可由负责人推翻）

1. 默认展开第一条，其余收起。
2. 定价页由两列卡片改为单列折叠列表，以满足“三处样式一致”。
3. 用原生 `<details>`，保证不执行 JS 的客户端也能读到全文。
