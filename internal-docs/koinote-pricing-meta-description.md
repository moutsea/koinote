# Koinote 定价页 Meta description 修复

## 范围与根因

任务 e37e6174-7d1b-4c95-bffa-04fb393625e8。产品观察到英文定价页摘要在单词中间以 `platform model usage ch…` 收尾。基线中四种语言的 `pricing.subtitle` 分别为英文 176、法文 220、中文 64、日文 103 个字符。`publicPageMeta("pricing")` 将副标题交给上限为 160 的共享 `clipDescription`，英文与法文均触发裁剪。

本卡用一个 PR 修订两个超长的定价页副标题，并覆盖同源 SEO 输出。中文、日文、FAQ、Title、H1、canonical、路径、价格及全站裁剪规则均在范围外。

## 实际改动与影响

- 英文副标题保留免费功能、终身会员的 MCP 文档访问权与内置助手，以及平台模型按用量扣 credits 的说明。

  > Edit, sync, host images, export and share for free. Lifetime members get MCP document access and the built-in AI assistant. Platform model usage costs credits.

- 法文副标题保留免费功能与终身会员权益，并说明内置助手按用量扣 credits。

  > Éditez, synchronisez, hébergez vos images, exportez et partagez gratuitement. L’offre à vie inclut MCP et l’assistant IA intégré, facturé en credits à l’usage.

- 两个副标题各 159 个字符。SPA 定价页和 Worker 首屏均显示该副标题。现有元数据链路将同一文案写入 Meta、Open Graph、Twitter 和 JSON-LD 的 `SoftwareApplication.description`。

## 验收标准与本地验证

- 默认英文及显式法文页面应完整输出副标题，长度至多 160 个字符，以完整句号收尾。英文应保留 free、lifetime 或 MCP 之一。英文 Title 应为 `Pricing — Koinote`，H1 应为 `Upgrade once, write with confidence`，canonical 路径应为 `/pricing`。
- 在基线文案上复现 SEO 断言失败，实际摘要结尾为 `platform model usage ch…`。修复后，`npm run test:seo` 通过了 SPA 元数据与 Worker 首屏的逐字段断言、四语定价 SSR 和 React 用例，以及 107 项公开页面 head 检查。定价服务和结账走测试替身。
- 构建后用 `curl` 请求本机 Wrangler。默认英文 `/pricing` 及 `?lang=fr`、`?lang=zh`、`?lang=ja` 都返回 HTTP 200。逐页解析 HTML，可见副标题与上述四种摘要字段一致，长度依次为 159、159、64、103。英文 Title、H1 和 canonical 路径符合验收标准；本机请求为 HTTP，测试套件另行断言 HTTPS canonical。
- `npm run typecheck` 通过。`npm run test:i18n` 输出 1147 通过、0 失败。`npm run test:docs-center` 输出 16 通过、0 失败。`node --check scripts/_check_seo.mjs` 与 `git diff --check` 通过。仓库未定义独立 lint 脚本。
- `npm run build` 成功，复制 20 个 KaTeX 字体，Vite 提示部分分块大于 500 kB。需求文档位于仓库根的 `internal-docs/`；公开文档页面与 API 路由均未引用它，构建目录中也未发现本卡文件名或卡号。
- 本次改动不涉及数据库。上线后由产品侧复核生产 HTML，跟踪 GSC 中该页的曝光、点击与 CTR 1–2 周。搜索引擎可能改写摘要，CTR 回升不是开发验收条件。

## 风险、依赖与交付

风险级别为低。主要风险为裁剪丢失计费说明，以及首屏与客户端导航后的摘要不同。验证覆盖共用的翻译源、元数据生成和 Worker 首屏响应。

- 前置卡为空。开工基线为 `origin/main` 的 `1623cad336da32783f8cd6082f84105332eb2a6b`。
- 开发分支为 `feature/koinote-desc-title-b4n`，单卡单 PR，目标分支为 `main`。PR 负责人为当前卡指派的开发配置 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。
- 文件冲突面为 `spa/src/i18n/en.ts`、`spa/src/i18n/fr.ts` 和 `scripts/_check_seo.mjs`。同文件后续改动以本卡合并结果为基线重跑相关断言。
- 合并与上线由「部署与验收」负责。需要回滚时，回退本 PR 即可恢复原文与原测试。
