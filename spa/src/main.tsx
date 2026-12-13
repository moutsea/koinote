import React from "react";
import { recordBrowserPageview, startBrowserAnalytics } from "./browserAnalytics";
import { captureRegistrationFirstTouch } from "./registrationAttribution";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  RouterProvider,
} from "@tanstack/react-router";

import "./globals.css";
import { I18nProvider, useI18n, type Locale } from "./i18n";
import { detectLocale, loadLocaleMessages } from "./i18n/localeMessages";
import { AppShell } from "./components/AppShell";
import { HomePage } from "./pages/HomePage";
import { EditorEntryPage } from "./pages/EditorEntryPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { isDesktopRuntime } from "./desktop/runtime";
import { installDesktopSyncQueryRefresh } from "./desktop/syncQueries";
import { installDropNavigationGuard } from "./dropNavigation";
import { parseRepositorySearch } from "./agentRepositoryMarkdown";
import { parseRepositoryDirectorySearch } from "./agentRepositoryDirectory";
import { parseSpaceSearch } from "./spaceSearch";
import { parseMCPGuideOrigin, type MCPGuideOrigin } from "./publicWorkflows";
import { isPublicTemplateId, type PublicTemplateId } from "./publicTemplates";
import { billingPricingQuery, seedBillingPricing } from "./billingPricingQuery";

const initialLanguage = detectLocale();
const startupLanguage = loadLocaleMessages(initialLanguage)
  .then(() => initialLanguage)
  .catch(async () => {
    if (initialLanguage === "en") throw new Error("Could not load the site language");
    await loadLocaleMessages("en");
    return "en" as const;
  });

const queryClient = new QueryClient();
const desktopRuntime = isDesktopRuntime();
if (!desktopRuntime) seedBillingPricing(queryClient);
if (!desktopRuntime) void captureRegistrationFirstTouch();
startBrowserAnalytics();

installDropNavigationGuard();

if (desktopRuntime) {
  installDesktopSyncQueryRefresh(queryClient);
  void import("./desktop/auth").then(
    ({ DESKTOP_BILLING_EVENT, initializeDesktopAuth }) => {
      window.addEventListener(DESKTOP_BILLING_EVENT, (event) => {
        const detail = (event as CustomEvent<{ user?: unknown; kind?: "membership" | "credits" }>).detail;
        if (detail?.user) queryClient.setQueryData(["session"], { user: detail.user });
        void queryClient.invalidateQueries({ queryKey: ["session"] });
        void queryClient.invalidateQueries({ queryKey: ["membership-status"] });
        void queryClient.invalidateQueries({ queryKey: ["storage-usage"] });
        if (detail?.kind === "credits") {
          void queryClient.invalidateQueries({ queryKey: ["agent-credits"] });
        }
      });
      void initializeDesktopAuth();
    },
  );
}

const IndexPage = desktopRuntime
  ? lazyRouteComponent(
      () => import("./pages/DesktopHomePage"),
      "DesktopHomePage",
    )
  : HomePage;

