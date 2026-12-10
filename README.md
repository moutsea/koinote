<div align="center">

<!-- logo.png 是几乎纯黑的墨（平均亮度 3/255），在 GitHub 深色主题下会整个消失。
     用 <picture> 按主题切换：GitHub 支持 prefers-color-scheme 媒体查询。 -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo-dark.png">
  <img src="public/logo.png" alt="Koinote" width="96" height="96">
</picture>

# Koinote 锦鲤笔记 —— 个人 AI 知识文档库

用 Markdown 写作与整理，通过 MCP 让 Agent 安全检索、读取和修改文档。免费版支持编辑、同步、Koinote 图床、导出与只读分享，MCP 和站内 AI 助手需要终身会员。

**[koinote.app](https://koinote.app/?lang=zh&utm_source=github&utm_medium=readme&utm_campaign=product_home)** —— 打开即用，不必自己部署

[English](README.en.md) · [在线更新日志](https://koinote.app/changelog) · [中文更新日志](CHANGELOG.zh.md) · [路线图](docs/ROADMAP.zh.md) · [设计文档](docs/DESIGN.zh.md) · [MIT License](LICENSE)

[![CI](https://github.com/moutsea/koinote/actions/workflows/ci.yml/badge.svg)](https://github.com/moutsea/koinote/actions/workflows/ci.yml)

</div>

---

## 这是什么

[试写 Markdown 模板](https://koinote.app/templates/meeting-notes?lang=zh&utm_source=github&utm_medium=readme&utm_campaign=markdown_templates) · [微信公众号排版实战](https://koinote.app/docs/wechat-markdown-formatting?lang=zh&utm_source=github&utm_medium=readme&utm_campaign=wechat_workflow) · [MCP 接入指南](https://koinote.app/docs/mcp?lang=zh&utm_source=github&utm_medium=readme&utm_campaign=mcp_first_task)

Koinote 是个人 AI 知识文档库：用 Markdown 写作与整理，通过 MCP 让你的 Agent 安全检索、读取和修改文档。写作时无需分栏预览，输入的 Markdown 会直接显示为排版后的样子。

和本地 Markdown 编辑器的五个区别：

- **图片粘贴即上传** —— 存进自己的 R2 图床，正文里是干净链接而不是一坨 base64
- **一键导出到自媒体** —— 微信公众号复制内联富文本并可保存到草稿箱，知乎可在确认后直接发布，X 支持文章发布；可在设置中开启或关闭平台，也能配置自定义 HTTPS API；网页端和桌面端均可绑定最多 5 个公众号、设置默认账号；封面可用 Koinote Logo+标题、正文图片或 AI 生成
- **文档在云端** —— 多设备同步、可分享
- **Agent 通过 MCP 读写文档** —— Codex、Claude Code、OpenCode、OpenClaw 等客户端
- **AI 审阅式优化**（会员）—— 模型先给出标题、正文和排版 Diff，用户逐条决定是否应用

仓库还包含基于 Tauri 2 的 macOS / Windows 客户端（1.0.0 正式版）：文档与图片本地优先保存，恢复网络后
自动上传图片、替换正文地址并同步文档；登录在系统浏览器完成，通过 `koinote://auth` + PKCE
把短期访问令牌交回客户端。

> 当前开源版包含完整的编辑、图床、导出、分享、MCP 与会员闭环；终生会员还可使用
> AI 优化，逐条审阅并落实标题和正文建议。

### 下载桌面客户端

[官网下载入口](https://koinote.app/download?lang=zh&utm_source=github&utm_medium=readme&utm_campaign=desktop_download)提供 macOS Apple 芯片、macOS Intel 和 Windows x64
安装包、SHA-256 校验文件及版本说明。客户端启动后通过 Cloudflare R2
自动检查更新，也可在账户菜单手动检查；更新包使用独立的 Tauri 签名验证。

当前安装包尚未购买平台证书，macOS 只做 ad-hoc 签名，首次运行会看到安全提醒：请右键应用
选择“打开”，或在“系统设置 → 隐私与安全性”中选择“仍要打开”。若提示应用“已损坏”，先核对
Release 中的 SHA-256，再执行：

```bash
xattr -dr com.apple.quarantine /Applications/Koinote.app
```

Mac 的 ad-hoc 签名还可能在客户端更新后再次触发钥匙串授权。客户端无法读取保存的登录信息时会显示重试提示；请先解锁登录钥匙串，并在系统询问时允许 Koinote 访问。要让跨版本应用身份保持稳定，仍需配置同一 Apple Developer ID 签名身份；Tauri 更新包签名不能替代它。

## 功能

**编辑**

- 所见即所得，无分栏预览。标题、列表、引用、表格、任务列表、代码块
- 代码高亮 37 种语言（highlight.js common 集）
- LaTeX 公式，行内 `$…$` 与块级 `$$…$$`，点击可回到源码
- 多标签同时开多篇、大纲导航、文件夹树、拖拽移动
- 15 款四语 Markdown 模板：免费提供会议纪要、每日记录、周复盘、任务清单、通用表格；会员解锁日报、周报、OKR、KPI、文章策划、README、PRD、论文阅读、决策记录与技术方案
- 移动端使用文档抽屉切换文章，桌面端保留可调宽度文件树
- 全局搜索标题与 Markdown 正文，`⌘K` / `Ctrl+K` 唤起并高亮命中位置
- 自动保存（防抖），失败会明确告知而不是静默丢内容
- revision 乐观锁检测网页与 Agent 的并发修改；冲突时保留本地草稿并提供合并界面
- 会员可查看、逐行比较和恢复文档历史，每篇保留 1–100 版；即使关闭历史，Agent 写入仍保留 1 个安全快照
- 会员可用 Koi AI 按指令优化当前文章并审阅差异，详见 [Koi AI](#koi-ai)

**会员与定价**

- 免费版 500 MB 云端空间和 5 款基础模板；终生会员一次付费得 10 GB、10 款高级模板、MCP、版本历史、AI 优化和 1,000 credits
- 独立 `/pricing` 页面对比两档权益，价目表从后端读取，支持 USD / CNY / EUR / JPY
- Stripe 一次性付款，支持银行卡、支付宝和微信支付
- 邀请奖励：专属链接自动带入邀请码，新用户注册后双方各得 500 MB，每账号累计最多 5 GB

**账号安全**

- 邮箱验证码注册与密码登录，另支持 Google / GitHub OAuth
- 邮箱密码账号支持验证码找回与登录后修改密码
- 修改或重置密码会立即失效其他设备上的旧会话；也可单独执行“退出其他设备”
- 找回密码请求对未知邮箱和 OAuth-only 账号使用统一响应，验证码只保存 HMAC
- 用户可在 Dashboard 输入当前邮箱并二次确认，立即注销账号；图片异步回收，必要财务记录解除账号关联后依法保留

**桌面客户端（正式版）**

- macOS 与 Windows 共用 React / TipTap 界面，Tauri 只承载原生窗口、SQLite、深链和系统钥匙串
- 可选择无需账号的完全本地模式：密码经 PBKDF2 派生 AES-GCM 密钥，文档、文件夹名称与图片加密写入 SQLite；该模式禁用同步、分享、会员、MCP、更新检查及其他全部网络请求
- 本地模式与账号离线缓存使用独立命名空间；登录账号后可再次验证本地密码，将当前本地文档、目录和图片复制为普通账号文档，导入后两边继续独立演进
- 文档、目录、标签页和图片本地优先；离线可创建、编辑、粘贴图片、搜索和整理，联网后自动上传本地图片、替换为图床 URL 并同步正文
- 已同步的站内图片自动缓存上限为 512 MB，也可在客户端首页手动清空；清空后会按打开的文档重新缓存，退出账号会删除全部本地副本
- 客户端主导航提供 MCP / 版本控制文档和价格页，联网时可管理 MCP 令牌、查看活动日志、发起会员 Checkout，并由管理员查看站点统计；账号注销会同时清理本机 SQLite 数据与钥匙串令牌
- 网页与客户端在前台定时检测远端修改，窗口重新聚焦时立即检查；无本地改动时自动更新，有草稿时提示处理冲突
- revision 冲突会同时保留本地稿与云端稿，由用户明确选择，不用“最后写入者”静默覆盖正文
- OAuth / 密码登录仍在系统浏览器完成；PKCE 授权码单次有效，访问令牌 15 分钟，刷新令牌 30 天轮换
- 访问令牌、刷新令牌和未完成的 PKCE verifier 只存 macOS Keychain / Windows Credential Manager，不进 SQLite
- 启动后自动检查签名更新，账户菜单也可手动检查并查看下载进度；安装完成后自动重启

**图床**

- 粘贴或拖入即上传到 Cloudflare R2
- 从网页粘贴的外链图片自动转存，避免对方删图后裂图
- 按 magic byte 校验真实类型，拒收 SVG（能内嵌脚本）
- 每用户配额（免费用户默认 500 MB，终生会员 10 GB，邀请奖励最多叠加 5 GB；均包含正文与图片）
- 网页显示自有图片时走同源 `/images/...`，导出保留 CDN 地址，避开浏览器
  CORS / Local Network Access 误拦截
- 文档删图后异步回收不再引用的 R2 对象；删除前会复查引用，CDN 模式同时清缓存

**导出**

| 格式           | 说明                                                       |
| -------------- | ---------------------------------------------------------- |
| Markdown       | 原样导出                                                   |
| HTML           | 单 HTML 文件，正文样式内嵌；KaTeX CSS 与图片仍使用外部地址 |
| DOCX           | 走文档树构建，公式保留 LaTeX 源码                          |
| PDF            | 桌面端直接保存；浏览器端打开系统打印面板。文字可选、可搜索 |
| **自媒体平台** | 微信公众号草稿箱、知乎 OpenAPI 直发或网页辅助发布、X Article 直接发布（图片由服务端上传）；支持开关和自定义 HTTPS API 平台 |

「我的文档」还支持批量迁移：可导入单个 `.md`、带图片的文件夹或 ZIP，也可把全部
文档、文件夹结构和引用图片一次导出为可再次导入的 ZIP。

富文本导出做了不少细活：代码高亮在导出时重新生成（编辑器里的高亮是视图装饰，
不在文档里）、缩进用不换行空格 + `<br>` 承载（微信会剥掉 `white-space`）、
代码块带 Mac 窗口三点、公式栅格化成图片上传。

微信公众号提供 20 套可直接内联的排版主题。除经典媒体与技术文档风格外，还加入
Koinote Paper（暖纸长文）、Koinote Signal（产品与 AI）、Koinote Notes（知识笔记）
和 Koinote Pulse（社区通讯）四套原创主题；编辑器预览与复制到微信使用同一套规则。
主题名称和分组会跟随当前界面语言显示。

### 微信公众号草稿箱

终生会员可以在网页端或桌面客户端绑定最多 5 个已认证公众号，选择默认账号后，把当前文章和内联主题效果直接保存到指定账号的草稿箱。使用时依次完成：

1. 在微信公众平台准备 AppID、AppSecret，并将 Koinote 云端出口 IP 加入接口白名单。
2. 打开 Koinote「设置 → 微信公众号」完成绑定；AppSecret 只在服务端加密保存。
3. 在编辑器选择「导出到自媒体 → 微信公众号 → 同步到账号草稿箱」，再选择封面并确认保存。

封面不是必需项，可使用 Koinote Logo + 标题、正文图片或 AI 生成的图片。每次成功同步到草稿箱消耗 20 credits；每次成功生成 AI 封面另消耗 20 credits。失败不会扣除对应费用。文章只会进入草稿箱，不会被 Koinote 直接发布。完整的微信后台配置和排查步骤见[公众号配置教程](https://koinote.app/docs/wechat-official-account)。

在文档封面弹窗选择「AI 生成」后，可以上传一张参考图，预览、替换或移除，再填写描述生成微信封面。支持 PNG、JPEG、GIF、WebP，最多 5 MiB、3,600 万像素；点击生成才会将处理后的图片发送给配置的模型服务，参考图不保存到文章。带参考图的生成要求服务支持 [OpenAI Images 编辑接口](https://developers.openai.com/api/reference/resources/images/methods/edit)，沿用同一封面模型和积分规则。

### 知乎直接发布

在「设置 → 知乎」绑定知乎开放平台凭证后，可在编辑器选择「导出到自媒体 → 知乎」并确认直接发布。文章不会写入知乎草稿箱；OpenAPI 直发暂不支持包含图片的文章，发布前会明确提示。

如果没有 OpenAPI 凭证，仍可使用知乎面板中的「复制并打开知乎」：Koinote 会复制带主题的标题和正文（包含图片）并打开知乎写作页，用户粘贴完整内容后自行确认发布。

### X 文章发布

在「设置 → X」通过 X 官方 OAuth 2.0 授权绑定账号。只有 X Premium 或 Premium+ 账号可以发布 Article；编辑器的 X 面板会把标题、正文和图片作为一篇 X Article 发布。正文按 X Articles API 的加权字符规则限制为最多 10,000，图片最多 20 张，超出时会在发布前提示，不会静默截断。每次成功发布消耗 20 Koinote credits。OAuth 令牌只在服务端加密保存。

**分享**

- 两档权限：知道链接即可访问 / 需要口令
- 放宽权限时强制换 token，老链接立刻失效
- 口令 bcrypt 存哈希，两层限流防爆破
- 分享页动态生成网页标题与 OpenGraph 卡片，显示累计阅读次数，并允许登录用户“复制到我的 Koinote”
- 口令分享在解锁前不暴露标题、摘要或封面；阅读统计只保存累计数，不记录访客身份

**MCP**

- 支持 Codex、Claude Code、OpenCode、OpenClaw 等 Streamable HTTP MCP 客户端，配置见 [Agent 文档访问](#agent-文档访问mcp)
- Dashboard 的 MCP 活动日志保留 180 天，记录工具、令牌、文档、结果与耗时，不记录正文或令牌内容

**界面**

- 四语：中文 / English / 日本語 / Français
- 深浅色主题，水墨风格视觉

**更新与提醒**

- 每次发版从四语更新日志自动提取要点，向发版前已注册的用户展示一次；管理员也可在后台编写提醒，由后端 LLM 译为四语后统一发布
- 公开 `/changelog` 页面直接读取仓库的 `CHANGELOG.md`，按版本时间线展示

**管理后台**

- 用户与会员规模、按币种收入、订单、全站存储、30 天趋势、产品转化漏斗、D1/D7/D30 留存、最近用户与付款
- 服务监控读取宿主机 CPU、内存、磁盘与网卡流量
- 可选接入 Cloudflare Analytics，查看当天边缘 UV / PV、请求数和流量

## 技术栈

```
浏览器 ──▶ Cloudflare Worker ──┬─ 托管 SPA 静态资源
                               ├─ /api/images/* 与 /images/* ──▶ R2
                               ├─ /api/internal/email/* ──▶ Email Sending
                               └─ 其余 /api/*、/mcp ──▶ Go 后端 ──▶ PostgreSQL
Go 后端 ──内部回调────────────▶ Worker（验证码邮件 / R2 回收）
PostgreSQL ──pg_dump / AES-256-GCM──▶ 私有备份 R2（每 6 小时）
浏览器 ──Stripe Checkout──────▶ Stripe ──签名 Webhook──▶ Go 后端 ──▶ 飞书机器人
桌面端 ──本地 SQLite（正文与图片）──▶ 离线读写 ──联网同步 / Bearer token──▶ Worker / Go 后端 / R2
```

- **前端** Vite · React 19 · TypeScript · TanStack Router · Tailwind v4
- **编辑器** TipTap v3（ProseMirror）· tiptap-markdown · KaTeX · lowlight
- **后端** Go（stdlib `net/http`）· pgx · Stripe Go SDK · PostgreSQL 16
- **边缘** Cloudflare Worker · R2 · Email Sending
- **桌面端** Tauri 2 · Rust · SQLite · macOS Keychain / Windows Credential Manager

图片上传和外链转存统一在读取图片/访问原站前准入：Worker 按来源 IP（IPv6 按 /64 归并）每分钟约 240 次限制；Go 再按账号每分钟 120 次、每 24 小时 2,000 次，以及全站每分钟 1,200 次限制。不设全站每日上限：否则少数账号用满各自的日额度，就能让所有用户当天都无法上传。被配额拒绝的上传同样消耗次数，返回 `429` 和 `Retry-After`；导入会等待短期限制或保留续传任务，已保存的文档不重建。来源限制在 Cloudflare 各位置独立近似计数，后端预算沿用当前单进程限流器，重启会重置，多实例会各自计数，因此它们不是跨重启的计费硬上限。上线需先更新后端，再部署带 `IMAGE_WRITE_LIMITER` 绑定的 Worker。

公开同源读图（GET/HEAD `/images/`）只在边缘准入：每来源（IPv6 按 /64 归并）每分钟约 600 次；非法 key 在准入前拒绝，限流绑定缺失或出错时返回 `503`、不读取 R2。读图不回调 Go 后端，后端重启或故障不影响已上传图片（包括 Koi 生成的封面）的读取，也不存在会被少数来源打满、进而影响所有读者的全站额度。边缘计数在 Cloudflare 各位置独立近似，不是 Worker 请求费用的硬上限，也不替代公开 CDN 域名的 WAF/缓存规则。公开代理不转发 `/api/images/record`、`/api/images/admit`、`/api/images/rollback` 这几个仅供 Worker 调用的后端接口。

目录创建（网页、导入、桌面、MCP、整理器与 AI 操作）共用文档创建频率预算，账号目录数量由 `FOLDER_COUNT_LIMIT` 控制，默认 1,000。已存在目录的幂等重放在数量上限处仍可成功；桌面端保留受限的新目录和关联文档，继续处理其他修改及删除，释放额度后可重试。

图片写入前先在后端原子预留容量；预留未确认时不写 R2，对象写入失败或完成确认失败则回滚，并由持久回收队列兜底。未完成的预留十分钟后可回收，完成确认后才延长恢复租期，避免中断上传长期虚占配额。普通尚未保存进文章的图片保留 30 天，导入中和公众号临时图片保留 7 天；当前文档、封面和保留版本中的引用受回收检查保护。编辑中删掉的正文图片或旧封面 30 分钟后才进入回收，期间撤销或重新粘贴并保存会撤销这次回收；删除文档、清理历史版本和释放失败上传仍立即排队。回收会先在用户锁内复查并提交认领标记，再删除 R2；认领后的图片引用由数据库统一拒绝，返回 `image_unavailable`，本地未保存内容继续保留。桌面待同步原图在云端文档确认前不会成为可清理缓存；重试时续期已有图片，已到期图片从本地原件重传并替换正文、封面地址；账本里没有记录的早期图片（记账修复前上传或记账失败）先确认对象是否仍存在（并发检查，确认存在的结果在本机缓存 1 小时，短于删除后 24 小时的回收标记），仍可访问就保持原地址，既不重传也不阻塞同步。上线需先执行后端迁移 `0125_image_reference_claims.sql`，再部署带 `IMAGE_READ_LIMITER` 的 Worker 和客户端。公式图片每次上传使用独立对象，避免一个失败请求删除另一成功请求的结果；单次导出内仍缓存相同公式，跨次导出不再共用对象。

账号会话被动过期时，未保存草稿继续按账号保留，重新登录可恢复；明确退出或删除账号会发布跨标签撤销标记并清理该账号备份（包含本账号旧格式回退备份；无归属的旧版全局备份在明确退出时一并丢弃，其他账号已归属的备份保留），旧保存回调也不能重建。其他标签页保存成功只清理其已持有且未被替换的备份，不删除同一文档其他实例的新草稿。

浏览器会话使用无状态 HMAC-SHA256 签名 cookie；桌面端使用只在数据库保存 SHA-256 摘要的
不透明访问 / 刷新令牌，以支持轮换、撤销和修改密码后的统一失效。 新客户端续期前会在系统凭据库保存随机重试标识，同一次续期即使响应丢失或后端重启也可恢复；后端只保存恢复所需的摘要。正常续期后旧访问令牌最多再有效 60 秒，以容纳进行中的请求；不会延长其原有效期，重试也不会重置该宽限期。退出登录、改密码和非法重放仍会撤销会话。账号验证结果不一致时保留本地数据，并提供重新授权入口。升级时先部署后端并执行 `0090_desktop_refresh_recovery.sql`，再发布客户端；迁移不会注销已有会话。

## Agent 文档访问（MCP）

终生会员可以在 Dashboard 的「Agent 文档访问（MCP）」区域创建个人访问令牌（PAT），
然后让支持 Streamable HTTP MCP 的客户端连接 `https://koinote.app/mcp`。站内的
[MCP 知识库中心](https://koinote.app/docs/mcp)列出文档、仓库和配置同步工具与能力边界，并提供
[Codex](https://koinote.app/docs/mcp/codex)、[Claude Code](https://koinote.app/docs/mcp/claude-code)、
[OpenCode](https://koinote.app/docs/mcp/opencode) 和 [OpenClaw](https://koinote.app/docs/mcp/openclaw)
独立指南。AI 系统可读取 [llms.txt](https://koinote.app/llms.txt)。常规 MCP 文档工具只负责鉴权、文档读写、版本控制
与审计，由客户端提供模型能力；微信公众号 GEO 摘要生成和封面生成由平台统一配置的模型提供，
并消耗 credits。用户无需在 Koinote 配置模型 API Key。

PAT 支持只读、读写或仅发布 scope、1–365 天或永久有效、创建后修改有效期和单独撤销。数据库用 SHA-256 摘要鉴权，另用
AES-GCM 加密保存可恢复副本；账号本人可按需再次查看，列表不会直接返回完整令牌。每次文档 MCP
请求都会重新检查会员状态、有效期与撤销状态。建议先创建只读令牌，需要写入时再单独创建
读写令牌。Dashboard 的活动日志可分页追踪 Agent 调用过的工具、关联文档、结果与耗时，保留
180 天且不保存正文或令牌原文。

Codex 配置（把令牌放进环境变量，不要写进仓库）：

```bash
export KOINOTE_MCP_TOKEN='knt_mcp_...'
```

```toml
# ~/.codex/config.toml
[mcp_servers.koinote]
url = "https://koinote.app/mcp"
bearer_token_env_var = "KOINOTE_MCP_TOKEN"
```

Claude Code（写入项目的 `.mcp.json`；在启动客户端的环境中设置上面的令牌变量）：

```json
{
  "mcpServers": {
    "koinote": {
      "type": "http",
      "url": "https://koinote.app/mcp",
      "headers": { "Authorization": "Bearer ${KOINOTE_MCP_TOKEN}" }
    }
  }
}
```

OpenCode 配置需按主版本选择，可合入全局或项目级 `opencode.json`。V2 示例依据当前官方文档，V1 示例与既有接入方式一致。已有其它服务时保留它们，只添加 `koinote` 条目。详见 [OpenCode 指南](https://koinote.app/docs/mcp/opencode)。

OpenCode V2 使用 `mcp.servers`。

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "koinote": {
        "type": "remote",
        "url": "https://koinote.app/mcp",
        "oauth": false,
        "headers": { "Authorization": "Bearer {env:KOINOTE_MCP_TOKEN}" }
      }
    }
  }
}
```

OpenCode V1 使用 `mcp`。

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "koinote": {
      "type": "remote",
      "url": "https://koinote.app/mcp",
      "oauth": false,
      "headers": { "Authorization": "Bearer {env:KOINOTE_MCP_TOKEN}" }
    }
  }
}
```

OpenClaw：

```bash
openclaw mcp add koinote \
  --url https://koinote.app/mcp \
  --transport streamable-http --no-probe \
  --header 'Authorization=Bearer ${KOINOTE_MCP_TOKEN}'

openclaw mcp doctor koinote --probe
```

使用 `--no-probe` 先保存环境变量引用，再用 `doctor --probe` 从已保存的配置读取令牌并检查连接。当前官方文档要求在 Gateway 停止时运行 probe，请先核对所用版本的帮助说明。仓库曾在 OpenClaw 2026.6.10 上连接本地 Koinote MCP 验证，配置文件未保存令牌明文；此记录对应当时版本。

OpenClaw 2026.6.10 的 `doctor` 可能提示 `headers.Authorization contains a literal sensitive value`；若配置文件仍保存上述环境变量引用，这是对运行时展开值的误报，可忽略。

其他客户端无需 Koinote 专用适配：只要支持远程 Streamable HTTP MCP，并允许给请求设置
`Authorization: Bearer <PAT>`，即可使用相同端点和令牌接入。

只读工具包括分页列出文档和文件夹、按文件夹筛选、列出文件夹树、查看已绑定公众号（不返回密钥）、列出可用文档主题、查询 credits 余额、按标题与正文搜索、读取文档大纲和上下文、查找正文锚点、比较版本、分段读取正文、查看历史版本和列出回收站；读写令牌额外获得
新建、追加、整篇更新、精准文本补丁、修改元数据、创建/重命名/移动/删除文件夹、移动文档、批量移动文档、恢复版本、移入回收站与恢复文档。Agent 不能永久删除文档，永久删除只在
网页回收站提供标题确认；普通删除保留 30 天。整篇更新、追加、移入回收站和恢复都要求最新 revision；网页端使用同一套乐观锁并在冲突时提供
本地/远端合并界面。详细取舍见[设计文档](docs/DESIGN.zh.md#mcp-文档访问)。

读写令牌还可以调用 `sync_document_to_feishu`，从 Koinote 一键创建或更新已绑定的飞书文档。使用前请先在「设置 → 飞书」完成账号绑定；该工具只做 Koinote 到飞书的单向同步，以 Koinote 标题和正文覆盖飞书内容，不处理双向同步或冲突合并。

需要向微信公众号草稿箱推送时，请创建“仅发布”令牌。Agent 可先调用 `list_wechat_accounts` 选择默认账号或指定账号；该令牌可读取文档、生成或维护 GEO 摘要，并调用
`push_wechat_draft`，不会获得修改文档正文或删除文档的权限；推送会在服务端生成基础 HTML，不会套用文档的 Koinote 微信主题，并使用已绑定的公众号上传文章图片，属于外部副作用。每次成功推送消耗 20 credits。
封面默认为 Koinote 默认封面，也可选择正文图片或 AI 生成封面（每张 AI 封面额外消耗 20 credits）。

微信公众号 GEO 摘要也可通过 MCP 管理：`get_wechat_geo_summary` 用于读取已保存摘要和检查是否过期，读写或仅发布令牌可以调用
`generate_wechat_geo_summary` 生成并保存摘要，也可以用 `update_wechat_geo_summary` 修改文本或开关。生成统一使用平台模型，并按实际用量消耗 credits。
推送草稿时需显式传入 `includeGeo: true`，且摘要必须已启用并与当前文档匹配；默认不会把隐藏语料带入草稿。

## Skills/Agent 公开共享与 Clone / Fork

在自己的仓库页面选择「公开共享」，检查文件、选择许可证并确认发布。公开的是本次确认的版本；之后上传、编辑或恢复的私有内容不会自动公开，需要再次发布。每个仓库只提供当前公开版本，更新后旧版本的公开读取会停止。

- **浏览**：Hub 按设计、开发、Agent、写作、产品、研究、多媒体及其他主题分类，可单独查看系统收录和社区分享。搜索覆盖全部公开仓库及 GitHub 作者；每次展示 12 个，分类数量统计整个目录，手机端可横向选择主题。发布仓库时可选择分类。
- **Clone**：任何人都可以从「Skills/Agent Hub」浏览、预览并下载文件；桌面端可同步到本机，或复制无凭证的下载与合并指令给自己的 AI Agent。沿用文件校验、跨系统路径适配及覆盖前备份，不需要仓库 Token。 遇到服务限流会按提示等待后继续，已下载文件无需重下，等待期间可取消。
- **Fork**：付费用户启用仓库同步后，可将公开版本复制到自己的私有仓库，消耗自己的仓库容量并保留来源版本和许可证。它是独立副本，不自动跟随上游修改。
- **撤回**：作者可在仓库中撤回公开访问；即使关闭同步，也可以从公开详情页撤回。删除源仓库也会停止公开访问；他人已经下载或 Fork 的副本无法收回。

登录用户（含普通用户）可以 Star 收藏或取消收藏，列表和详情显示收藏数。公开目录按最近发布时间排序，Clone 的 AI 指令随界面语言切换（中文、英文、法文、日文）。Clone 次数记录的是发起 ZIP、本机同步或 AI 指令的请求，同一请求在 30 天内重试不重复计数，过期明细会清理但累计计数保留；它不代表已经下载或安装完成，匿名记录不保存 IP 或设备指纹。

仓库历史会显示变更说明。网页上传、编辑和恢复时可以选填；Agent 通过 REST 或 MCP 修改文件、删除文件或恢复版本时，建议提供 `comment`（最多 500 字，不能含凭据）。旧 Agent 省略或留空时仍可正常同步，历史以操作类型标识；新调用建议补上这个字段，例如 `{"workspaceId":7,"expectedRevision":3,"comment":"更新编码规范","upsert":[...]}`；Fork 和 GitHub 导入自动记录来源说明。

公开前会检查敏感内容和凭据文件，不能跳过；内容检查按仓库内的文件哈希和扫描规则复用，未变内容无需重复读取，路径和公开说明每次重新检查；已在私有仓库确认保存的敏感文件也必须先移除。共享快照复用仓库文件存储，历史清理不会删除仍公开的内容，相应空间继续计入作者配额。这里的 Clone/Fork 是文件分发和私有副本，不提供 Git 协议或自动合并上游。

仓库文件内容（含历史版本、公开快照和 GitHub 导入）存到独立的私有 **Cloudflare R2** 桶；PostgreSQL 仅保留仓库元数据、权限、版本索引和额度信息。所有读取仍经过权限检查，Fork 共用不可变对象并保留独立引用，源仓库删除不影响副本。旧文件上传并回读校验后自动迁移；R2 不可用时新上传报错，不回落到数据库。[配置、迁移与备份说明](docs/AGENT_REPOSITORY_STORAGE.md)。

### 从 GitHub 导入

付费用户启用仓库功能后，可在「我的空间 → Skills/Agent 仓库」选择「从 GitHub 导入」，填写仓库地址及可选的分支、标签或 commit。导入创建私有副本，检查后再明确发布，不会自动公开。公开仓库无需 GitHub Token；私有仓库可在「我的空间设置」保存仅对选定仓库授予 **Contents: read** 权限的 [GitHub Token](https://docs.github.com/en/rest/repos/contents?apiVersion=2022-11-28#download-a-repository-archive-zip)。Token 加密存储，只显示末四位，可随时移除，不进入公开内容或 AI 指令。

公开列表、详情和 Fork 副本均保留 **GitHub 原作者（仓库所有者账号或组织）及原始仓库链接**，同时记录实际导入的 commit 和原许可证。后续编辑、恢复、重新发布，以及源 Koinote 仓库被删除，都不会改变已创建副本的 GitHub 来源。副本可能经过修改，不自动跟随 GitHub 更新；导入时保留仓库内的 LICENSE、NOTICE 等文件，发布前仍需确认有权分享。

每次最多 2,000 个文件、单文件 5 MiB、解压后合计 64 MiB，并计入自己的仓库容量。导入检查敏感内容、路径和符号链接，不执行仓库代码，不拉取子模块或 Git LFS 对象；不满足要求时整次导入失败。固定到解析出的 commit 下载，重试同一请求不会重复创建仓库。

项目准备了[首批公开仓库清单与导入说明](data/agent-repositories/README.md)，包含 100 个经过实际导入验证的 GitHub Skills 仓库。清单固定版本并保留原作者、原始链接和许可证；管理员显式导入后归入独立的「系统收录」，不属于管理员个人账号，不占用个人仓库名额或空间；管理后台的「系统仓库」支持撤回和重新公开，删除管理员账号也不会删除这些仓库。普通用户自行导入和 Fork 仍归入个人空间；新内容不会在服务启动时自动发布。

## Skills/Agent 仓库访问（MCP）

打开仓库后，可通过「下载文件」勾选文件并下载 ZIP，保留目录结构。桌面客户端另提供「同步到本机」：扫描上传的 AI 路径可还原到原位置，其他仓库文件可保存到指定文件夹。覆盖前确认并自动备份同名原文件，不删除本机其他文件；仓库中途更新或文件校验失败时会停止保存，请刷新后重试。

仓库下载或同步每批最多 64 MiB、10,000 个文件；超出时请减少勾选并分批操作。该限制保护客户端内存，不影响云端容量。

跨系统恢复同样适用于「开发配置」快照：`.claude/skills`、`.codex/skills` 等路径相对于目标电脑的用户目录还原；VS Code（含 Insiders）、Cursor、Windsurf、Zed、pip、Poetry 的默认配置位置会在 Windows、macOS、Linux 之间映射，Claude Desktop 的 MCP 配置支持 Windows 与 macOS 互转。旧备份也适用，无需重新上传；确认框会显示变更前后的路径。无法适配的外系统目录、映射后冲突的路径会在写入前报错，可改为选择目录导出后整理。ZIP 和「选择目录」保留备份路径。文件里的绝对路径、命令、快捷键和脚本内容不会转换，依赖与脚本执行权限仍需在本机检查；自定义来源目录尚不支持自动识别。

开发/AI 配置的「编码 Agent」包含 **DeepSeek Harness**：默认扫描 `~/.dsh` 中的配置文件（含 `.credentials.yaml`、`.env`、`cordis.patch.yml`、旧版 `settings.yaml`）及 `profiles` 配置；跳过依赖、缓存和运行数据。`.dsh/skills` 与 `.dsh/AGENTS.md` 使用 Skills/Agent 仓库。默认路径可跨系统恢复，macOS/Linux 上全部配置文件（包括 `.env`、SSH 私钥和 `.credentials.yaml`）从临时写入开始就使用 `0600` 权限；ZIP 也保留此权限。自定义 `DSH_HOME` 暂不自动扫描，可手动选择 HOME 内的文件。目录依据：[官方配置说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/boot/app-boot/README.md)、[凭据存储说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/credentials/credentials-local/README.md)。

Skills/Agent 和开发配置的同步主入口均提供下拉选项：「通过 Koinote 同步」或「复制给 AI Agent」（网页中的 Koinote 选项下载 ZIP）。后者一次复制 MCP 地址、凭证和本机同步/合并指令，要求 Agent 检查本机环境、比较差异、备份原文件，并在冲突时询问用户。Skills/Agent 只复用专用、剩余有效期不超过一天的只读仓库 Token；否则创建有效期一天的 Token，可在仓库访问设置中撤销。已有的仓库读写入口保持独立。剪贴板受限或不可用时，可在弹窗全选文本后手动复制，也可重试；重试复用同一份凭证。

开发配置展开解锁后，在当前页面同步同一版本无需重复输入密码；退出页面、刷新或版本变更后需重新解锁。交给 AI 时使用独立的 `koinote-config-sync` MCP 连接（`/api/config-sync/mcp`），凭证只读、30 分钟有效且绑定单个快照版本，同时复制该版本的解密密钥。迁移密码、解密密钥和明文均不上传服务端；普通仓库或文档 Token 无法访问此接口。请仅将复制内容交给信任的 AI Agent。Agent 可经 MCP 获取元信息和小块密文，超过 8 MiB 的密文必须经同凭证下载接口获取整包（支持完整 64 MiB 上限），再在本机解密、合并；临时凭证无云端写入权限。 可在快照卡片点击「撤销 AI 授权」立即停止后续读取；修改账号密码、使所有会话失效或退出签发授权的桌面登录也会令凭证失效。已下载的内容无法撤回。剪贴板不可用时可在弹窗全选并手动复制，重试复用已有凭证。

在「我的空间 → 设置 → Agent 仓库访问 · API / MCP」创建仓库 Token，使用 **仓库 MCP 连接**标签中的配置。
连接地址同样是 `https://koinote.app/mcp`，服务名使用 `koinote-agent`，环境变量使用 `KOINOTE_AGENT_TOKEN`，
可与文档 MCP 同时连接。仓库 Token 仅访问当前账号自己的 Skills/Agent 仓库；文档 Token 不能用于仓库。

| 权限 | 工具 |
| --- | --- |
| 只读或读写 | `list_agent_workspaces`、`get_agent_workspace`、`read_agent_workspace_file`、`get_agent_workspace_prompt` |
| 只读或读写 | `get_agent_workspace_storage`、`list_agent_workspace_commits`、`get_agent_workspace_commit`、`read_agent_workspace_commit_file` |
| 读写 | `create_agent_workspace`、`manage_agent_workspace`、`update_agent_workspace`、`restore_agent_workspace_commit` |

- `agent_read` 用于读取，`agent_write` 可创建、重命名、删除仓库，以及增删文件和恢复历史。Token 授权当前账号的全部私有仓库，操作时应指定 `workspaceId`。
- 文件保持原始字节，读写使用 `contentBase64`。更新前先读取当前 `revision`，用 `expectedRevision` 校验；冲突时重新读取并确认后再继续。
- 历史每页 25 条，用 `nextBefore` 翻页；`null` 表示结束。恢复会替换当前全部文件并创建新 revision，保留当前仓库名与描述。只恢复用户指定的版本，已按容量策略清理的历史不可恢复。
- 单文件上限 5 MiB，MCP JSON 请求上限 8 MiB（包含 base64），超限返回 HTTP 413。只拆分 `upsert`/`delete` 增量批次，每批使用上次返回的新 revision。`files` 必须显式指定 `replaceAll: true` 并在一次请求中提交完整文件集，不能拆批。
- 当前和历史文件按字节分块读取，每块最多 8 KiB。若 `hasMore` 为 true，下一次传入 `nextOffset` 和首次返回的 `sha256`（作为 `expectedSHA256`）。逐块解码 base64、拼接字节后再解码文本，并校验完整文件哈希。
- 恢复历史也会检查敏感信息，Agent Token 不能绕过；审计保留仓库 ID、目标历史版本、预期和最终版本。
- 用量查询包括仓库文件及保留的历史，不返回个人文档用量，也不允许 Agent 调整个人存储分配。
- 所有请求重新校验会员、功能启用状态、Token 有效期和撤销状态；写入复用网页端的配额、版本冲突、敏感信息检查和审计。

## 文档一键整理

在文档侧栏选择「整理文档 → AI 整理」会打开底部 Koi 面板。先编辑预填的分类指令，再按 Enter 发送。默认方案按主题复用文件夹，保留文档标题和正文。在审批模式下，核对移动方案并批准后才会执行，已应用的移动可以撤销。

## Koi AI

在编辑器工具栏或桌面「工具」菜单打开 **Koi AI**，输入希望怎么改这篇文章，例如“保留数字和引用，把开头缩成两段”。助手可读取其他文档作参考，仅能为当前文章提出标题和正文修改。查看差异、批准或拒绝都在原来的侧边弹窗内；已应用的改动可以撤销。再次打开同一篇文章会恢复它的会话。

正式发布使用 GitHub Actions secrets `AGENT_GPT_API_KEY`、`AGENT_GPT_SIGNING_SECRET` 和变量 `AGENT_GPT_APP_ID`。部署任务写入后端环境并启用签名，回调地址为 `https://koinote.app`。正式用户标识使用独立前缀 `koinote-prod`。

## 快速开始

需要 Node 20.19+（或 22.12+）、Go 1.23+、Docker Compose。

```bash
git clone https://github.com/moutsea/koinote.git && cd koinote
cp .env.example .env
```

**编辑 `.env`，两项必填：**

```bash
# 1. 会话签名密钥（留空后端拒绝启动）
openssl rand -base64 48

# 2. Worker → 后端的内部令牌
openssl rand -base64 36 | tr '+/' '-_' | tr -d '='
```

把生成的值分别填进 `SESSION_SECRET` 和 `BACKEND_INTERNAL_TOKEN`，
并把 `NODE_ENV` 改成 `development`（本地开发用 http，`production` 会让 cookie
带上 `Secure` 而存不住）。本地测试邮箱注册时再设 `ENABLE_MOCK_EMAIL=true`，
注册页会自动填入测试验证码，不会发送真实邮件。

然后：

```bash
npm ci
npm run local:services                # 启动带 TLS 的 Go 后端、PostgreSQL 和本地图床
# 在另一个终端启动 Web 前端
npm run dev                           # http://localhost:5273
```

本地服务需要 Docker Compose、Python 3 和 OpenSSL。把与 .env 相同的 BACKEND_INTERNAL_TOKEN 写入不入库的 .dev.vars。启动脚本在当前用户的私有目录生成本机证书，Go 后端使用 HTTPS 18090，图床使用 HTTPS 8788。普通 Web 和桌面开发共用这两个认证端点，启动本地服务不需要 Cloudflare 账号或隧道令牌。

本地测试会员支付时，在 `.env` 填 Stripe test mode 的 `STRIPE_SECRET_KEY` 和
`STRIPE_LIFETIME_PRODUCT_ID`。测试 Credits 充值时再创建一个 Product，并把公开的 `prod_...`
填入 `STRIPE_CREDITS_PRODUCT_ID`；三档充值价格不需要在 Dashboard 另建 Price。后端会按白名单为 Credits Product 创建
USD、CNY、EUR、JPY 内联价格，并让 Stripe 按所选币种动态展示银行卡、支付宝、微信支付等可用方式。成功回跳会主动确认并发放 credits；要同时测试 webhook，
再安装 Stripe CLI 并运行：

```bash
stripe listen --forward-to localhost:8080/api/billing/webhook
```

把 CLI 输出的 `whsec_...` 填入 `STRIPE_WEBHOOK_SECRET` 后重启后端，支付可使用 Stripe
测试卡 `4242 4242 4242 4242`（任意未来日期与 CVC）。

本地测试 AI 优化时，先为 `LLM_CREDENTIAL_ENCRYPTION_KEY` 生成独立随机值。内置模型
需要同时填写 `AGENT_LLM_PROTOCOL`、`AGENT_LLM_BASE_URL`、`AGENT_LLM_API_KEY`、
`AGENT_LLM_MODEL`；也可以直接在管理后台保存文本渠道。环境变量四项全空且未启用后台渠道时，AI 优化不可用。
如需开启模型思考，再设置 `AGENT_LLM_THINKING=true`，OpenAI 兼容渠道会发送
`enable_thinking: true`。

本地测试微信公众号草稿箱前，也必须单独生成并长期保留
`WECHAT_CREDENTIAL_ENCRYPTION_KEY`；它不会回退复用 `SESSION_SECRET`。未配置时后端仍可启动，
但公众号绑定不可用。AI 封面生成为可选能力，需要同时配置
`WECHAT_COVER_IMAGE_BASE_URL`、`WECHAT_COVER_IMAGE_API_KEY`、`WECHAT_COVER_IMAGE_MODEL`，
API Key 只由后端读取。绑定前还要在微信公众平台把后端出口 IP 加入 IP 白名单。

本地测试知乎直接发布时，生产环境必须配置独立的
`ZHIHU_CREDENTIAL_ENCRYPTION_KEY`；开发环境留空时复用 `SESSION_SECRET`。在知乎开放平台
申请 OpenAPI 凭证后，进入设置中的“知乎”绑定 App Key 和 App Secret。发布前会弹出确认，
确认后直接调用知乎发布接口，不会写入知乎草稿箱。当前知乎发布暂不支持包含图片的文章，
含图片时会在发布前提示；需要图片的文章请先使用微信公众号或其他支持图片的导出方式。

如果微信 API 需要经专用中转机访问，本地 Docker 后端可把
`WECHAT_API_PROXY_URL` 设为 `http://host.docker.internal:18080`，并在宿主机建立
`ssh -N -L 18080:127.0.0.1:18080 root@<中转机>` 隧道；生产环境优先使用 WireGuard
私网地址 `http://10.77.0.1:18080`，若云厂商尚未放行 UDP，则使用同样的 SSH 隧道落到
Docker 网关地址。中转服务只接受发往 `api.weixin.qq.com:443` 的 CONNECT 请求，不是通用代理。

详细步骤、端口冲突、全容器启动见[设计文档](docs/DESIGN.zh.md#本地开发)。

### 桌面客户端开发

额外安装 Rust stable；macOS 需要 Xcode Command Line Tools，Windows 需要 Microsoft C++
Build Tools 与 WebView2。先按上文启动本地服务，再运行：

```bash
npm run desktop:dev             # Koinote Local 开发客户端，开发窗口使用固定端口 5275
npm run desktop:dev:local       # Koinote Local（同上）
npm run desktop:dev:production   # Koinote 正式配置，连接 https://koinote.app
npm run desktop:check           # Rust / Tauri 编译检查
npm run desktop:build           # 生成连接正式服务的安装包
npm run desktop:build:local     # 生成 Koinote Local 测试安装包
```

正式客户端固定同步 `https://koinote.app`；本地测试客户端使用独立的应用标识、系统钥匙串服务和
`koinote-local://` 深链，并固定同步 `http://localhost:5273`。两者不会共用登录会话、离线数据库或
OAuth 回调。桌面端 SQLite 保存离线文档与图片副本，但不保存令牌；断网粘贴的图片先使用本地占位地址，联网后
自动上传到 R2 并把正文替换成图床 URL。自动下载的远端图片缓存最多占用 512 MB；用户主动
粘贴但尚未上传的图片不会被缓存上限淘汰。退出账号会清除该账号的离线文档与图片缓存。
完全本地模式的数据使用独立 SQLite 命名空间并加密存储，密码和派生密钥不会上传，派生密钥
也不会写入磁盘；关闭客户端后必须重新输入密码。忘记密码无法恢复，因此应定期导出 ZIP 备份。

官方 Release 使用 `TAURI_SIGNING_PRIVATE_KEY` 与 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
生成更新签名，并把更新清单和安装包上传到 Cloudflare R2 的
`koinote-desktop-releases` 桶，再由 `https://downloads.koinote.app/desktop-updates/` 公开读取。
GitHub Release 仍会同步保留，供人工下载和故障回滚。Fork 仓库发布自己的客户端前，必须
生成新的 Tauri 签名密钥，把私钥写入同名 GitHub Secrets，并替换
`src-tauri/tauri.conf.json` 中的 `plugins.updater.pubkey`、更新地址和发布工作流里的
R2 桶；不要复用 Koinote 官方公钥和 Release 地址。

发布工作流还需要带有 Cloudflare `Workers R2 Storage Edit` 权限的
`CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID` 两个 GitHub Actions Secret。自建时先创建桶，
并将自定义域名 `downloads.koinote.app` 连接到该桶；发布工作流直接通过 Wrangler 上传，
不需要把发布桶绑定到应用 Worker。更新清单使用短缓存，带版本号的安装包使用长期不可变
缓存，并支持 HTTP Range 请求；当前客户端在下载中断后自动重试，后续可直接扩展断点续传。

### 微信导出检查与结构化排版

微信公众号导出弹窗会先给出本地发布检查：标题长度、正文标题重复、图片替代文字、图片转存路径和模块语法都会显示为可解释的提醒。检查不会阻止复制，也不会修改文档；草稿标题仍以编辑器标题为准。

文章可以在开头使用轻量的 YAML frontmatter 保存发布元信息。支持 `title`、`author`、`digest`、`summary` 和 `description`；导出时 frontmatter 会从可见正文移除，标题、摘要和作者会作为公众号草稿元信息传入。

导出阶段支持适合窄屏阅读的结构块，语法来自 Koinote 的独立数据模型：

```markdown
:::hero
eyebrow: 深度观察
title: 先把文章的主判断讲清楚
subtitle: 让读者在第一屏知道为什么值得继续读
:::

:::metrics[核心数据]
阅读量 | 42% | 来自最近一轮测试
效率 | 2x | 比原流程更快
:::

:::callout
type: warning
body: 发布前请检查图片和链接。
:::
```

目前可用模块包括 `hero`、`toc`、`callout`、`metrics`、`steps`、`quote`、`quote-card`、`faq` 和 `cta`。未知或格式错误的模块会保留为普通文本，并在发布前检查中提示，不会静默丢失内容。模块只在微信公众号富文本导出和草稿流程中渲染，编辑区仍保持原有 Markdown 交互。

## 自建须知

这几条会直接影响安全，部署前值得看一眼：

**`SESSION_SECRET` 必填，没有回退。** 留空后端拒绝启动 —— 这是故意的。
它曾经会回退到一个硬编码常量，而那在开源仓库里等于公开签名密钥。

**`BACKEND_INTERNAL_TOKEN` 自己生成，别用任何示例值。** 这个头能让持有者伪造成
任意用户（后端见到它就信 `X-Auth-User-Id`，不再校验会话），等同于全站管理员凭据。
`.env.example` 里刻意留空。

**生产环境的 `EMAIL_VERIFICATION_SECRET` 必须独立生成。** 后端会拒绝在生产环境
复用 `SESSION_SECRET`，这样轮换验证码密钥不会让所有会话失效，邮件链路泄露也不会
扩大成会话伪造。

**生产环境的 `LLM_CREDENTIAL_ENCRYPTION_KEY` 必须独立且持久。** 它用于后台文本、生图渠道及历史个人渠道
API Key 的 AES-GCM 加密，不能复用会话、MCP 或模型服务密钥。直接轮换会让既有渠道无法解密，
轮换前必须先做密文迁移。

**生产环境的 `CUSTOM_MEDIA_CREDENTIAL_ENCRYPTION_KEY` 必须独立且持久。** 它只用于自定义自媒体平台
Bearer 令牌的 AES-GCM 加密。直接轮换会让既有令牌无法解密，轮换前必须先迁移密文或让用户重新配置。

**生产环境的 `WECHAT_CREDENTIAL_ENCRYPTION_KEY` 同样必须独立且持久。** 它只用于
公众号 AppSecret 的 AES-GCM 加密，不能复用会话、BYOK 或封面模型 API Key；直接轮换会让
既有公众号绑定无法解密。公众号 token、封面生成和草稿创建都只在后端完成，客户端永远拿不到
AppSecret 或封面模型密钥。

**生产环境的 `ZHIHU_CREDENTIAL_ENCRYPTION_KEY` 必须独立且持久。** 它只用于知乎 OpenAPI
AppSecret 的 AES-GCM 加密，不能复用会话、MCP、BYOK 或微信凭据密钥；直接轮换会让既有知乎
绑定无法解密。AppSecret 只在后端使用，不会下发到 SPA、桌面客户端或知乎请求正文。

**微信公众号封面模型是可选的完整配置组。** `WECHAT_COVER_IMAGE_BASE_URL`、
`WECHAT_COVER_IMAGE_API_KEY`、`WECHAT_COVER_IMAGE_MODEL` 必须三项齐全或全部留空；生产只接受
HTTPS。启用后仅终生会员可调用，每生成一张封面固定消耗 20 credits，并按用户限流。模型服务商会收到用户输入的封面提示词及本次选择的参考图（如有），
不会收到公众号 AppSecret 或文章正文。

**AI 优化内置模型是可选的完整配置组。** `AGENT_LLM_PROTOCOL`、`AGENT_LLM_BASE_URL`、
`AGENT_LLM_API_KEY`、`AGENT_LLM_MODEL` 必须四项齐全或全部留空；生产只接受 HTTPS。
`AGENT_LLM_THINKING=true` 会开启 OpenAI 兼容渠道的思考模式，思考 token 计入模型用量，
因此会增加延迟和 credits 消耗。
后台配置的端点还会拒绝本机、私网、带用户信息的 URL 和重定向，但模型服务商仍会收到待审文章。

**手动提醒翻译是可选的后端能力。** `ANNOUNCEMENT_LLM_BASE_URL`、
`ANNOUNCEMENT_LLM_API_KEY`、`ANNOUNCEMENT_LLM_MODEL` 必须同时配置或同时留空；生产环境
只接受 HTTPS。这里连接的是兼容 Anthropic Messages 的中转服务，端点运营者会收到 API Key
和管理员正在发布的标题、摘要与要点，因此只能配置你信任的服务；请求不会包含用户账号、文档
或图片，密钥也不会下发到 SPA、Worker 或客户端。不配置时版本提醒仍会正常导入，只是后台不能
手动发布多语言提醒。

**Stripe 生产配置必须完整。** 启用任一商品时必须配置 `STRIPE_SECRET_KEY`，并至少配置
`STRIPE_LIFETIME_PRODUCT_ID` 或 `STRIPE_CREDITS_PRODUCT_ID`；生产还必须配置
`STRIPE_WEBHOOK_SECRET`。支付成功后本站数据库才是会员与 credits 的权益真值，前端返回值
不会直接授予配额或余额。

**`NODE_ENV` 决定 cookie 的 `Secure` 标志。** 生产必须是 `production`。

**图片是「知道 URL 即可读」的。** key 随机不可枚举，但没有鉴权 —— 私有文档里的
图片，链接泄漏后任何人都能看。这是图床的常规做法，但用户通常会假设「私有文档里的
图也是私有的」。你的场景不能接受的话，得改成签名 URL。

**限流是进程内的。** 多实例部署时各进程独立计数，实际阈值被放大 N 倍。
上多实例前要接入共享限流存储。

**改了后端代码要重新构建镜像。** `docker compose up -d` 不重新构建，
要用 `docker compose up -d --build backend` —— 否则代码改了行为没变，且没有任何报错。

## 部署

系统收录的 Skills/Agent 仓库提供每日 GitHub 更新任务（北京时间 04:17），支持预览、单仓库重试和失败保留旧快照；检查 GitHub 数字身份及嵌套许可证，限流后的全量重跑从保存的位置继续。 每天 05:37 另行发现并收录最多 20 个未收录的热门 Skills 仓库，通过许可证和敏感信息筛选后存入 R2；同日重跑只补足剩余名额。部署新后端及工作流后生效，配置及操作见[系统仓库每日更新](data/agent-repositories/README.md#每日更新系统收录)。

**官方生产后端（2026-10-10 已通过 Cloudflare DNS 和 SSH 核验）**

| 项目 | 当前值 |
| --- | --- |
| 源站 IP | `172.245.27.245` |
| SSH | `ssh -p 22 root@172.245.27.245`（使用已授权的 SSH 密钥） |
| 主机名 | `racknerd-b143cc6` |
| 项目目录 | `/opt/koinote` |
| 后端域名 | `api.koinote.app`（已开启 Cloudflare 代理） |

查找源站时，在 Cloudflare 的 `koinote.app` → DNS → Records 中查看 `api` 的 A 记录；
代理域名的公网 DNS 查询不能直接确认源站 IP。迁移服务器时，同步更新该记录、GitHub Actions
的 `VPS_HOST` / `VPS_HOST_KEY` 和本节信息。

```bash
npm run build     # → spa/dist
npm run deploy    # 构建并部署 production Worker + SPA，不部署后端
```

后端首次部署需要先在 VPS 配好 `.env` 与 `deploy/Caddyfile`，再从仓库根目录运行：

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

生产 `.env` 应设置 `POSTGRES_PORT=127.0.0.1:5432`、
`BACKEND_PORT=127.0.0.1:8080`，并正确设置 `NODE_ENV=production`、`APP_URL`、
`WORKER_URL` 以及会话/OAuth 凭据；如需后台手动发布提醒，还要设置三项
`ANNOUNCEMENT_LLM_*` 后端变量。官方部署 workflow 把 API Key 放在 Actions Secret，
把中转地址放在 Actions Secret `ANNOUNCEMENT_LLM_BASE_URL`，模型名放在 Actions Variable
`ANNOUNCEMENT_LLM_MODEL`；三项全空时普通部署不会因此失败。后台模型渠道需要独立的必填 Secret
`LLM_CREDENTIAL_ENCRYPTION_KEY`；可选的 AI 优化内置模型同样把 API Key 和 `AGENT_LLM_BASE_URL` 放 Secret，把
`AGENT_LLM_PROTOCOL`、`AGENT_LLM_MODEL` 和可选的
`AGENT_LLM_THINKING` 放 Actions Variables。
四项全空时部署保留 VPS 已有值。仓库里的
`koinote.app`、`api.koinote.app`、`img.koinote.app` 和 `verify@koinote.app` 是当前官方
部署值，自建时要同步替换 `wrangler.jsonc`、`deploy/Caddyfile` 与 OAuth 回调配置。

Admin 的“服务监控”读取整台 Linux 服务器的 CPU、Load Average、内存、Swap、磁盘、
主网卡流量和开机时长。production compose 只读挂载所需的五个 `/proc` 指标文件，
并用 `deploy/host-metrics/filesystem-probe` 单文件只读挂载探测其所在文件系统容量；
不会挂载 Docker socket、完整 `/proc` 或宿主机根目录，也不依赖宿主机目录 UID
与容器进程一致。使用自定义容器编排时，需要为
`HOST_METRICS_PROC_PATH` 和 `HOST_METRICS_FILESYSTEM_PATH` 提供等价的只读挂载。

production Worker 要设的 secret：

```bash
npx wrangler secret put BACKEND_URL --env production
npx wrangler secret put BACKEND_INTERNAL_TOKEN --env production   # 与后端同值
npx wrangler secret put CLOUDFLARE_ZONE_ID --env production
npx wrangler secret put CLOUDFLARE_CACHE_PURGE_TOKEN --env production
```

`BACKEND_URL` 要指向后端的 HTTPS 源站，例如 `https://api.koinote.app`；
`BACKEND_INTERNAL_TOKEN` 必须与 VPS `.env` 完全一致。

后两项用于 CDN 图片删除后的全局缓存清理；如果改成 Worker 代理图片，需要同时调整
`IMAGE_PUBLIC_BASE` 和部署 workflow。邮箱注册使用 Cloudflare Email Sending，首次部署先执行：

```bash
KOINOTE_DOMAIN=koinote.app
npx wrangler email sending enable "$KOINOTE_DOMAIN"
```

Worker 通过 `EMAIL` binding 从 `verify@koinote.app` 发信，不需要邮件 API token；
VPS 的 `.env` 需要把 `WORKER_URL` 设为 `https://koinote.app`，并与 Worker 配置相同的
`BACKEND_INTERNAL_TOKEN`。生产还必须设置独立的 `EMAIL_VERIFICATION_SECRET`；验证码
仅以 HMAC 形式保存在 Postgres，10 分钟失效。

注册、历史账号补验和找回密码的发码入口使用 Cloudflare Turnstile。后端需要
`TURNSTILE_SITE_KEY` 和 `TURNSTILE_SECRET_KEY`；前者通过公开配置接口提供给页面，
后者只留在后端。Turnstile 组件允许的域名必须包含 `APP_URL` 的 hostname。
后端直接调用官方 Siteverify，校验成功、域名及用途后才进入原有发码和限流逻辑；
注册与补验使用 `email_verification`，找回密码使用 `password_reset`。
每次请求结束后页面都会重置验证，重发需获取新 token。

生产环境缺少配置或校验服务不可用时不会发送验证码；旧标签页需刷新后验证。
本地开发两项均不配置时保留原有开发发码流程；配置任一项后则必须配齐并通过验证。
生产发布应先配置两项 Key，再部署后端，最后部署 SPA 与 Worker 的 CSP。

### PostgreSQL 异地备份与恢复

`database-backup` 是显式启用的 compose profile。它每 6 小时执行一次 PostgreSQL 16
custom-format `pg_dump`，压缩后以 CMS AES-256-GCM 公钥加密，再通过内部鉴权上传到独立的
私有 R2 bucket。失败会在 15 分钟后重试；配置了飞书机器人时，同一故障最多每 6 小时告警一次。
保留策略是最近 28 份全部保留，此后保留到第 35 天的每日版本、到第 180 天的每周版本，以及
到第 400 天的每月版本，因此成功运行时 RPO 最多约 6 小时。

这份备份只包含 PostgreSQL（账号、文档、支付与图片账本），**不复制 `koinote-images` 中的图片对象**。
备份 bucket 不要配置公共访问或自定义域名。单份备份限制为 95 MiB，以保持在 Cloudflare 常规
请求体上限内；接近该大小时应在告警发生前改为分片或 R2 S3 直传。

首次启用需要创建私有 bucket，并生成仅由运维人员保存的恢复私钥。仓库里的证书属于官方部署；
自建实例必须替换成自己的公钥证书，私钥应至少另存一份离线副本，不能放在 VPS、容器镜像或 Git：

```bash
mkdir -p ~/.koinote-backup
chmod 700 ~/.koinote-backup
openssl req -x509 -newkey rsa:4096 -nodes -sha256 -days 3650 \
  -subj '/CN=Koinote Database Backup' \
  -keyout ~/.koinote-backup/database-backup-private-key.pem \
  -out deploy/database-backup/database-backup-certificate.pem
chmod 600 ~/.koinote-backup/database-backup-private-key.pem
npx wrangler r2 bucket create koinote-backups
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build database-backup
```

恢复时先下载、核对响应中的 `X-Koinote-Backup-Sha256`，再解密并让 `pg_restore` 检查目录；
应恢复到新建的空数据库，验证用户数、文档数和迁移版本后再做受控切换，不要直接覆盖正在运行的主库：

```bash
read -rsp 'Internal token: ' KOINOTE_INTERNAL_TOKEN; echo
BACKUP_NAME=koinote-2026-08-16T1200Z.dump.cms
curl -fsS -D backup.headers \
  -H "X-Koinote-Internal-Token: $KOINOTE_INTERNAL_TOKEN" \
  "https://koinote.app/api/internal/backups/database/$BACKUP_NAME" \
  -o "$BACKUP_NAME"
unset KOINOTE_INTERNAL_TOKEN
grep -i '^x-koinote-backup-sha256:' backup.headers
sha256sum "$BACKUP_NAME"
openssl cms -decrypt -binary -inform DER \
  -in "$BACKUP_NAME" \
  -recip deploy/database-backup/database-backup-certificate.pem \
  -inkey ~/.koinote-backup/database-backup-private-key.pem \
  -out koinote.dump
pg_restore --list koinote.dump >/dev/null
createdb koinote_restore
pg_restore --exit-on-error --no-owner --no-privileges \
  --dbname koinote_restore koinote.dump
```

`GET /api/internal/backups` 使用同一个内部令牌，可查看备份总数、最近一次上传时间、大小和校验和。

管理员入口只对数据库中 `is_admin=true` 的用户显示。首次部署可按邮箱授予管理员：

```bash
docker compose exec postgres psql -U koinote -d koinote \
  -c "UPDATE users SET is_admin = true WHERE lower(email) = lower('you@example.com');"
```

`/admin` 的用户、会员、收入、订单与存储来自 PostgreSQL。今日 UV / PV 是可选的
Cloudflare 边缘 HTTP Analytics：创建一个独立 Token，权限设为
`Zone / Analytics / Read`，Zone Resources 只包含 Koinote 的 Zone，然后将
它保存为 `CLOUDFLARE_ANALYTICS_TOKEN`。不要复用只有 Cache Purge 权限的
`CLOUDFLARE_CACHE_PURGE_TOKEN`。未配置或 Cloudflare 暂时失败时，只有流量卡片显示不可用，
其余管理数据仍正常展示。此统计没有可靠的机器人过滤，可能包含爬虫和自动化请求，
不能作为真人 UV / PV 使用。

Stripe Dashboard 还需创建 webhook endpoint：

```text
https://koinote.app/api/billing/webhook
event: checkout.session.completed
event: checkout.session.async_payment_succeeded
```

将 endpoint 的 signing secret 配为 `STRIPE_WEBHOOK_SECRET`。要显示支付宝和微信支付，
需在 Dashboard 里启用 Alipay 与 WeChat Pay —— 代码不固定支付方式，由 Stripe 按账号地区、
用户位置和币种动态决定，条件不满足时只显示银行卡。金额校验、幂等与多服务共用同一 Stripe
账号的处理见[设计文档](docs/DESIGN.zh.md#会员与支付)。

想在收款时收到飞书通知，配上成对的 `BOT_WEBHOOK` 与 `BOT_WEBHOOK_SECRET`（只配一项
生产环境会拒绝启动）。通知只含站内用户 ID、金额、币种和订单号，失败按退避重试，
不影响已发放的权益。

飞书文档同步使用独立的开放平台应用：同时配置 `FEISHU_CLIENT_ID`、
`FEISHU_CLIENT_SECRET`、`FEISHU_CREDENTIAL_ENCRYPTION_KEY`，并将
`{APP_URL}/api/feishu/oauth/callback` 登记为应用回调地址。应用需要开通
`docx:document`、`docx:document.block:convert`、`docs:document.media:upload` 权限，
并允许申请 `offline_access`，以便用户授权后自动刷新 token。加密密钥应独立生成并长期保留。
飞书账号绑定和文档同步仅向终生会员开放，前后端均校验会员身份。会员在「设置 → 飞书」绑定账号后，可从编辑器导出菜单「同步到飞书」发起同步。
首次创建文档，后续更新同一篇文档；每次以 Koinote 的标题和正文为准，会覆盖飞书侧的修改。
如果飞书明确返回原文档已删除或不存在，下次同步会自动创建新文档并更新关联；权限不足或临时网络错误会保留原关联。
第一阶段只提供主动单向同步，不处理双向同步、冲突合并、知识库映射或飞书目录选择。
请发布应用并将试用用户加入应用可用范围；企业自建应用适合本企业内试点，跨企业客户需要商店应用及相应安装授权。
同步支持最多 5,000 个内容块、20 张图片（单张 10 MB、累计 50 MB），单个嵌套结构最多 1,000 块。
每个后端实例的飞书同步、授权回调和解绑共用 3 个并发名额，繁忙时请稍后重试，以免占满业务数据库连接。
同步超时为 110 秒，以确保经 Cloudflare 代理时先由后端返回结构化错误；如果更换 `FEISHU_CLIENT_ID`，已有绑定和文档关联不会自动迁移，需按需清理旧数据并重新绑定。
飞书写入分多次请求完成；失败时会尽力清理本次新增内容，网络中断时可能留下部分内容，再次同步会覆盖同一文档。
GitHub Actions 中将 `FEISHU_CLIENT_ID` 配为 Variable，其余两项配为 Secret；三项留空时部署保留 VPS 上已有配置。

检查是否开通请用 `npx wrangler email sending list` 和
`npx wrangler email sending dns get "$KOINOTE_DOMAIN"`。Email Sending 会把退信 MX 与
SPF 放在 `cf-bounce.<域名>`，DKIM 放在 `cf-bounce._domainkey.<域名>`；根域没有 MX
只表示不在根域收信，不能据此判断发信未开通。

图片走 CDN（可选，省 Worker 请求数）见[设计文档](docs/DESIGN.zh.md#图片走-cdn)。

### 自动部署

`.github/workflows/deploy.yml`：push 到 `main` 且 CI 全绿后先部署并验活后端，再部署
Worker 与 SPA、确认首份数据库异地备份成功，最后验活站点 `/api/images/config`。

需要这几个仓库 secret：

| secret                         | 用途                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`         | 部署需 Workers Scripts / R2 / Routes 编辑权限；若也用它 onboard 发信域，再加 Email Sending 编辑权限 |
| `CLOUDFLARE_ACCOUNT_ID`        | `wrangler whoami` 能看到                                                                            |
| `CLOUDFLARE_ZONE_ID`           | 图片 CDN 所在 Zone，用于删除后的缓存清理                                                            |
| `CLOUDFLARE_CACHE_PURGE_TOKEN` | 仅授予 Zone / Cache Purge 权限                                                                      |
| `CLOUDFLARE_ANALYTICS_TOKEN`   | 可选；仅授予目标 Zone 的 Analytics Read，供 Admin 今日 UV / PV 使用                                 |
| `EMAIL_VERIFICATION_SECRET`    | 验证码 HMAC 独立密钥，部署时安全写入 VPS `.env`                                                     |
| `TURNSTILE_SECRET_KEY`         | Turnstile 组件的 Secret key，仅后端用于校验发码请求                                                 |
| `MCP_TOKEN_ENCRYPTION_KEY`     | MCP 令牌及 GitHub 导入凭据的加密根密钥；轮换需迁移密文，否则旧 MCP 令牌无法查看、GitHub Token 需重新保存                                        |
| `LLM_CREDENTIAL_ENCRYPTION_KEY` | 后台模型渠道 API Key 独立加密密钥；生产必填，轮换前必须迁移既有密文                                       |
| `CUSTOM_MEDIA_CREDENTIAL_ENCRYPTION_KEY` | 自定义自媒体平台令牌独立加密密钥；生产必填，轮换前必须迁移既有密文                    |
| `WECHAT_CREDENTIAL_ENCRYPTION_KEY` | 微信公众号 AppSecret 独立加密密钥；生产必填，轮换前必须迁移既有密文                              |
| `ZHIHU_CREDENTIAL_ENCRYPTION_KEY` | 知乎 OpenAPI AppSecret 独立加密密钥；生产必填，轮换前必须迁移既有密文                         |
| `X_CREDENTIAL_ENCRYPTION_KEY`     | X API 凭证独立加密密钥；生产必填，轮换前必须迁移既有密文                                      |
| `FEISHU_CLIENT_ID`                | 飞书开放平台应用 ID；与下面两项同时配置即可启用一键创建/更新飞书文档                       |
| `FEISHU_CLIENT_SECRET`            | 飞书开放平台应用 Secret；只在后端用于 OAuth 授权码交换                                     |
| `FEISHU_CREDENTIAL_ENCRYPTION_KEY` | 飞书 OAuth token 的独立 AES-GCM 加密密钥；生产启用飞书文档时必填                          |
| `X_OAUTH2_CLIENT_ID`              | X Developer Portal OAuth 2.0 Client ID；与 Secret 同时配置                                     |
| `X_OAUTH2_CLIENT_SECRET`          | X Developer Portal OAuth 2.0 Client Secret；回调地址为 `{APP_URL}/api/x/oauth2/callback`       |
| `STRIPE_SECRET_KEY`            | Stripe 服务端密钥；先用 `sk_test_...`，正式收款前换 live mode                                       |
| `STRIPE_WEBHOOK_SECRET`        | `/api/billing/webhook` endpoint 的签名密钥（`whsec_...`）                                           |
| `STRIPE_LIFETIME_PRODUCT_ID`   | 终生会员 Product ID（`prod_...`），价格由后端白名单生成                                             |
| `STRIPE_CREDITS_PRODUCT_ID`    | Credits 充值 Product ID（`prod_...`），三档 USD 价格由后端白名单生成                              |
| `AGENT_LLM_API_KEY`            | 可选；平台 AI 优化内置模型密钥，须与三个 `AGENT_LLM_*` Actions Variables 同时配置                    |
| `AGENT_LLM_THINKING`           | 可选 Actions Variable；设为 `true` 时通过 `enable_thinking` 开启内置模型思考                        |
| `WECHAT_COVER_IMAGE_API_KEY`   | 可选；公众号 AI 封面模型密钥，须与 Base URL、模型两个 Actions Variables 同时配置                     |
| `WECHAT_API_PROXY_URL`         | 可选 Actions Secret；生产微信 API 中转地址，配置后部署会写入 VPS `.env`，未配置时保留服务器已有值 |
| `BOT_WEBHOOK`                  | 可选；飞书群机器人 webhook，与 Kimiseek 复用同名配置                                                |
| `BOT_WEBHOOK_SECRET`           | 可选；飞书群机器人签名密钥，必须与 `BOT_WEBHOOK` 成对配置                                           |
| `VPS_HOST`                     | 后端服务器地址                                                                                      |
| `VPS_SSH_KEY`                  | 部署专用私钥（建议单独生成一把，不要复用个人密钥）                                                  |
| `VPS_HOST_KEY`                 | 服务器的 known_hosts 条目，用于固定 host key                                                        |

部署 SSH 密钥轮换后，可手动执行 `Verify VPS SSH` 工作流，填写预期服务器地址和新公钥的
SHA256 指纹，验证 GitHub 中实际保存的钥匙可以登录并访问健康接口；工作流不发布或重启服务。
本次操作与验证边界见[部署 SSH 密钥轮换记录](docs/DEPLOY_SSH_KEY_ROTATION.zh.md)。

首次配置或轮换验证码密钥时，在仓库目录执行：

```bash
openssl rand -base64 48 | tr -d '\n' | gh secret set EMAIL_VERIFICATION_SECRET
gh secret list --app actions | grep '^EMAIL_VERIFICATION_SECRET'
openssl rand -base64 48 | tr -d '\n' | gh secret set MCP_TOKEN_ENCRYPTION_KEY
openssl rand -base64 48 | tr -d '\n' | gh secret set LLM_CREDENTIAL_ENCRYPTION_KEY
openssl rand -base64 48 | tr -d '\n' | gh secret set WECHAT_CREDENTIAL_ENCRYPTION_KEY
openssl rand -base64 48 | tr -d '\n' | gh secret set ZHIHU_CREDENTIAL_ENCRYPTION_KEY
```

Turnstile 的公开 Sitekey 放在 Actions Variable `TURNSTILE_SITE_KEY`，配对的 Secret key
放在同名仓库 Secret `TURNSTILE_SECRET_KEY`。这两项均为部署必填项，部署会安全写入 VPS `.env`。

Stripe 密钥可用 `gh secret set STRIPE_SECRET_KEY`、`gh secret set STRIPE_WEBHOOK_SECRET`
和 `gh secret set STRIPE_LIFETIME_PRODUCT_ID` 交互式写入，避免密钥进入 shell 历史；Credits 的
公开 Product ID 放在 Actions Variable `STRIPE_CREDITS_PRODUCT_ID`。AI 优化内置模型的 API Key
和 Base URL 放 Secret，其余协议、模型放同名 Actions Variables；整组未设置时部署保留 VPS 已有值。
公众号封面模型同理：API Key 放 `WECHAT_COVER_IMAGE_API_KEY` Secret，Base URL 放在 `WECHAT_COVER_IMAGE_BASE_URL` Secret，模型放在
`WECHAT_COVER_IMAGE_MODEL` Actions Variable；整组未设置时
部署保留 VPS 已有配置。生产微信中转地址放 `WECHAT_API_PROXY_URL` Actions Secret；未设置时同样
保留 VPS `.env` 里的既有值。
飞书通知同理使用 `gh secret set BOT_WEBHOOK` 和 `gh secret set BOT_WEBHOOK_SECRET`；两项
都未设置时，部署会保留 VPS `.env` 里已有的飞书配置。

第二条命令只显示 secret 名称和更新时间，不会读取密钥值。部署 workflow 会在开始部署前
检查所有必填 secrets；检查通过后，它会在重启后端之前通过 stdin 和临时文件原子更新
VPS 的 `/opt/koinote/.env`。可选的 Analytics Token 配置后也会以同样方式写入；因此不需要手动把验证码、MCP 令牌加密或 Stripe 密钥写进生产 `.env`，
但首次部署必须先在 GitHub 配好这些 repository secrets。

## 测试

```bash
npm test          # 两端 typecheck + 全部前端/Worker 断言套件
npm run go:test   # go vet + go test；未设 TEST_DATABASE_URL 时数据库集成测试会跳过
npm run test:turnstile-ui # 先 npm run build；需独立 Chromium，检查真实页面与模拟验证/发码服务
```

GitHub Actions 在每次 push 与 PR 上额外构建前后端，并用真实 PostgreSQL 执行
`go test -race` 与 SQL PREPARE 校验；另有一个 job 检查密钥卫生。

前端导出与分享另有 Playwright 端到端脚本，见[设计文档](docs/DESIGN.zh.md#验证)。

## 文档

- [更新日志](CHANGELOG.zh.md) —— 每个版本新增、变更、修复与安全更新
- [产品路线图](docs/ROADMAP.zh.md) —— 近期优先级、后续方向与产品原则
- [设计文档](docs/DESIGN.zh.md) —— 为什么这么实现、踩过哪些坑、哪些是有意的降级
- [Product Roadmap (English)](docs/ROADMAP.en.md)
- [Design Notes (English)](docs/DESIGN.en.md)

## 许可证

[MIT](LICENSE)

### 跨项目公众号同步的免积分授权

普通网页和 MCP 发布继续按原规则收取 20 积分。运维可以通过 `mcp_wechat_sync_grants` 给专用 publish token 授予免积分草稿同步权限，严格绑定到同一用户的公众号及文档文件夹。公开 API 不允许创建授权；令牌撤销、过期立即失效，令牌、公众号或文件夹删除时授权级联删除。轮换令牌后需重新授权。

集成端先读取 `list_wechat_accounts` 中的 `creditFreeFolderIds` 确认服务端能力，再向 `push_wechat_draft` 传 `requireNoCredits: true`。该参数只负责阻止意外扣费，不能授予权限；授权缺失或使用 AI 封面时会在上传、预扣积分之前拒绝。免积分路径不读写积分余额和预留记录。本站 AI 新闻同步使用此通道。

数据库迁移 `0095_wechat_sync_grants.sql` 只创建空表，不预授权任何用户。运维授权时必须核对 token 的 `scope='publish'`、`revoked_at IS NULL`、有效期，以及 token、公众号、文件夹的 `user_id` 一致。撤销授权可删除对应行；已有草稿不受影响。
