# Koinote changelog 补 12 月条目（R8）

## 交付与责任

2026-12-12 需求评估。卡 `6c8c0dfa-232a-4121-8ce8-61b2f0d0b772`（外部编号 R8）交付一个 PR：在四语 CHANGELOG 的 `[Unreleased]` 下补写 2026-11-23 之后已合并到 `main` 的用户可见变化，并在仓库根 `AGENTS.md` 加一条“发版即更新 changelog”的规则。只改 changelog 文案和一条协作规则，可以一次评审、整体回退，判定为原子任务，不拆卡。

- **需求来源**：`/var/lib/kandev/workspace/koinote/docs/dev-requirements/seo-geo-requirements-2026-12-10.md` 的 R8。原文：补 2026-11-23 之后发版记录（桌面 1.0.0、PR #25 等），并立一条发版即更新 changelog 的规则。验收：最新条目在 12 月内，规则写进卡面。
- **规模与风险**：小规模、低风险。主要风险依次是：
  1. 条目写了未上线或不存在的能力，或写错收费、会员门槛（对外事实风险）。
  2. 把内部统计、管理端、埋点类改动写成用户可见变化。
  3. 四语版本条目数或版本集合不一致，导致 `test:changelog` 失败或某语言缺译。
  4. 误改版本号或 `backend/release-announcement.json`，合并后触发全员版本提醒（本卡明确禁止）。
- **PR 负责人**：本卡「开发中」阶段的开发 agent。负责四语文案、事实核对、测试、验证记录和一个面向 `main` 的 PR。授权上限是开 PR 并保持 OPEN，不合并、不部署、不打 tag、不做生产变更，这一限制须传递到后续阶段。
- **分支策略**：沿用当前分支 `feature/koinote-changelog-12-r9s`，目标 `main`。评估时本地 HEAD、`main` 与 `origin/main` 都是 `cc9471a`（已含 R1–R5、R2、R3）。无迁移、无配置变更，回滚即回退本 PR。
- **依赖**：无前驱卡，`blocked_by` 为空。

## 与需求原文不符的事实（2026-12-12 核对）

- **“桌面 1.0.0”已经记录过**：四语 CHANGELOG 已有 `[1.0.0] - 2026-10-12`。不重复补写。
- **2026-11-23 之后没有发过新版本**：最新版本是 `1.1.29`（`package.json`、`src-tauri/tauri.conf.json`、`Cargo.toml` 一致），GitHub Release `desktop-v1.1.29` 为 Latest，发布于 2026-11-23。原文说的“发版记录”实际是“已合并但未发版的改动”。
- **PR #25**（`1623cad`，2026-12-09）是部署脚本里兼容性回填的等待与进度修复，对最终用户不可见；与 #24（`abae5d4`，2026-12-08，部署被回填超时中断）合并为一条“部署期间服务更稳定”类条目，或在核对后判定不写，PR 里说明取舍。

## 方案决定（用户 2026-12-12 确认）

- 选 **A：写入 `[Unreleased]`**。不升版本号，不改 `package.json`、`tauri.conf.json`、`Cargo.toml/lock`、`backend/release-announcement.json`，不改 `changelogCore.ts` 解析器。切 `1.1.30` 等于发版并推全员提醒，超出本卡授权。
- 由于 `[Unreleased]` 标题没有日期，**验收口径调整为**：`[Unreleased]` 内的条目按实际合并日期在条目文字里写明日期（如 “（2026-12-11）”），最新一条的日期在 2026-12 内，可在 `/changelog` 页面和源文件上直接核对。
- 规则写进本文档和仓库 `AGENTS.md`，不新增 CI 校验，靠现有 `test:changelog` 兜底（四语版本集合一致、每版 ≤30 条、最新版本等于 `package.json`）。

## 现状与可复用实现

- 四份 `CHANGELOG*.md` 在仓库根，Keep a Changelog 格式，`[Unreleased]` 当前为空。
- `spa/src/changelogCore.ts` 解析版本、`### Added/Changed/Fixed/Security` 段和 `- ` 条目；空版本会被过滤。
- Worker `worker/seo.ts` 的 `case "changelog"` 首屏渲染最多 8 个版本；`[Unreleased]` 有条目时显示“即将发布 / Unreleased”块（`scripts/_check_seo.mjs` 约 999–1000 行已断言“有条目时渲染，为空时隐藏”）。SPA `ChangelogPage.tsx` 对 Unreleased 有单独样式。
- `scripts/build_release_announcement.mjs` 只读取 `package.json` 当前版本的 `Added/Changed`，不读 `[Unreleased]`，所以本卡不会触发版本提醒。

## 范围

