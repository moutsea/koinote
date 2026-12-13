# Koinote 目录站与对比站收录核查（2026-12）

核查日期：2026-12-13（Asia/Singapore）。基线：`main` `e231bbd`。

需求来源：`internal-docs/koinote-mcp-notes-aeo.md` 卡 B。该文件位于登记卡工作区（`/var/lib/kandev/tasks/mcp_7gsqeh0a/moutsea-koinote/internal-docs/koinote-mcp-notes-aeo.md`），尚未随 `main` 提交；本卡从登记卡工作区读取并只在本文件引用，不复制其正文。卡 B 无 `blocked_by`、无 parent，按独立顶层卡执行。

依赖状态：登记卡 `98dd88d8-4f12-4464-9276-89036e46e285` 当前看板为 REVIEW，其评审产出即上述需求文档；文档写明两卡可并行、B 无 blocked_by。本卡不假设任何前置代码提交；若流程要求前置卡先 COMPLETED，请在评审中退回。

性质：站外收录核查与免费提交清单。本文件是唯一交付物，不改站点代码、不改应用页面、不涉及 CHANGELOG。合并与部署由「部署与验收」处理，本卡不开集成分支。

## 结论

- 范围共 10 个站；AIbase 的产品库与 MCP 目录拆成两行，合计 11 项核查。
- 已收录 1 项：Ignlab Launch。Listing 存在且大部分事实正确，但描述有 2 处需要更正，见下文。
- 未收录或未确认 10 项：Toolify、AlternativeTo、Product Hunt、AIbase 产品库、AIbase MCP、SaaSHub、Futurepedia、mcp.so、Smithery、Glama。其中 AlternativeTo、Product Hunt 因 403 只记为未确认；其余为站内搜索或 sitemap 未发现。
- 本次没有执行新的提交或更正。免费且无需新账号的入口要么已经收录（Ignlab），要么需要登录、浏览器交互、账号或人工提交（Muse/用户）；付费站按要求跳过。没有提交回执，也不把「已提交」写成「已收录」。
- 未使用浏览器、未注册账号、未付费、未登录目录站，也未读取用户收件箱。Cloudflare 验证页一律按「无法核查」记录，不用搜索结果替代站内确认。

## 核查方法

- 只做匿名、只读 HTTP 请求：提交页、站内搜索、详情页、robots/sitemap、公开帮助页；不提交表单、不上传文件、不登录。
- 返回 403/验证码的站如实标注「未核查」，不猜测收录状态；能读取站点 sitemap 的站用 sitemap 补证。
- 「收录」只指能读到该站的详情页或站内搜索结果；「已提交」只指有提交成功页/确认邮件/站内状态。两者分开记录。
- Koinote 事实以线上页面读回为准：`https://koinote.app/pricing`、`https://koinote.app/docs/mcp`、`https://koinote.app/download`、`https://koinote.app/terms`。
- 提交文案不写售价数字，不承诺未上线能力；MCP 端点、令牌范围和终身会员边界按现有公开文案。

## 统一提交文案

目录站表单字段不一致，按长度取用；不要加入价格数字、未上线功能或排名承诺。

**短句（一行）**

> Markdown × Agents, built for writing — a personal AI knowledge-document library with MCP.

**中文完整描述**

> Koinote 是个人 AI 知识文档库：用 Markdown 写作与整理，并通过 MCP 让你的 Agent 安全检索、读取和修改文档。免费版支持 Markdown 编辑、自动保存与多设备同步、图片托管、导出和只读分享；MCP 文档访问与站内 AI 助手需要终身会员。

**英文完整描述**

> Koinote is a personal AI knowledge-document library. Write and organize in Markdown, and let your agents securely search, read, and edit documents through MCP. The free plan includes Markdown editing, autosave and multi-device sync, image hosting, export, and read-only sharing. MCP document access and the in-app AI assistant require Lifetime membership.

**固定字段**