// 主页与 AppShell 静态导入，保证首屏最快。
// 编辑器（TipTap 最胖）、Dashboard、登录页按路由懒加载，用到才下载对应 chunk。
const rootRoute = createRootRoute({
  component: AppShell,
  pendingComponent: RoutePending,
  // 路由表之外的地址。HTTP 404 状态码由 Worker 给（worker/seo.ts）
  notFoundComponent: NotFoundPage,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: IndexPage,
});
const pricingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/pricing",
  loader: () => {
    if (!desktopRuntime && !queryClient.getQueryData(billingPricingQuery.queryKey)) {
      return queryClient.prefetchQuery(billingPricingQuery);
    }
  },
  pendingComponent: PricingPending,
  component: lazyRouteComponent(
    () => import("./pages/PricingPage"),
    "PricingPage",
  ),
});
const publicTemplatesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "PublicTemplatesPage"),
});
const meetingTemplateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates/meeting-notes",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "MeetingTemplatePage"),
});
const dailyNoteTemplateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates/daily-note",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "DailyNoteTemplatePage"),
});
const weeklyTemplateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates/weekly-review",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "WeeklyTemplatePage"),
});
const todoTemplateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates/todo-list",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "TodoTemplatePage"),
});
const tableTemplateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/templates/table",
  component: lazyRouteComponent(() => import("./pages/PublicTemplatesPage"), "TableTemplatePage"),
});
const publicQuestionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "PublicQuestionsPage"),
});
const publicFaqRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/faq",
  component: lazyRouteComponent(() => import("./pages/PublicFaqPage"), "PublicFaqPage"),
});
const questionConnectMcpAgentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/connect-mcp-agent",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "ConnectMcpAgentQuestionPage"),
});
const questionMcpSupportedClientsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/mcp-supported-clients",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "McpSupportedClientsQuestionPage"),
});
const questionMcpTokenPermissionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/mcp-token-permissions",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "McpTokenPermissionsQuestionPage"),
});
const questionFreeVsLifetimeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/free-vs-lifetime",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "FreeVsLifetimeQuestionPage"),
});
const questionAiAssistantCreditsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/ai-assistant-credits",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "AiAssistantCreditsQuestionPage"),
});
const questionMarkdownTemplatesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/markdown-templates",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "MarkdownTemplatesQuestionPage"),
});
const questionExportFormatsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/export-formats",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "ExportFormatsQuestionPage"),
});
const questionVersionHistoryRestoreRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/version-history-restore",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "VersionHistoryRestoreQuestionPage"),
});
const questionDesktopLocalModeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/desktop-local-mode",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "DesktopLocalModeQuestionPage"),
});
const questionWechatDraftPushRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/wechat-draft-push",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "WechatDraftPushQuestionPage"),
});
const questionMcpAiNotesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/questions/mcp-ai-notes",
  component: lazyRouteComponent(() => import("./pages/PublicQuestionsPage"), "McpAiNotesQuestionPage"),
});
const publicCompareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compare",
  component: lazyRouteComponent(() => import("./pages/PublicComparePage"), "PublicComparePage"),
});
const compareNotionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compare/notion",
  component: lazyRouteComponent(() => import("./pages/PublicComparePage"), "NotionComparePage"),
});
const compareObsidianRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compare/obsidian",
  component: lazyRouteComponent(() => import("./pages/PublicComparePage"), "ObsidianComparePage"),
});
const compareLogseqRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compare/logseq",
  component: lazyRouteComponent(() => import("./pages/PublicComparePage"), "LogseqComparePage"),
});
const hubCollectionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/repositories/collections",
  component: lazyRouteComponent(() => import("./pages/HubCollectionsPage"), "HubCollectionsPage"),
});
const downloadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/download",
  component: lazyRouteComponent(() => import("./pages/DownloadPage"), "DownloadPage"),
});
const docsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs",
  component: lazyRouteComponent(
    () => import("./pages/DocsPage"),
    "DocsPage",
  ),
});
const mcpGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/mcp",
  component: lazyRouteComponent(
    () => import("./pages/MCPGuidePage"),
    "MCPGuidePage",
  ),
});
const mcpCodexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/mcp/codex",
  component: lazyRouteComponent(() => import("./pages/MCPClientGuidePage"), "CodexMCPGuidePage"),
});
const mcpClaudeCodeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/mcp/claude-code",
  component: lazyRouteComponent(() => import("./pages/MCPClientGuidePage"), "ClaudeCodeMCPGuidePage"),
});
const mcpOpenCodeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/mcp/opencode",
  component: lazyRouteComponent(() => import("./pages/MCPClientGuidePage"), "OpenCodeMCPGuidePage"),
});
const mcpOpenClawRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/mcp/openclaw",
  component: lazyRouteComponent(() => import("./pages/MCPClientGuidePage"), "OpenClawMCPGuidePage"),
});
const versionHistoryGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/version-history",
  component: lazyRouteComponent(
    () => import("./pages/VersionHistoryGuidePage"),
    "VersionHistoryGuidePage",
  ),
});
const aiOptimizationGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/ai-assistant",
  component: lazyRouteComponent(
    () => import("./pages/AIOptimizationGuidePage"),
    "AIOptimizationGuidePage",
  ),
});
const aiOptimizationCaseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/ai-assistant/case",
  component: lazyRouteComponent(
    () => import("./pages/AIOptimizationCasePage"),
    "AIOptimizationCasePage",
  ),
});
// Keep saved links working during client-side navigation as well as Worker requests.
const legacyAIOptimizationGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/ai-optimization",
  beforeLoad: () => {
    throw redirect({ to: "/docs/ai-assistant", search: true, hash: true, replace: true });
  },
});
const legacyAIOptimizationCaseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/ai-optimization/case",
  beforeLoad: () => {
    throw redirect({ to: "/docs/ai-assistant/case", search: true, hash: true, replace: true });
  },
});
const wechatOfficialAccountGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/wechat-official-account",
  component: lazyRouteComponent(
    () => import("./pages/WechatOfficialAccountGuidePage"),
    "WechatOfficialAccountGuidePage",
  ),
});
const wechatMarkdownGuideRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/docs/wechat-markdown-formatting",
  component: lazyRouteComponent(() => import("./pages/WechatMarkdownGuidePage"), "WechatMarkdownGuidePage"),
});
const changelogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/changelog",
  component: lazyRouteComponent(
    () => import("./pages/ChangelogPage"),
    "ChangelogPage",
  ),
});
// /editor 不带 id：跳最近编辑的一篇，没有则新建
// /editor/$docId：打开指定文档
function parseEditorSearch(
  search: Record<string, unknown>,
): { create?: true; template?: PublicTemplateId } {
  return {
    create:
      search.create === true || search.create === 1 || search.create === "1" ? true : undefined,
    template: isPublicTemplateId(search.template) ? search.template : undefined,
  };
}