1. **四语 `[Unreleased]` 条目**（`CHANGELOG.md`、`CHANGELOG.zh.md`、`CHANGELOG.fr.md`、`CHANGELOG.ja.md`）。只收 `7b5c59d`（1.1.29）之后、`origin/main` 上已合并、对用户可见的变化，按 `Added` / `Changed` / `Fixed` 归类，每条写明合并日期。开发时逐条对照合并提交和线上页面核对，候选清单（需核实措辞与是否已上线）：
   - Added：MCP 知识中心与分客户端指南、`/llms.txt`（#14，2026-11-29）；桌面下载页与作者可控的分享副本（`12b1f20`，2026-12-10，经 #30）；`/questions` 问答页（#32，2026-12-11）；免费模板详情页（#33，2026-12-11）；`/agents.md` 与 `/SKILL.md`（#34，2026-12-12）；`/llms-full.txt`（#36，2026-12-12）；`/compare` 对比页（#35，2026-12-12）。
   - Changed：首页改为个人 AI 知识文档库定位（#17，2026-11-30）；定价页首屏直出价格与权益（`863c86c`，2026-11-29）；站内 AI 助手公开命名与指南路径统一（#20，2026-12-04）；Hub 目录四语说明、详情页收录规则（#8 2026-11-29、#22 2026-12-05）；首页、MCP、定价页补问答结构化内容（#23、#28）。
   - Fixed：定价页慢速网络下布局跳动（#31，2026-12-10）；部署期间兼容性回填的超时与等待（#24、#25，2026-12-08/09，核对后决定是否写）；`/?lang=en` canonical 指向错误（#19，2026-12-01）。
   - 条目措辞面向用户，不写 PR 号、卡号、内部路径；每个版本总条目 ≤30。
2. **`AGENTS.md` 规则**：追加一节，内容为：
   - 每次合并用户可见改动的 PR，同一 PR 内在四语 CHANGELOG 的 `[Unreleased]` 补条目；纯内部改动（埋点、管理端统计、测试、内部文档）不写。
   - 发版时把 `[Unreleased]` 条目移到新版本标题 `## [x.y.z] - YYYY-MM-DD` 下，四语日期一致，并同步版本号与 `backend/release-announcement.json`；`npm run test:changelog` 与 `npm run test:announcements` 必须通过。
   - 措辞面向用户，四语条目数一致，不承诺未上线能力。

## 不做范围

- 不切版本、不升版本号、不打 `desktop-v*` tag、不改 `release-announcement.json`、不推版本提醒。
- 不改 `changelogCore.ts`、`ChangelogPage.tsx`、`worker/seo.ts` 渲染逻辑，不新增 CI 校验或脚本。
- 不补写 1.1.29 及更早版本，不重写已有条目。
- 不写内部统计与管理端改动：#9、#10、#11、#12、#13、#15、#16、#18、#29、`63e9ebd` 注册归因、#21 Web Analytics、#26 GitHub 仓库定位文案等。开发时如判定其中某项对用户可见，需在 PR 说明理由。
- 不改 README、docs/DESIGN、页脚或导航。

## 验收标准

1. 四语 `[Unreleased]` 均有条目，条目数与分类一致，每条带合并日期，最新一条日期在 2026-12 内。
2. 每条都能对应到 `origin/main` 上的具体合并提交（PR 描述附“条目 → 提交”对照表），无未上线能力、无内部改动。
3. `package.json`、`tauri.conf.json`、`Cargo.toml/lock`、`backend/release-announcement.json` 未改动（`git diff --stat main` 核对）。
4. `AGENTS.md` 含上述规则；本文档记录规则与事实差异（即“规则写进卡面”）。
5. 测试：`npm run test:changelog`、`npm run test:announcements`、`npm run test:seo`（含 Unreleased 渲染断言与最新版本断言）、`npm run test:i18n` 通过；本地起 Worker 或用 `test:seo` 确认 `/changelog?lang=zh|en|fr|ja` 显示“即将发布”块。重活串行执行，开工前看 load 与 MemAvailable。
6. 产物隔离：本文档不被 SPA/Worker 引入；构建产物中搜索本文件名为 0 命中。
7. PR 面向 `main`，保持 OPEN，不合并、不部署。

## 文件冲突面

- 四份 `CHANGELOG*.md` 与 `AGENTS.md`。评估时 `origin` 上 14 个未合并分支均未改这些文件。若其他卡先合并并改了 `[Unreleased]`，以合并后的 `main` 为基线 rebase，保留对方条目。

## 协作规则（写入仓库根 `AGENTS.md`）

- 合并任何用户可见改动的 PR 时，在同一 PR 内为四份 `CHANGELOG*.md` 的 `## [Unreleased]` 补条目，按 Added / Changed / Fixed 归类并面向用户；四语条目数与分类一致。纯内部改动（埋点、管理端统计、测试、内部文档、构建与部署脚本）不写。
- 发版时把 `[Unreleased]` 条目移到 `## [x.y.z] - YYYY-MM-DD` 下，四语版本号与日期一致，并同步版本号与 `backend/release-announcement.json`；`npm run test:changelog` 与 `npm run test:announcements` 必须通过。
- 条目不写 PR 号、卡号或内部路径，不承诺未上线能力；单个版本条目不超过 30 条。

## 剩余限制

- `[Unreleased]` 标题本身无日期，12 月归属靠条目内日期体现；正式发版时需把条目移入带日期的版本并可去掉条目内日期。
- 规则无 CI 强制，依赖 PR 作者和评审遵守。