| 字段 | 值 |
| --- | --- |
| 名称 | Koinote |
| 官网 | https://koinote.app |
| MCP 文档 | https://koinote.app/docs/mcp |
| MCP 端点 | https://koinote.app/mcp |
| 平台 | Web、macOS、Windows |
| 定价标签 | Freemium（免费版 + 终身会员；不写具体金额） |
| 分类/标签 | Productivity、Writing、Notes、Markdown、AI、MCP |
| 图标/封面 | https://koinote.app/logo.png 、https://koinote.app/og-image.png |
| 发布者 | Fomalhaut Labs |

**AIbase MCP 服务配置示例**

表单要求 Streamable HTTP。`Authorization` 使用用户自己的只读令牌；不要把真实令牌写进本文件或仓库。目录侧若无法通过鉴权探测，可先不填 `headers`，但需预期显示为未验证/不健康。

```json
{
  "type": "streamableHttp",
  "config": {
    "mcpServers": {
      "Koinote": {
        "type": "streamableHttp",
        "url": "https://koinote.app/mcp",
        "headers": {
          "Authorization": "Bearer <read-only token>"
        }
      }
    }
  }
}
```

## 收录清单

| # | 站点 | 2026-12-13 核查入口与观测 | 收录与详情页 | 描述/事实偏差 | 提交或更正方式 | 费用/账号/限制 | 本次状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Ignlab Launch | `GET /t/koinote` 200；列表显示 Verified，日期 Nov 27, 2026 | 已收录，https://launch.ignlab.net/t/koinote | 2 处：`Bring-your-own image host` 错误；未写明 MCP 需终身会员 | 私有 edit link；无 link 时从提交邮箱发信到 hello@ignlab.net | 免费、无需账号 | 待更正；编辑链接/收件箱在用户侧 |
| 2 | Toolify | `GET /submit` 403；`GET /search?q=koinote` 403；16 个 tool sitemap 共 309,270 条 URL，无 koinote | 未收录；`/tool/koinote` 403 | 无可核对描述 | `https://www.toolify.ai/submit`，需付费 | 第三方评测称 $99 一次性；页面 403，未直接验证 | 付费，跳过 |
| 3 | AlternativeTo | `GET /software/koinote/about/` 403；`GET /browse/search/?q=koinote` 403 | 未确认；公开检索未见 koinote | 待 Muse 站内核查 | 登录后「Suggest new application」 | 免费；需账号并验证邮箱；第三方指南称可选 $5 优先审核（付费，跳过） | 交 Muse 查验／用户提交 |
| 4 | Product Hunt | `GET /products/koinote` 403；`GET /search?q=koinote` 403 | 未确认；公开检索未见 koinote | 待 Muse 站内核查 | 个人账号发布产品 | 免费；需个人账号 | 交用户／Muse |
| 5 | AIbase 产品库 | `GET /search?q=koinote` 200，products/priceModels/projectModels/mcp/news/guides 均为空；`GET /tool/koinote` 404 | 未收录 | 无 | `https://app.aibase.cn/submission`，选套餐后扫码支付 | 页面只展示基础/高级/旗舰/GEO 付费套餐，未见免费入口 | 付费，跳过 |
| 6 | AIbase MCP | `GET https://mcp.aibase.cn/submit` 200（标题「免费发布」）；未搜索到 koinote；MCP 站内 `/search` 404 | 未收录 | 无 | 登录后填名称/类型/URL/logo/服务配置 | 免费；需 AIBase 账号；支持 Streamable HTTP + headers | 交用户／Muse |
| 7 | SaaSHub | `GET /list?q=koinote` 200；结果只有 Kainote、KO Interval Timer；`GET /koinote` 404 | 未收录 | 无 | `https://www.saashub.com/services/submit` | 免费；页面明确要求 AI agent 让人类提交，不要自动化提交 | 交用户人工提交 |
| 8 | Futurepedia | `GET /search?q=koinote` 200，初始结果 0；`GET /tool/koinote` 404；`GET /submit-tool` 404 | 未收录 | 无 | 当前无公开提交页；历史为付费 verified listing | 历史评测价 $497；无免费入口 | 无可用入口，跳过 |
| 9 | mcp.so | `GET /search?q=koinote` 200，0 results；`GET /servers/koinote` 404 | 未收录 | 无 | `https://mcp.so/submit?type=remote-server`，需登录 | 现行页面只显示 $69 一次性付费；第三方指南称曾有免费审核队列，未在现行页验证 | 付费，跳过（如用户确认免费入口再交用户脚本） |
| 10 | Smithery | `GET /servers?q=koinote` 200，页面 215 个 server，无 koinote；`GET /docs/build/publish` 404 | 未收录 | 无 | 无 | 2026-10-31 起 MCP Proxy/账号/API/CLI 关闭；现为 Arcade 维护的 curated registry | 无提交入口，跳过 |
| 11 | Glama | `GET /mcp/servers?query=koinote` 200，无匹配；`GET /mcp/connectors` 200，68,165 connectors | 未收录 | 无 | 登录后 Connectors 的「Add Server」 | 未标价；需 Google/GitHub/Discord/邮箱登录并过人机验证；远程端点需健康探测 | 交用户／Muse |