function parseSettingsSearch(search: Record<string, unknown>): {
  section?:
    | "general"
    | "membership"
    | "agent"
    | "configs"
    | "ai"
    | "invitations"
    | "media"
    | "wechat"
    | "zhihu"
    | "x"
    | "custom"
    | "feishu";
  platform?: "wechat" | "zhihu" | "x" | "custom";
  mcpGuide?: MCPGuideOrigin;
  checkout?: string;
  credit_checkout?: string;
  session_id?: string;
} {
  const section = search.section;
  return {
    section:
      section === "general" ||
      section === "membership" ||
      section === "agent" ||
      section === "configs" ||
      section === "ai" ||
      section === "invitations" ||
      section === "media" ||
      section === "wechat" ||
      section === "zhihu" ||
      section === "x" ||
      section === "custom" ||
      section === "feishu"
        ? section
        : undefined,
    platform:
      search.platform === "wechat" ||
      search.platform === "zhihu" ||
      search.platform === "x" ||
      search.platform === "custom"
        ? search.platform
        : undefined,
    mcpGuide: section === "ai" ? parseMCPGuideOrigin(search.mcpGuide) : undefined,
    checkout: typeof search.checkout === "string" ? search.checkout : undefined,
    credit_checkout:
      typeof search.credit_checkout === "string"
        ? search.credit_checkout
        : undefined,
    session_id:
      typeof search.session_id === "string" ? search.session_id : undefined,
  };
}

function parseAgentWorkspaceSearch(search: Record<string, unknown>): { from?: "hub" | "space" | "settings" } {
  return {
    from: search.from === "hub" || search.from === "space" || search.from === "settings" ? search.from : undefined,
  };
}

function parseAgentWorkspaceSettingsSearch(search: Record<string, unknown>): { workspaceId?: number } {
  const workspaceId = Number(search.workspaceId);
  return { workspaceId: Number.isSafeInteger(workspaceId) && workspaceId > 0 ? workspaceId : undefined };
}

