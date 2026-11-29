import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRootRoute, createRoute, createRouter, RouterProvider, Outlet } from "@tanstack/react-router";
import { I18nProvider } from "../../spa/src/i18n";
import type { User } from "../../spa/src/api";
import { MCPAccessCard } from "../../spa/src/components/MCPAccessCard";
import { KoiPage } from "../../spa/src/components/KoiPage";
import { AgentWorkspaceCard } from "../../spa/src/components/AgentWorkspaceCard";
import { WechatOfficialAccountPanel } from "../../spa/src/components/editor/WechatOfficialAccountPanel";
import { FeishuAccountPanel } from "../../spa/src/components/editor/FeishuAccountPanel";
import { AgentPublicRepositoryPage } from "../../spa/src/pages/AgentPublicRepositoryPage";
import { ConfigSnapshotsCard } from "../../spa/src/components/ConfigSnapshotsCard";
import { recordFeatureGateHit } from "../../spa/src/activationGateAnalytics";

const params = new URLSearchParams(location.search);
const mode = params.get("mode") ?? "free";
const user: User = { id: 1, authUserId: "browser-gate-user", email: "gate@example.test", isVerified: true, isAdmin: false, hasPassword: true, membershipTier: mode === "member" ? "lifetime" : "free", bonusStorageBytes: 0, isLocalMode: mode === "local" };
const state = { calls: [] as { path: string; body: unknown }[], fail: params.has("fail"), helper: recordFeatureGateHit };
declare global { interface Window { gateTest: typeof state } }
window.gateTest = state;
const fetchNetwork = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
  if (url.pathname === "/api/analytics/feature-gates") {
    state.calls.push({ path: url.pathname, body: JSON.parse(String(init?.body)) });
    if (state.fail) throw new TypeError("simulated network failure");
    return fetchNetwork(input, init);
  }
  if (url.pathname === "/api/auth/session") return Response.json({ user: mode === "anonymous" ? null : user });
  if (url.pathname === "/api/mcp/tokens") return Response.json({ tokens: [] });
  if (url.pathname === "/api/agent/workspace/settings") return Response.json({ enabled: true });
  if (url.pathname === "/api/agent/workspaces") return Response.json({ workspaces: [] });
  if (url.pathname === "/api/agent/workspace/storage") return Response.json({ usedBytes: 0, limitBytes: 10000000 });
  if (url.pathname === "/api/agent/github-credential") return Response.json({ credential: { configured: false } });
  if (url.pathname === "/api/agent/session-settings") return Response.json({ permission: "review" });
  if (url.pathname === "/api/writing-agent/config") return Response.json({ enabled: true });
  if (url.pathname === "/api/koi/settings") return Response.json({ managementAvailable: false });
  if (url.pathname === "/api/wechat/accounts") return Response.json({ accounts: [] });
  if (url.pathname === "/api/feishu/account") return Response.json({ configured: true, account: null });
  if (url.pathname === "/api/config-snapshots") return Response.json({ snapshots: [] });
  if (url.pathname === "/api/agent/repositories/1") return Response.json({ repository: { workspaceId: 1, name: "Public repository", description: "Clone is free", revision: 1, license: "MIT", files: [{ fileId: "1", path: "README.md", sizeBytes: 4, sha256: "hash" }], systemManaged: false, cloneCount: 0, starCount: 0 } });
  if (url.pathname === "/api/agent/repositories/1/files/1") return Response.json({ file: { fileId: 1, path: "README.md", sha256: "hash", contentBase64: "dGVzdA==", sizeBytes: 4 } });
  if (url.pathname.endsWith("/clone")) return Response.json({ repository: { workspaceId: 1, name: "Public repository", revision: 1, license: "MIT", files: [{ fileId: "1", path: "README.md", sizeBytes: 4, contentBase64: "dGVzdA==" }] } });
  return Response.json({});
};
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
client.setQueryData(["session"], { user: mode === "anonymous" ? null : user });
function Demo() {
  const member = user.membershipTier === "lifetime";
  const localMode = Boolean(user.isLocalMode);
  switch (params.get("feature")) {
    case "assistant": return <KoiPage user={user} />;
    case "repo": return <AgentWorkspaceCard user={user} />;
    case "wechat": return <WechatOfficialAccountPanel member={member} localMode={localMode} />;
    case "feishu": return <FeishuAccountPanel member={member} localMode={localMode} />;
    case "config": return <ConfigSnapshotsCard member={member} localMode={localMode} />;
    default: return <MCPAccessCard user={user} agentOnly={params.has("agent")} workspaceEnabled={!params.has("disabled")} />;
  }
}
const root = createRootRoute({ component: () => <Outlet /> });
const home = createRoute({ getParentRoute: () => root, path: "/", component: Demo });
const pricing = createRoute({ getParentRoute: () => root, path: "/pricing", component: () => <h1>Pricing destination</h1> });
const repository = createRoute({ getParentRoute: () => root, path: "/repositories/$repositoryId", component: AgentPublicRepositoryPage });
const router = createRouter({ routeTree: root.addChildren([home, pricing, repository]) });
createRoot(document.getElementById("root")!).render(<React.StrictMode><QueryClientProvider client={client}><I18nProvider><RouterProvider router={router} /></I18nProvider></QueryClientProvider></React.StrictMode>);