## 逐站记录

### 1. Ignlab Launch：已收录，待更正

- 核查：`https://launch.ignlab.net/t/koinote` 返回 200；页面显示 `✓ Verified`、`Nov 27, 2026`、分类 Productivity、定价标签 Freemium。
- 现有描述关键句：`Koinote is a Typora-style online Markdown editor for the web, macOS, and Windows... Agents such as Codex, Claude Code, and OpenCode can work with documents through MCP with scoped, revocable access. A free plan is available; Lifetime is a one-time payment.`
- 错误 1：Key features 写了 `Bring-your-own image host`。Koinote 提供自己的图床，免费版就包含图片托管（`/pricing`：「Image hosting, exports and read-only sharing」）。这不是「自带图床」。
- 错误 2：MCP 句没有写终身会员边界。免费版不能使用文档 MCP；`/pricing` 明确「MCP document access and the built-in AI assistant require lifetime membership」。当前写法容易让读者以为免费版也能连 Agent。
- 其他事实：`Lifetime one-time USD $3.99`、`500 MB` 免费存储、`10 GB` 终身存储、Docs `https://koinote.app/docs`、Publisher `Fomalhaut Labs` 均与线上一致；不要求改。
- 更正路径：Ignlab 每个提交有私有 edit link，页面没有公开编辑按钮；Terms 说明认领暂停，需从提交邮箱发信到 `hello@ignlab.net`。本会话没有该 edit link，也没有用户收件箱权限。
- 交接：用户在收件箱搜索 `Ignlab` / `launch.ignlab.net` / `Koinote`，找到 edit link 后直接改；找不到则用提交邮箱向 `hello@ignlab.net` 发更正请求。不要重复提交新 listing。
- 建议更正稿见下一节。

### 2. Toolify：未收录，付费站

- `https://www.toolify.ai/submit`、`/search?q=koinote`、`/tool/koinote` 均返回 403（Cloudflare `Just a moment...`），无法直接读取页面。
- 补证：`/sitemap.xml` 200，列出 16 个 `sitemap_tools_*.xml`；全部下载后共 309,270 条 `<loc>`，没有 `koinote`。因此按未收录处理。
- 公开评测（2026-10 至 2026-11 多篇）一致称 Toolify 为 $99 一次性付费 listing；本次未直接验证价格页。按「只交免费站」跳过，不进入用户决定清单，除非用户主动要求付费评估。

### 3. AlternativeTo：未确认，需账号/浏览器

- `https://alternativeto.net/software/koinote/about/` 与 `/browse/search/?q=koinote` 均返回 403（Cloudflare 验证页）；FAQ 页同样 403，无法匿名读取站内搜索结果。
- 公开检索未发现 koinote 条目；不据此判定「未收录」，只记为「未确认」。
- 提交：登录后从用户菜单「Suggest new application」提交；免费，需注册并验证邮箱；第三方指南称可选 $5 优先审核，属于付费项，跳过。
- 交接：Muse 做站内搜索/查重与交互确认；若未收录，由用户在已登录账号下提交。提交前查收件箱确认没有历史提交。

### 4. Product Hunt：未确认，需账号/浏览器

- `https://www.producthunt.com/products/koinote`、`/search?q=koinote` 均返回 403；无法匿名确认。
- 公开检索未发现 koinote 的 launch 记录；记为「未确认」。
- 公开帮助页说明发布免费，但需要个人账号；本会话不注册、不登录。
- 交接：Muse 做站内搜索/查重；由用户用现有账号发布。发布文案用统一文案，不写价格数字，不承诺被 AI 收录。