const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/editor",
  validateSearch: parseEditorSearch,
  component: EditorEntryPage,
});
const editorDocRoute = createRoute({
  // 文档与空白工作区共享 EditorPage，关闭最后一个标签时保存层和撤销状态仍存活。
  getParentRoute: () => editorRoute,
  path: "$docId",
  validateSearch: parseEditorSearch,
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: lazyRouteComponent(
    () => import("./pages/LoginPage"),
    "LoginRoute",
  ),
});
const desktopAuthorizeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/desktop/authorize",
  component: lazyRouteComponent(
    () => import("./pages/DesktopAuthorizePage"),
    "DesktopAuthorizePage",
  ),
});
const desktopBillingReturnRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/billing/desktop-return",
  component: lazyRouteComponent(
    () => import("./pages/DesktopBillingReturnPage"),
    "DesktopBillingReturnPage",
  ),
});
const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/register",
  component: lazyRouteComponent(
    () => import("./pages/LoginPage"),
    "RegisterRoute",
  ),
});
// 公开分享页：无需登录即可预览，全文仍由后端校验会话
const shareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/share/$token",
  component: lazyRouteComponent(() => import("./pages/SharePage"), "SharePage"),
});
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: lazyRouteComponent(
    () => import("./pages/DashboardPage"),
    "DashboardPage",
  ),
});
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  validateSearch: parseSettingsSearch,
  component: lazyRouteComponent(
    () => import("./pages/SettingsPage"),
    "SettingsPage",
  ),
});
const agentPublicRepositoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/repositories",
  validateSearch: parseRepositoryDirectorySearch,
  component: lazyRouteComponent(() => import("./pages/AgentPublicRepositoriesPage"), "AgentPublicRepositoriesPage"),
});
const agentPublicRepositoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/repositories/$repositoryId",
  validateSearch: parseRepositorySearch,
  component: lazyRouteComponent(() => import("./pages/AgentPublicRepositoryPage"), "AgentPublicRepositoryPage"),
});
const agentWorkspaceRepositoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/agent/workspaces/$workspaceId",
  validateSearch: parseAgentWorkspaceSearch,
  component: lazyRouteComponent(
    () => import("./pages/AgentWorkspaceRepositoryPage"),
    "AgentWorkspaceRepositoryPage",
  ),
});
const agentWorkspaceSettingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/space/settings",
  validateSearch: parseAgentWorkspaceSettingsSearch,
  component: lazyRouteComponent(
    () => import("./pages/AgentWorkspaceSettingsPage"),
    "AgentWorkspaceSettingsPage",
  ),
});
const legacyAgentWorkspaceSettingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/agent/settings",
  validateSearch: parseAgentWorkspaceSettingsSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/space/settings", search, replace: true });
  },
});
const agentWorkspaceRepositoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/agent/workspaces",
  beforeLoad: () => {
    throw redirect({ to: "/space", search: { tab: "agent" } });
  },
  component: lazyRouteComponent(
    () => import("./pages/AgentWorkspaceRepositoriesPage"),
    "AgentWorkspaceRepositoriesPage",
  ),
});
const spaceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/space",
  validateSearch: parseSpaceSearch,
  component: lazyRouteComponent(
    () => import("./pages/SpacePage"),
    "SpacePage",
  ),
});
const aiSettingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ai-settings",
  component: lazyRouteComponent(
    () => import("./pages/AISettingsPage"),
    "AISettingsPage",
  ),
});
const mcpActivityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/mcp/activity",
  component: lazyRouteComponent(
    () => import("./pages/MCPActivityPage"),
    "MCPActivityPage",
  ),
});
const documentsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/documents",
  component: lazyRouteComponent(
    () => import("./pages/DocumentsPage"),
    "DocumentsPage",
  ),
});
const trashRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/trash",
  component: lazyRouteComponent(() => import("./pages/TrashPage"), "TrashPage"),
});
const invitationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/invitations",
  component: lazyRouteComponent(
    () => import("./pages/InvitationsPage"),
    "InvitationsPage",
  ),
});
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: lazyRouteComponent(() => import("./pages/AdminPage"), "AdminPage"),
});

// 条款页：三条路由共用一个 LegalPage，内容按 kind 从 i18n 取。
// 懒加载同一个 chunk —— 三页的代码完全相同，读者也常常连着看两页
const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/privacy",
  component: lazyRouteComponent(
    () => import("./pages/LegalPage"),
    "PrivacyPage",
  ),
});
const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/terms",
  component: lazyRouteComponent(() => import("./pages/LegalPage"), "TermsPage"),
});
const cookiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/cookies",
  component: lazyRouteComponent(
    () => import("./pages/LegalPage"),
    "CookiesPage",
  ),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  pricingRoute,
  publicTemplatesRoute,
  meetingTemplateRoute,
  dailyNoteTemplateRoute,
  weeklyTemplateRoute,
  todoTemplateRoute,
  tableTemplateRoute,
  publicQuestionsRoute,
  publicFaqRoute,
  questionConnectMcpAgentRoute,
  questionMcpSupportedClientsRoute,
  questionMcpTokenPermissionsRoute,
  questionFreeVsLifetimeRoute,
  questionAiAssistantCreditsRoute,
  questionMarkdownTemplatesRoute,
  questionExportFormatsRoute,
  questionVersionHistoryRestoreRoute,
  questionDesktopLocalModeRoute,
  questionWechatDraftPushRoute,
  questionMcpAiNotesRoute,
  publicCompareRoute,
  compareNotionRoute,
  compareObsidianRoute,
  compareLogseqRoute,
  docsRoute,
  downloadRoute,
  hubCollectionsRoute,
  mcpGuideRoute,
  mcpCodexRoute,
  mcpClaudeCodeRoute,
  mcpOpenCodeRoute,
  mcpOpenClawRoute,
  versionHistoryGuideRoute,
  aiOptimizationGuideRoute,
  aiOptimizationCaseRoute,
  legacyAIOptimizationGuideRoute,
  legacyAIOptimizationCaseRoute,
  wechatOfficialAccountGuideRoute,
  wechatMarkdownGuideRoute,
  changelogRoute,
  editorRoute.addChildren([editorDocRoute]),
  loginRoute,
  desktopAuthorizeRoute,
  desktopBillingReturnRoute,
  registerRoute,
  dashboardRoute,
  settingsRoute,
  agentWorkspaceRepositoriesRoute,
  agentWorkspaceSettingsRoute,
  legacyAgentWorkspaceSettingsRoute,
  agentWorkspaceRepositoryRoute,
  agentPublicRepositoriesRoute,
  agentPublicRepositoryRoute,
  spaceRoute,
  aiSettingsRoute,
  mcpActivityRoute,
  documentsRoute,
  trashRoute,
  invitationsRoute,
  adminRoute,
  shareRoute,
  privacyRoute,
  termsRoute,
  cookiesRoute,
]);

