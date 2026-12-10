# Koinote 定价页 FAQPage

## 范围与根因

任务 a4ed781d-71fc-4a01-bbc1-3ed6d48f599d。定价页 `/pricing` 已在四语词条 `pricing.faqs` 中维护 8 条问答，Worker 首屏用 h3 + 段落渲染，SPA 用卡片 h3 渲染；但 `worker/seo.ts` 只为首页、MCP 指南和站内 AI 助手指南把问答交给 `faqStructuredData`，定价页没有 FAQPage JSON-LD。SPA 定价页也没有像其他三页那样在问答挂载、切换语言和离页时同步 head。

本卡只补结构化数据：不改 Title、H1、Meta Description、价格数字、权益列表、问答文案和 URL；不新增问答。

## 实际改动

- `worker/seo.ts`：定价页复用 `pricing.faqs` 生成 FAQPage，沿用 `faqStructuredData` 与 `FAQ_STRUCTURED_DATA_ID`。定价页正文已由 `pageBody` 的 h3 段落渲染，因此不再重复插入共享 FAQ 段落。
- `spa/src/components/PublicFaq.tsx`：把 head 同步逻辑提取为 `useFaqStructuredData`，原有 `PublicFaq` 继续调用，行为不变。
- `spa/src/pages/PricingPage.tsx`：调用同一 hook。SPA 接管首屏时更新已有脚本而不重复插入；切换语言时重写内容；卸载时移除脚本。
- 测试：`_assert_public_faq.mjs` 增加定价页 h3 结构的断言；`_check_seo.mjs` 覆盖 5 个定价入口；`_check_pricing_page.mjs` 覆盖 Worker 首屏脚本接管、四语切换和卸载清理。

## 验证

- `npm run typecheck`：SPA 与 Worker 类型检查通过，Wrangler 类型已是最新。
- `npm run test:seo`：`FAQPage initial HTML checks passed (20 route/locale responses)`；定价 SSR 四币种、Offer、缓存、回退和 HEAD 通过；定价 React 四语、加载/错误恢复、结账和 FAQ head 同步通过；首页 60 次渲染与 12 次挂载/卸载通过；SEO 导航 107 项公开页检查通过。
- `npm run test:i18n`：1147 通过，0 失败。
- `npm run test:docs-center`：16 通过，0 失败。
- `npm run build`：Vite 成功，复制 20 个 KaTeX 字体；仅保留既有的分块超过 500 kB 提示。
- 本地构建产物由 Wrangler 启动，后端使用临时定价响应。curl `/pricing`、`?lang=en|zh|fr|ja` 共 5 个入口均返回 HTTP 200；每页 1 个 FAQPage、8 个 Question，问题与答案与可见 h3/p 逐条一致；Title、H1、canonical 与改前一致，免费与终生 Offer 均保留。
- 真实无头浏览器：`/pricing?lang=zh` 首屏 1 个 FAQPage 且与 8 条可见问答一致；语言菜单切到法语后 URL、Title、H1 和 FAQ 同步为法语；跳到文档中心后 FAQPage 数量为 0；历史返回后恢复 1 个；从英文首页客户端导航到定价页后仅剩定价页的 1 个 FAQPage，首页 5 条问答被替换；定价页再进入助手指南后仅剩指南的 1 个 FAQPage。

## 证据边界

- 价格接口使用临时本地响应，未连接生产后端或实际数据库；生产 HTML、搜索引擎抓取与 GSC 变化留给部署与验收阶段观察。
- 从首页客户端跳转到定价页时，页面级结构化数据仍沿用基线行为（保留首页的 WebSite 实体）；本卡只保证 FAQPage 的添加、替换与清理，未扩大页面级实体的同步范围。
- 本次未改定价支付、会员权益、i18n 问答文案、公开文档与 `/llms.txt`。