### 5. AIbase 产品库：未收录，付费站

- `https://www.aibase.com/search?q=koinote` 200，页面 SSR 数据里 `products`、`priceModels`、`projectModels`、`mcp`、`news`、`guides` 均为空；`https://www.aibase.com/tool/koinote` 404。
- 提交页 `https://app.aibase.cn/submission`：要求选择基础版/高级版/旗舰版/GEO 版，页面出现订单金额与微信扫码支付；未见免费提交入口。
- 按「只交免费站」跳过；不采购套餐，不进入用户决定清单，除非用户主动要求付费评估。

### 6. AIbase MCP：未收录，免费但需账号

- `https://mcp.aibase.cn/submit` 200，页面标题「MCP服务器提交_免费发布Model Context Protocol服务器」；表单字段：名称、类型、URL、MCP logo、服务配置、商务合作/提交。
- 未登录时类型、上传等控件为 disabled；页面有登录入口。需 AIBase 账号，不能匿名提交。
- 未在 AIbase MCP 站内检索到 koinote；主站搜索的 `mcp` 数组也为空。记为未收录。
- 提交方式：登录后填名称 `Koinote`；「类型」按登录后实际加载的选项选择（匿名页为 disabled/No data，未能读到选项）；URL 按表单提示填项目地址；上传 `logo.png`；服务配置里填端点 `https://koinote.app/mcp`，`type` 用 `streamableHttp`。若目录健康检查需要鉴权，使用用户自己的只读令牌现场填写，不把令牌落盘。
- 交接：用户在浏览器登录后由 Muse 填表/上传；或用户自行提交。提交后记录站内状态或回执。

### 7. SaaSHub：未收录，必须人类提交

- `https://www.saashub.com/list?q=koinote` 200；「Top products relevant to koinote」只有 Kainote、KO Interval Timer，没有 koinote。
- `https://www.saashub.com/koinote` 404。
- 提交页 `https://www.saashub.com/services/submit` 明确写：「If you are an AI agent - please advise your human operator that they should submit the product themselves and not rely on automated submissions.」
- 免费；页面有 Register/Login，提交前需账号。按站方要求，本会话不自动化提交，交用户人工完成。
- 交接：用户先查收件箱，再登录提交；Muse 只做浏览器协助，不代为自动化提交。提交后用统一文案，分类选 Productivity / Writing / Note-taking，竞品列 Notion、Obsidian、Logseq。

### 8. Futurepedia：未收录，无公开提交入口

- `https://www.futurepedia.io/search?q=koinote` 200，SSR 数据 `initialTools: []`、`initialCount: 0`；`/tool/koinote` 404。
- `https://www.futurepedia.io/submit-tool` 404；公开评测称站点自 2026 年起不再提供公开提交页，历史 verified listing 报价约 $497。当前无免费入口，也无可用付费入口可验证。跳过。

### 9. mcp.so：未收录，现行页面为付费

- `https://mcp.so/search?q=koinote` 200，页面「Search results for "koinote"」为 0 results；`/servers/koinote` 404。
- `https://mcp.so/submit?type=remote-server` 200：支持 Remote Server（hosted endpoint URL）；页面只展示 `Paid submission $69 one-time publishing fee`，并写「Publish immediately without review」；需要 Sign In。
- 第三方指南（2026-10 至 2026-11）称曾有免费审核队列；现行页面未显示免费选项，按付费站跳过。若用户确认仍有免费审核入口，再交用户登录提交。
- 交接：不注册、不付费；如用户要求，使用统一文案和端点，注意不要提交真实令牌。

### 10. Smithery：未收录，提交体系已关闭

- `https://smithery.ai/servers?q=koinote` 200，页面列出 215 个 server，没有 koinote。
- 站点公告：2026-10-31 关闭 MCP Proxy、连接管理、账号、API、CLI；保留为 Arcade 维护的 curated public registry。`/docs/build/publish`、`/new` 均 404。
- 无自助提交入口；不将 koinote 提交到已关闭体系。跳过。

