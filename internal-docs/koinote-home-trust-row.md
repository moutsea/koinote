# Koinote 首页信任行需求评估

评估日期 2026-12-13（Asia/Singapore）。任务 `7bc65e0c-7410-46c2-9c72-eb0ed5b6b86a`「首页信任区」，来源为 2026-12-12 三站审查第 6 项。卡面引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在仓库中不存在，需求以卡面原文为准。

## 结论

本卡是原子任务：一个 PR、可独立验收与回滚、只解决「首页首屏信任行」一件事，不拆卡、不建子任务。后端统计接口、Worker 静态正文与 React 首页是同一信任行的三个必要环节，拆开后任何一张都无法单独验收。

- 风险级别：中低。新增一个匿名只读接口，只返回两个聚合计数，不涉及计费、鉴权或写操作。
- 依赖：无前驱卡。
- 分支策略：`feature/koinote-0c3`，base `main`，一个 commit 带任务编号。
- PR 负责人：本卡开发会话。交付止于 OPEN PR（#40），不合并、不部署。

## 范围

- 后端 `GET /api/public/home-stats` 返回 `verifiedUsers`（`users.is_verified`）与 `documents`（`trashed_at IS NULL`），口径与管理端概览 `admin.go` 一致。进程内缓存 60 秒，查询失败缓存 5 秒并返回 503 + `no-store`。
- Worker 首页静态正文在首屏操作区下方输出计数与 MCP 客户端名单，并把计数快照注入 `koinote-home-stats` 供 React 首次渲染复用。
- React 首页在首屏下方展示同一信任行；无快照时请求接口，3 秒超时。
- MCP 客户端名单（Codex、Claude Code、OpenCode、OpenClaw、WorkBuddy）上移到信任行，原 MCP 区右侧名单卡移除。
- 四语 i18n 计数标签与四份 CHANGELOG `[Unreleased] / Added` 各一条。

## 不做

- 不写死或估算任何数字，不加用户评价、Logo 墙或增长率。
- 不新增数据库表、迁移、配置项或队列。
- 不改 MCP 区其余内容、CTA 层级（另卡 PR #45 负责）。

## 验收标准

1. 计数来自后端实时聚合，口径可追溯到管理端概览。
2. 单个字段缺失、非整数、负数时只隐藏该项；接口异常或超时时两个数字都不显示，兼容名单照常显示。
3. 真实零值按 0 显示，不当作缺失。
4. Worker 静态 HTML 与 React 挂载后的信任行内容一致，四语均通过。
5. 接口匿名可访问，响应只含两个整数。

## 文件冲突面

- PR #45（`feature/koinote-cta-1ie`）同样修改 `HomePage.tsx`、`worker/seo.ts`、`_check_home_page.mjs` 与四份 CHANGELOG。2026-12-13 用 `git merge-tree` 实测本 PR 与 #45 互合无冲突，与最新 `origin/main` 也无冲突。哪张先合并都可以，后合并的一方需在合并前重跑首页与 SEO 检查。
- PR #42 只改后端 metrics 文件，与本卡无文件重叠。

## 当前状态与验证记录

实现已在 commit `d34538d` 完成，PR #40 OPEN，CI 的 web、backend、desktop（macOS/Windows）、secrets 全部通过。

- 实际数据库验证：本地 PostgreSQL 16 完整迁移，验证匿名访问、聚合口径、零值、缓存与查询异常（`home_stats_test.go`）。
- 模拟回源验证：`_check_home_page.mjs`、`_check_seo.mjs` 覆盖 Worker 与 React 四语渲染、数字缺失、接口故障。
- 生产验收：未执行。

## 剩余限制

- 计数最多滞后约 60 秒（后端缓存）加 60 秒（`Cache-Control`）。
- 匿名接口依赖现有全局限流；单次查询为两个 `COUNT(*)`，有缓存保护，当前数据量下不另加索引。

## 看板流转

2026-12-13 调用 move_task_kandev 把本卡移入开发中 `ce7108c3-7888-4c98-9347-512e71ef0989`（workflow `1a609d7f-8fc7-4fea-a5d9-3c5cf9c0ceef`），服务返回 CONFLICT，原因是本卡存在 active session（当前评估会话）。卡片未移动，需在本会话结束后由用户或工作流重新移动。