const router = createRouter({
  routeTree,
  defaultPendingComponent: RoutePending,
  // 匹配不上的地址一律由根路由显示 NotFoundPage，与 Worker 的 404 一致。
  // 默认的 fuzzy 会把 /editor/a/b 这种地址挂到 /editor 上，而编辑器页没有
  // <Outlet>，结果是服务端回 404、页面却照常打开编辑器
  notFoundMode: "root",
  // 跨页导航统一由路由回到顶部，并把浏览器原生滚动恢复切到 manual：原生
  // scrollRestoration=auto 会按 URL 记住旧位置，和 SPA 路由的滚动逻辑竞争。
  // 带 #hash 的导航仍滚到锚点，resetScroll: false 的同页导航仍保持原位。
  scrollRestoration: true,
});

router.subscribe("onResolved", ({ toLocation }) => {
  recordBrowserPageview(toLocation.pathname);
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

function RoutePending() {
  return (
    <div className="flex flex-1 items-center justify-center py-24 text-sm text-neutral-400">
      加载中…
    </div>
  );
}

function PricingPending() {
  const { t } = useI18n();
  return (
    <div role="status" className="grid min-h-dvh place-items-center text-sm text-neutral-500">
      {t.pricing.loading}
    </div>
  );
}

function renderApp(locale: Locale) {
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <I18nProvider initialLocale={locale}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </I18nProvider>
    </React.StrictMode>,
  );
}

// 公开页的 #root 里有 Worker 渲染的静态正文（worker/seo.ts）。React 首次提交会
// 清空它；若此时懒加载的页面 chunk 还没到，用户会看到正文 → 「加载中…」→ 正文
// 的闪烁。先把当前路由的 chunk 拉下来再挂载，静态正文一直留到真页面能直接接上。
// 预加载失败也照常挂载，交给路由自己的错误处理。
async function preloadPublicPage() {
  if (!document.querySelector("#root > .seo-static")) return;
  // Keep the static page visible until its route and selected language are ready.
  const components = router
    .matchRoutes(router.latestLocation.pathname, router.latestLocation.search)
    .map(
      (match) => router.looseRoutesById[match.routeId]?.options.component as
        | { preload?: () => Promise<unknown> }
        | undefined,
    );

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.all(components.map((component) => component?.preload?.())),
      new Promise((resolve) => { timeout = setTimeout(resolve, 3000); }),
    ]);
  } catch {
    // RouterProvider handles route failures after mounting.
  } finally {
    clearTimeout(timeout);
  }
}

void Promise.all([startupLanguage, preloadPublicPage()])
  .then(([locale]) => renderApp(locale))
  .catch((error) => {
    console.error("Could not start Koinote", error);
    const root = document.getElementById("root");
    if (!root) return;
    const link = document.createElement("a");
    link.href = window.location.href;
    link.textContent = { zh: "重新加载", en: "Reload", fr: "Recharger", ja: "再読み込み" }[initialLanguage];
    root.append(link);
  });