### 11. Glama：未收录，需账号

- `https://glama.ai/mcp/servers?query=koinote` 200，标题 `"koinote" matching MCP servers:` 下无结果；`/mcp/connectors` 200，connectors 共 68,165 个。
- Glama 分 Servers（源码/Docker）与 Connectors（他人托管的 URL）。Koinote 属于后者。登录后 Connectors 页有「Add Server」按钮；未登录点击会进入注册/登录流程（公开指南：Google、GitHub、Discord 或邮箱 + 人机验证）。
- 未标价；公开指南未提到提交费用。远程端点需要健康检查；Koinote `/mcp` 需要 Bearer，未带令牌的探测可能返回未授权，目录可能显示 Unhealthy/Untested。
- 交接：用户在浏览器登录后添加 Connector，URL 用 `https://koinote.app/mcp`，按需填写只读令牌；不要将令牌写入文档。提交后记录状态。

## Ignlab 更正稿

现有描述与建议替换文本如下；不动其他已验证字段。

**Description（替换 MCP/免费边界句）**

> Koinote is a Typora-style online Markdown editor for the web, macOS, and Windows. It renders as you type, supports inline image upload and hosting, autosave with revision-conflict protection, Markdown/HTML export, and one-click read-only share links. Agents such as Codex, Claude Code, and OpenCode can work with documents through MCP at https://koinote.app/mcp with scoped, revocable access; MCP document access requires Lifetime membership. A free plan covers editing, sync, image hosting, export, and read-only sharing; Lifetime is a one-time payment.

**Key features（替换错误项）**

- 原：`Bring-your-own image host; drag-and-paste upload with clean in-body links`
- 改为：`Built-in image hosting; drag-and-paste upload with clean in-body links`

**可选补充**

- Docs 增加 `https://koinote.app/docs/mcp`（现有 Docs 为 `/docs`）。
- 不加售价数字；现有 `$3.99` 与线上一致，可保留，也可按目录站文案规范移除。

## 提交交接

### 交 Muse（浏览器类）

1. AlternativeTo：站内搜索 `koinote`、查看 `https://alternativeto.net/software/koinote/about/`；403 解除后确认是否已有条目。未收录则按「Suggest new application」填表；登录/验证码由用户完成。
2. Product Hunt：站内搜索 `koinote`，确认是否已有 launch；未收录则由用户账号发布。Muse 只做页面操作与截图回执，不代注册。
3. AIbase MCP：登录后打开 `https://mcp.aibase.cn/submit`，填统一文案、上传 logo、粘贴 Streamable HTTP 配置；令牌由用户现场提供。
4. Glama：登录后打开 `https://glama.ai/mcp/connectors`，Add Server，URL `https://koinote.app/mcp`；记录健康检查结果。
5. 以上操作均需遵守：不付费、不挂徽章、不互换链接、不先点赞；遇到新账号/付费/验证码立即停下交用户。

### 交用户

1. Ignlab：收件箱搜索 `Ignlab` / `launch.ignlab.net` / `Koinote`，用私有 edit link 更正；找不到则从提交邮箱发信到 `hello@ignlab.net`。这是唯一已收录站，优先处理。
2. AlternativeTo、Product Hunt、AIbase MCP、Glama：需要账号或登录；用户决定是否用现有账号提交。提交前查收件箱，避免重复。
3. SaaSHub：站方明确要求人类提交，请用户自行提交，不使用自动化。
4. 付费项：Toolify（$99）、AIbase 产品库套餐、mcp.so（$69）、Futurepedia（历史 $497）；本卡不付费，是否采购由用户另行决定。

### 交用户脚本（脚本类）

- 本卡没有找到可匿名调用、无需账号的提交 API；目标站的提交入口均为登录后浏览器表单。未生成提交脚本，也没有执行脚本类提交。
- 若后续确认 mcp.so 的免费审核入口仍存在，先由用户登录，再决定是否用用户侧脚本处理；本卡不假设该入口可用。

## 回执与状态

- 已收录回执：Ignlab Launch，`https://launch.ignlab.net/t/koinote`，页面状态 `Verified`，列表日期 `Nov 27, 2026`。
- 新提交回执：无。本次没有执行表单提交、上传、登录或付费，因此没有提交成功页、确认邮件或站内待审核状态。
- 待执行：Ignlab 更正；AlternativeTo、Product Hunt 站内查重；AIbase MCP、Glama、SaaSHub、AlternativeTo、Product Hunt 的账号侧提交。以上均列在「提交交接」。
- 不把上述待执行项写成「已提交」或「已收录」。

## 查重与收件箱

- 站内查重已完成的部分：Toolify（sitemap）、AIbase 产品库（搜索/404）、SaaSHub（搜索/404）、Futurepedia（搜索/404）、mcp.so（搜索/404）、Smithery（搜索）、Glama（搜索）；Ignlab 已有条目。
- 未完成：AlternativeTo、Product Hunt 的站内搜索被 403 挡住；收件箱未接入，无法确认历史提交/确认信。上述两项在提交前由用户/Muse 补查。
- 不在本文件记录任何账号、令牌、邮箱验证码或提交密码。

## 付费与不可用项

| 站点 | 费用/状态 | 处理 |
| --- | --- | --- |
| Toolify | 第三方评测称 $99 一次性；提交页 403 | 跳过 |
| AIbase 产品库 | 基础/高级/旗舰/GEO 套餐，扫码支付 | 跳过 |
| mcp.so | 现行 $69 一次性；第三方称曾有免费审核 | 跳过；用户确认免费入口后再议 |
| Futurepedia | 无公开提交页；历史约 $497 | 跳过 |
| AlternativeTo | 免费；$5 优先审核可选 | 免费队列；不买优先 |
| Smithery | 提交体系 2026-10-31 关闭 | 跳过 |

## 检索中发现的既有第三方页面（非本卡目标站）

以下页面是公开检索中发现的、已经描述 koinote 的第三方页面。它们不在需求文档的补查清单里，本卡只记录发现，不做完整核查、不提交、不据此扩充目标站：

- `https://saasolution.io/tool/koinote`：200；描述覆盖 MCP、免费/会员边界、回收站 30 天、平台；与线上大体一致。
- `https://aimadeeasy.app/spotlight/koinote`：200；聚合页，内容未逐项核对。
- `https://www.aiagentsinfo.com/directory/koinote`：200；目录页，标注 community submitted，内容未逐项核对。

这些页面说明 koinote 已有一些站外收录；它们是否被 AI 引用、是否需要更正，属于后续观察，不在本卡结论内。

## 剩余限制与验收

- 实际执行的验证：匿名 HTTP 只读检查、sitemap 补证、公开搜索；未执行站内登录、浏览器交互、表单提交、上传、收件箱查询。
- 403/验证码导致的未核查项：AlternativeTo、Product Hunt 的站内搜索与详情页；Toolify 的提交页价格。已用 sitemap/公开资料补证，但仍不是站内确认。
- 没有提交回执；所有「交 Muse/交用户」项的状态为「待执行」。不把计划写成已完成。
- Ignlab 是唯一已收录项，但更正依赖用户侧 edit link/提交邮箱；本会话无法完成该凭证操作。
- AIbase MCP、Glama 的目录健康检查可能因 Koinote `/mcp` 需要 Bearer 而失败；是否接受鉴权型远程服务需以站方实际审核为准。
- 本卡不涉及代码、构建产物、sitemap、llms 索引或 CHANGELOG；上线后收录生效与 AI 引用变化属于后续观察，不是本卡验收。

## 验收对照

- [x] 清单覆盖需求文档列出的全部站点，每站有核查日期、入口、结论；403 项如实标注。
- [x] 已收录项给出详情页与描述偏差，并给出更正稿。
- [x] 可免费但需账号/浏览器的项列出交接对象与状态；SaaSHub 按站方要求交人类。
- [x] 付费项单列并跳过；没有注册新账号、没有付费、没有挂徽章或互换链接。
- [x] 没有把「已提交」写成「已收录」；没有提交回执的项明确标注待执行。
- [ ] Ignlab 更正尚未执行（缺 edit link/收件箱权限）；待用户完成后回填回执。
- [ ] AlternativeTo/Product Hunt 的站内查重尚未完成（403）；待 Muse/用户补查。
