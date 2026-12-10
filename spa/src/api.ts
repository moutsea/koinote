import type { RegistrationFirstTouch } from "./registrationAttribution";
// Koinote 前端 API 封装
// 所有请求走同源 /api/*，dev 由 Vite 代理转发到 Go 后端，prod 由 Worker 代理。
// credentials:"include" 让浏览器带上 koinote_session cookie，实现基于 cookie 的会话。

import { isDesktopRuntime } from "./desktop/runtime";
import { DesktopAccountMismatchError, DesktopCredentialStoreError } from "./desktop/sessionErrors";
import { isDesktopAuthenticationRejection } from "./desktop/networkPolicy";
import { isDesktopLocalImageURL } from "./desktop/offlineImagesCore";
import { IMPORT_OWNER_HEADER, IMPORT_ACCOUNT_CHANGED_CODE } from "./documentImportCore";
import { sessionIdentityEpoch } from "./sessionCache";

function importOwnerHeaders(owner?: string): Record<string, string> {
  return owner ? { [IMPORT_OWNER_HEADER]: owner } : {};
}

function rethrowImportOwnerError(error: unknown): never {
  if (error instanceof Error && error.message === IMPORT_ACCOUNT_CHANGED_CODE) {
    throw new ApiError(409, "The signed-in account changed; import stopped", IMPORT_ACCOUNT_CHANGED_CODE);
  }
  throw error;
}

export type User = {
  id: number;
  authUserId: string;
  email: string;
  username?: string | null;
  nickname?: string | null;
  avatarUrl?: string | null;
  isVerified: boolean;
  isAdmin: boolean;
  hasPassword: boolean;
  membershipTier: "free" | "lifetime";
  membershipGrantedAt?: string | null;
  bonusStorageBytes: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  isLocalMode?: boolean;
};

// 带后端错误码的错误对象：code 供前端 i18n 翻译，message 为英文兜底。
export class ApiError extends Error {
  retryAfterMs?: number;
  code?: string;
  email?: string;
  status: number;
  constructor(status: number, message: string, code?: string, email?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.email = email;
  }
}

/**
 * 图床超额事件。超额时全局弹一次窗，而不是只在编辑器角落显示一行错误。
 *
 * 用事件而不是把回调层层传下去：上传会在三个地方失败（拖放上传、粘贴 base64、
 * 转存外链），加上 rehost 那条路，四处都要接同一个弹窗。事件让 api.ts 里
 * 构造错误的那一处广播，AppShell 里监听一次就够。
 *
 * 这是全局的，所以只用于"必须打断用户"的情况。普通上传失败仍走编辑器内的行内提示。
 */
export const IMAGE_QUOTA_EVENT = "koinote:image-quota-exceeded";

/**
 * 超额错误码。
 *
 * 两个而不是一个：图片上传超额由 Worker 回 image_quota_exceeded，
 * 文档保存超额由后端回 storage_quota_exceeded。两条路径的用户动作不同
 * （贴图 vs 打字），但要弹同一个窗 —— 都是"云端空间满了"。
 */
export const IMAGE_QUOTA_CODE = "image_quota_exceeded";
export const STORAGE_QUOTA_CODE = "storage_quota_exceeded";
export const CONFIG_SNAPSHOT_QUOTA_CODE = "config_snapshot_quota_exceeded";
export const TEMPORARY_IMAGE_QUOTA_CODE = "temporary_image_quota_exceeded";

const QUOTA_CODES = new Set<string>([
  IMAGE_QUOTA_CODE,
  STORAGE_QUOTA_CODE,
  CONFIG_SNAPSHOT_QUOTA_CODE,
]);

export type ImageQuotaDetail = {
  usedBytes: number;
  quotaBytes: number;
  /** 分项。旧版后端可能不返回，所以是可选的 */
  documentBytes?: number;
  imageBytes?: number;
  configBytes?: number;
};

async function toApiError(response: Response): Promise<ApiError> {
  let message = `Request failed (${response.status})`;
  let code: string | undefined;
  let email: string | undefined;
  let quota: ImageQuotaDetail | null = null;
  try {
    const data = await response.json();
    if (data && typeof data.error === "string") message = data.error;
    if (data && typeof data.code === "string") code = data.code;
    if (data && typeof data.email === "string") email = data.email;
    // 后端在 409 里回了当前用量，弹窗要用它显示"已用多少 / 共多少"
    if (
      data &&
      typeof data.usedBytes === "number" &&
      typeof data.quotaBytes === "number"
    ) {
      quota = {
        usedBytes: data.usedBytes,
        quotaBytes: data.quotaBytes,
        ...(typeof data.documentBytes === "number"
          ? { documentBytes: data.documentBytes }
          : {}),
        ...(typeof data.imageBytes === "number"
          ? { imageBytes: data.imageBytes }
          : {}),
        ...(typeof data.configBytes === "number"
          ? { configBytes: data.configBytes }
          : {}),
      };
    }
  } catch {
    // 忽略解析失败，落到状态码兜底
  }

  if (
    code !== undefined &&
    QUOTA_CODES.has(code) &&
    typeof window !== "undefined"
  ) {
    // 用量缺失时给 0/0：storage.ts 的 usageRatio 把 quota<=0 当作"满"，
    // 弹窗仍然能正确表达"没空间了"，只是数字显示为 0
    window.dispatchEvent(
      new CustomEvent<ImageQuotaDetail>(IMAGE_QUOTA_EVENT, {
        detail: quota ?? { usedBytes: 0, quotaBytes: 0 },
      }),
    );
  }

  const error = new ApiError(response.status, message, code, email);
  const retryAfter = response.headers.get("Retry-After")?.trim();
  if (response.status === 429 && retryAfter) {
    const delay = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : /[a-z]/i.test(retryAfter) ? Date.parse(retryAfter) - Date.now() : NaN;
    if (Number.isFinite(delay)) error.retryAfterMs = Math.max(0, delay);
  }
  return error;
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const epoch = sessionIdentityEpoch();
  const assertCurrentSession = () => {
    if (path !== "/api/auth/session" && epoch !== sessionIdentityEpoch()) {
      throw new ApiError(409, "The signed-in account changed; retry this operation", "session_changed");
    }
  };
  const response = await fetchAppResource(path, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  assertCurrentSession();
  if (!response.ok) {
    throw await toApiError(response);
  }
  const data = await response.json() as T;
  assertCurrentSession();
  return data;
}

export async function fetchAppResource(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  if (isDesktopRuntime()) {
    if (isDesktopLocalImageURL(path)) {
      const { desktopResolveImageSource } =
        await import("./desktop/offlineStore");
      const source = await desktopResolveImageSource(path);
      if (!source) return new Response(null, { status: 404 });
      return fetch(source, { signal: init?.signal });
    }
    const { desktopFetch } = await import("./desktop/network");
    return desktopFetch(path, init);
  }
  return fetch(path, init);
}

export function register(params: {
  firstTouch?: RegistrationFirstTouch;
  shareSignupToken?: string;
  username: string;
  email: string;
  password: string;
  verificationCode: string;
  invitationCode?: string;
}) {
  return apiJson<{ user: User }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function fetchTurnstileConfig() {
  return apiJson<{ required: boolean; siteKey: string }>("/api/auth/turnstile");
}

export function sendVerificationCode(email: string, locale: string, turnstileToken = "") {
  return apiJson<{
    ok: boolean;
    expiresInSeconds: number;
    retryAfterSeconds: number;
    devCode?: string;
  }>("/api/auth/verification-code", {
    method: "POST",
    body: JSON.stringify({ email, locale, turnstileToken }),
  });
}

export function verifyEmail(params: {
  email: string;
  password: string;
  verificationCode: string;
}) {
  return apiJson<{ user: User }>("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function sendPasswordResetCode(email: string, locale: string, turnstileToken = "") {
  return apiJson<{
    ok: boolean;
    expiresInSeconds: number;
    retryAfterSeconds: number;
    devCode?: string;
  }>("/api/auth/password-reset-code", {
    method: "POST",
    body: JSON.stringify({ email, locale, turnstileToken }),
  });
}

export function resetPassword(params: {
  email: string;
  verificationCode: string;
  newPassword: string;
}) {
  return apiJson<{ success: boolean }>("/api/auth/password-reset", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function changePassword(currentPassword: string, newPassword: string) {
  return apiJson<{ success: boolean }>("/api/auth/password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function invalidateOtherSessions() {
  return apiJson<{ success: boolean }>("/api/auth/sessions/invalidate", {
    method: "POST",
  });
}

export function login(identifier: string, password: string) {
  return apiJson<{ user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: identifier, password }),
  });
}

export async function logout() {
  if (!isDesktopRuntime()) {
    return apiJson<{ success: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  }
  const { clearDesktopSession, getStoredDesktopSession } =
    await import("./desktop/auth");
  const session = await getStoredDesktopSession();
  try {
    try {
      await apiJson<{ success: boolean }>("/api/auth/desktop/revoke", {
        method: "POST",
      });
    } catch {
      // 离线登出仍须立即清掉本机令牌和文档；服务端访问令牌最多 15 分钟失效，
      // 刷新令牌也已从系统钥匙串删除，恢复网络后不会再被客户端使用。
    }
    return { success: true };
  } finally {
    try {
      if (session?.accountId) {
        const { clearDesktopOfflineAccount } =
          await import("./desktop/offlineStore");
        await clearDesktopOfflineAccount(session.accountId);
      }
    } finally {
      // 清理 SQLite 失败也不能阻止钥匙串令牌删除。否则用户看到登出失败后，
      // 访问令牌和 30 天刷新令牌仍会留在设备上。
      await clearDesktopSession();
    }
  }
}

export async function deleteAccount(confirmation: string) {
  const desktopRuntime = isDesktopRuntime();
  const session = desktopRuntime
    ? await import("./desktop/auth").then(({ getStoredDesktopSession }) =>
        getStoredDesktopSession(),
      )
    : null;
  const result = await apiJson<{ success: boolean }>("/api/account", {
    method: "DELETE",
    body: JSON.stringify({ confirmation }),
  });
  if (!desktopRuntime) return { ...result, localCleanupFailed: false };

  let localCleanupFailed = false;
  try {
    if (session?.accountId) {
      const { clearDesktopOfflineAccount } =
        await import("./desktop/offlineStore");
      await clearDesktopOfflineAccount(session.accountId);
    }
  } catch {
    localCleanupFailed = true;
  }
  try {
    const { clearDesktopSession } = await import("./desktop/auth");
    await clearDesktopSession();
  } catch {
    localCleanupFailed = true;
  }
  return { ...result, localCleanupFailed };
}

export async function getSession() {
  if (!isDesktopRuntime()) {
    return apiJson<{ user: User }>("/api/auth/session");
  }
  const { isDesktopLocalModeSelected, isDesktopLocalModeUnlocked } =
    await import("./desktop/localMode");
  if (isDesktopLocalModeSelected()) {
    if (!isDesktopLocalModeUnlocked()) return { user: null };
    return {
      user: {
        id: 0,
        authUserId: "local:v1",
        email: "",
        nickname: "Local",
        isVerified: false,
        isAdmin: false,
        hasPassword: true,
        membershipTier: "free" as const,
        bonusStorageBytes: 0,
        isLocalMode: true,
      },
    };
  }
  const { getStoredDesktopSession, getCachedDesktopUser, updateCachedDesktopUser } =
    await import("./desktop/auth");
  // An empty credential store is a signed-out state, including offline. Keep
  // login/local mode accessible without waiting for the server; read failures
  // still propagate so an inaccessible keychain is never mistaken for logout.
  if (!(await getStoredDesktopSession())) return { user: null };
  try {
    const result = await apiJson<{ user: User }>("/api/auth/session");
    await updateCachedDesktopUser(result.user);
    return result;
  } catch (error) {
    if (error instanceof DesktopCredentialStoreError || error instanceof DesktopAccountMismatchError) throw error;
    // 只有后端带明确错误码的认证拒绝才证明凭证无效；网关错误或 5xx 仍应使用
    // 钥匙串里的最后一次身份打开本地文档，否则“服务端故障”会把离线客户端
    // 错误地送回登录页。受保护 API 的同步仍会失败，不会因此越权。
    if (
      error instanceof ApiError &&
      isDesktopAuthenticationRejection(error.status) &&
      ["unauthorized", "session_expired", "desktop_token_invalid"].includes(error.code ?? "")
    ) {
      throw error;
    }
    const user = await getCachedDesktopUser();
    return { user };
  }
}

export function authorizeDesktop(params: {
  clientId: string;
  codeChallenge: string;
  state: string;
}) {
  return apiJson<{ redirectUri: string }>("/api/auth/desktop/authorize", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export type DocumentHistorySettings = {
  enabled: boolean;
  perDocumentMax: number;
  mcpEnabled: boolean;
  available: boolean;
  accountMax: number;
};

export function getDocumentHistorySettings() {
  return apiJson<{ settings: DocumentHistorySettings }>(
    "/api/settings/document-history",
  );
}

export function updateDocumentHistorySettings(
  settings: Pick<
    DocumentHistorySettings,
    "enabled" | "perDocumentMax" | "mcpEnabled"
  >,
) {
  return apiJson<{ settings: DocumentHistorySettings }>(
    "/api/settings/document-history",
    { method: "PUT", body: JSON.stringify(settings) },
  );
}

// ---------- 会员与支付 ----------

export type MembershipStatus = {
  tier: "free" | "lifetime";
  active: boolean;
  storageQuotaBytes: number;
  /** 代表已取得未来 AI 功能权益；具体 AI 功能尚未上线 */
  aiEnabled: boolean;
  billingEnabled: boolean;
  /** Stripe 最小货币单位，例如 USD cents */
  priceAmount: number;
  priceCurrency: string;
  prices: Array<{
    /** Stripe 最小货币单位；JPY 等零小数货币直接使用整数金额 */
    amount: number;
    currency: string;
  }>;
};

export type BillingPricing = {
  billingEnabled: boolean;
  creditPurchaseEnabled?: boolean;
  freeStorageQuotaBytes: number;
  lifetimeStorageQuotaBytes: number;
  prices: MembershipStatus["prices"];
  creditPacks?: AgentCreditPack[];
};

export function getBillingPricing() {
  return apiJson<{ pricing: BillingPricing }>("/api/billing/pricing");
}

export function getMembershipStatus() {
  return apiJson<{ membership: MembershipStatus }>("/api/billing/status");
}

// ---------- 邀请奖励 ----------

export type InvitationOverview = {
  invitationCode: string;
  successfulInvites: number;
  rewardPerInviteBytes: number;
  maxBonusStorageBytes: number;
  earnedStorageBytes: number;
  /** 包含自己受邀注册所得与邀请他人所得的全部永久奖励空间 */
  bonusStorageBytes: number;
  invitedUsers?: Array<{
    name: string;
    email: string;
    rewardBytes: number;
    invitedAt: string;
  }>;
};

export function getInvitationOverview() {
  return apiJson<InvitationOverview>("/api/invitations");
}

// ---------- 用户反馈 ----------

export type FeedbackCategory = "bug" | "experience";

export type FeedbackSubmission = {
  id: number;
  category: FeedbackCategory;
  message: string;
  pagePath: string;
  client: "web" | "desktop";
  createdAt: string;
};

export function submitFeedback(input: {
  category: FeedbackCategory;
  message: string;
  pagePath: string;
}) {
  return apiJson<{ feedback: FeedbackSubmission }>("/api/feedback", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function createMembershipCheckout(currency: string) {
  return apiJson<{ sessionId: string; url: string }>("/api/billing/checkout", {
    method: "POST",
    body: JSON.stringify({
      currency,
      client: isDesktopRuntime() ? "desktop" : "web",
    }),
  });
}

export function confirmMembershipCheckout(sessionId: string) {
  return apiJson<{
    status: "active" | "pending";
    membership?: MembershipStatus;
    user?: User;
  }>("/api/billing/checkout/confirm", {
    method: "POST",
    body: JSON.stringify({ sessionId }),
  });
}

// ---------- AI 优化 ----------

export type AgentCreditPack = {
  code: "credits_3000" | "credits_10000" | "credits_30000";
  credits: number;
  /** 旧客户端默认使用的 USD 价格，Stripe 最小货币单位 */
  amount: number;
  currency: string;
  /** 与会员购买一致的可选币种价格；旧后端响应可能暂时缺少此字段 */
  prices?: MembershipStatus["prices"];
};

export type AgentCreditTransaction = {
  entryId: string;
  kind:
    "membership_grant" | "purchase" | "agent_usage" | "adjustment" | "refund";
  amount: number;
  balanceAfter: number;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type AgentCredits = {
  balance: number;
  reserved: number;
  available: number;
  tokensPerCredit: number;
  builtinEnabled: boolean;
  purchaseEnabled: boolean;
  packs: AgentCreditPack[];
  transactions: AgentCreditTransaction[];
};

export const AGENT_CREDITS_QUERY_KEY = ["agent-credits"] as const;

export function getAgentCredits() {
  return apiJson<{ credits: AgentCredits }>("/api/agent/credits");
}

export function createAgentCreditsCheckout(
  packCode: AgentCreditPack["code"],
  currency: string,
) {
  return apiJson<{ sessionId: string; url: string }>(
    "/api/agent/credits/checkout",
    {
      method: "POST",
      body: JSON.stringify({
        packCode,
        currency,
        client: isDesktopRuntime() ? "desktop" : "web",
      }),
    },
  );
}

export function confirmAgentCreditsCheckout(sessionId: string) {
  return apiJson<{
    status: "active" | "pending";
    credits?: Pick<AgentCredits, "balance" | "reserved" | "available">;
  }>("/api/agent/credits/checkout/confirm", {
    method: "POST",
    body: JSON.stringify({ sessionId }),
  });
}

export type LLMChannel = {
  channelId: string;
  name: string;
  protocol: "openai" | "anthropic";
  baseUrl: string;
  model: string;
  apiKeyHint: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LLMChannelInput = {
  name: string;
  protocol: LLMChannel["protocol"];
  baseUrl: string;
  model: string;
  apiKey?: string;
  isDefault: boolean;
};

export const LLM_CHANNELS_QUERY_KEY = ["llm-channels"] as const;

export type AgentSettings = {
  providerMode: "builtin" | "byok";
  defaultChannel?: Pick<LLMChannel, "channelId" | "name" | "model"> | null;
};

export const AGENT_SETTINGS_QUERY_KEY = ["agent-settings"] as const;

export function getAgentSettings() {
  return apiJson<{ settings: AgentSettings }>("/api/agent/settings");
}

export function updateAgentSettings(
  providerMode: AgentSettings["providerMode"],
) {
  return apiJson<{ settings: AgentSettings }>("/api/agent/settings", {
    method: "PUT",
    body: JSON.stringify({ providerMode }),
  });
}

export type AgentWorkspaceFile = {
  fileId: number;
  path: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
};

export type AgentWorkspaceFileContent = AgentWorkspaceFile & {
  contentBase64: string;
};

export type AgentGitHubSource = {
  linkOnly?: boolean;
  repositoryId?: number;
  repositoryUrl: string;
  author: string;
  authorUrl: string;
  ref: string;
  commitSha: string;
  license: string;
  private?: boolean;
  /** Terminal state GitHub reported for the source; the saved snapshot stays usable. */
  upstreamStatus?: "archived" | "disabled" | "unavailable" | "private";
};

export type AgentWorkspace = {
  systemManaged?: boolean;
  category?: string;
  githubSource?: AgentGitHubSource;

  workspaceId: number;
  name: string;
  description: string;
  revision: number;
  updatedAt: string;
  files: AgentWorkspaceFile[];
};

export const AGENT_WORKSPACE_QUERY_KEY = ["agent-workspace"] as const;

export type AgentWorkspaceSummary = AgentWorkspace & {
  fileCount: number;
  sizeBytes: number;
};

export function getAgentWorkspaceSettings() {
  return apiJson<{ enabled: boolean }>("/api/agent/workspace/settings");
}
export type AgentWorkspaceStorage = {
  usedBytes: number;
  quotaBytes: number;
  bonusBytes: number;
  allocatedBytes: number;
  personalQuotaBytes: number;
  personalUsedBytes: number;
  availableBytes: number;
};
export function getAgentWorkspaceStorage() { return apiJson<{ storage: AgentWorkspaceStorage }>("/api/agent/workspace/storage"); }
export function updateAgentWorkspaceStorage(allocatedBytes: number) {
  return apiJson<{ storage: AgentWorkspaceStorage }>("/api/agent/workspace/storage", {
    method: "PUT", body: JSON.stringify({ allocatedBytes }),
  });
}
export type AgentWorkspaceCommit = { comment: string; commitId: string; revision: number; parentRevision?: number | null; action: string; restoredFrom?: number | null; name: string; description: string; fileCount: number; sizeBytes: number; createdAt: string };
export function listAgentWorkspaceCommits(workspaceId: number) { return apiJson<{ commits: AgentWorkspaceCommit[]; nextBefore?: number | null }>(`/api/agent/workspaces/${workspaceId}/commits`); }
export function restoreAgentWorkspaceCommit(workspaceId: number, revision: number, expectedRevision: number, allowSensitive = false, comment?: string) {
  return apiJson<{ workspace: AgentWorkspace }>(`/api/agent/workspaces/${workspaceId}/commits/${revision}/restore`, {
    method: "POST", body: JSON.stringify({ expectedRevision, allowSensitive, comment }),
  });
}

export function updateAgentWorkspaceSettings(enabled: boolean) {
  return apiJson<{ enabled: boolean }>("/api/agent/workspace/settings", {
    method: "PUT",
    body: JSON.stringify({ enabled }),
  });
}

export function listAgentWorkspaces() {
  return apiJson<{ workspaces: AgentWorkspaceSummary[] }>("/api/agent/workspaces");
}

export function createAgentWorkspace(input: { name: string; description?: string; locale?: string }) {
  return apiJson<{ workspace: AgentWorkspace }>("/api/agent/workspaces", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAgentWorkspaceMetadata(
  workspaceId: number,
  input: { expectedRevision: number; name: string; description?: string },
) {
  return apiJson<{ workspace: AgentWorkspace }>(`/api/agent/workspaces/${workspaceId}/metadata`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteAgentWorkspace(workspaceId: number, expectedRevision: number) {
  return apiJson<{ success: boolean }>(`/api/agent/workspaces/${workspaceId}`, {
    method: "DELETE",
    body: JSON.stringify({ expectedRevision }),
  });
}

export function getAgentWorkspace(workspaceId?: number, signal?: AbortSignal) {
  return apiJson<{ workspace: AgentWorkspace | null }>(
    workspaceId ? `/api/agent/workspaces/${workspaceId}` : "/api/agent/workspace",
    { signal },
  );
}

export function getAgentWorkspaceFile(fileId: number, signal?: AbortSignal) {
  return apiJson<{ file: AgentWorkspaceFileContent }>(
    `/api/agent/workspace/files/${fileId}`,
    { signal },
  );
}

export function updateAgentWorkspace(input: {
  comment?: string;
  expectedRevision: number;
  files: Array<{ path: string; contentBase64: string; mimeType?: string }>;
  allowSensitive?: boolean;
  workspaceId?: number;
}) {
  const endpoint = input.workspaceId
    ? `/api/agent/workspaces/${input.workspaceId}`
    : "/api/agent/workspace";
  const { workspaceId: _workspaceId, ...body } = input;
  return apiJson<{ workspace: AgentWorkspace }>(endpoint, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function patchAgentWorkspace(input: {
  comment?: string;
  expectedRevision: number;
  upsert?: Array<{ path: string; contentBase64: string; mimeType?: string }>;
  delete?: string[];
  allowSensitive?: boolean;
  workspaceId?: number;
}) {
  const endpoint = input.workspaceId
    ? `/api/agent/workspaces/${input.workspaceId}`
    : "/api/agent/workspace";
  const { workspaceId: _workspaceId, ...body } = input;
  return apiJson<{ workspace: AgentWorkspace }>(endpoint, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getAgentWorkspacePrompt(workspaceId?: number) {
  return apiJson<{ version: string; prompt: string; mcpUrl: string }>(
    workspaceId
      ? `/api/agent/workspace/prompt?workspaceId=${workspaceId}`
      : "/api/agent/workspace/prompt",
  );
}

export function listLLMChannels() {
  return apiJson<{ channels: LLMChannel[] }>("/api/agent/channels");
}

export function createLLMChannel(input: LLMChannelInput) {
  return apiJson<{ channel: LLMChannel }>("/api/agent/channels", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateLLMChannel(channelId: string, input: LLMChannelInput) {
  return apiJson<{ channel: LLMChannel }>(
    `/api/agent/channels/${encodeURIComponent(channelId)}`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export function deleteLLMChannel(channelId: string) {
  return apiJson<{ success: boolean }>(
    `/api/agent/channels/${encodeURIComponent(channelId)}`,
    { method: "DELETE" },
  );
}

export type WechatGeoSummary = {
  text: string;
  summary: string;
  topics: string[];
  keywords: string[];
  sourceHash: string;
  enabled: boolean;
  providerMode: "builtin" | "byok";
  model: string;
  creditsCharged: number;
  updatedAt: string;
};

export function getWechatGeoSummary(docId: string) {
  return apiJson<{ geo: WechatGeoSummary | null }>(
    `/api/documents/${encodeURIComponent(docId)}/wechat-geo-summary`,
  );
}

export function generateWechatGeoSummary(
  docId: string,
  title: string,
  content: string,
  signal?: AbortSignal,
) {
  return apiJson<{ geo: WechatGeoSummary }>(
    `/api/documents/${encodeURIComponent(docId)}/wechat-geo-summary/generate`,
    {
      method: "POST",
      body: JSON.stringify({ title, content, providerMode: "builtin" }),
      signal,
    },
  );
}

export function updateWechatGeoSummary(
  docId: string,
  changes: { text?: string; enabled?: boolean },
) {
  return apiJson<{ geo: WechatGeoSummary }>(
    `/api/documents/${encodeURIComponent(docId)}/wechat-geo-summary`,
    {
      method: "PUT",
      body: JSON.stringify(changes),
    },
  );
}

export type WechatOfficialAccount = {
  accountId: string;
  label: string;
  appId: string;
  secretHint: string;
  isDefault: boolean;
  verifiedAt: string;
  updatedAt: string;
};

export type WechatCoverRatio = string;
export const WECHAT_COVER_RATIO_PRESETS: WechatCoverRatio[] = [
  "2.35:1",
  "1:1",
  "3:2",
  "4:3",
  "16:9",
];
export type WechatCoverMode = "default" | "article" | "ai";

export type WechatGeneratedCover = {
  base64: string;
  mimeType: "image/jpeg";
  ratio: WechatCoverRatio;
  width: number;
  height: number;
};

export function getWechatOfficialAccount() {
  return apiJson<{ account: WechatOfficialAccount | null }>(
    "/api/wechat/account",
  );
}

export function getWechatOfficialAccounts() {
  return apiJson<{ accounts: WechatOfficialAccount[]; maxCount: number }>(
    "/api/wechat/accounts",
  );
}

export function createWechatOfficialAccount(input: {
  label: string;
  appId: string;
  appSecret: string;
}) {
  return apiJson<{ account: WechatOfficialAccount }>("/api/wechat/accounts", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateWechatOfficialAccountById(
  accountId: string,
  input: { label: string; appId: string; appSecret?: string },
) {
  return apiJson<{ account: WechatOfficialAccount }>(
    `/api/wechat/accounts/${encodeURIComponent(accountId)}`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export function deleteWechatOfficialAccountById(accountId: string) {
  return apiJson<{ success: boolean; defaultAccountId: string }>(
    `/api/wechat/accounts/${encodeURIComponent(accountId)}`,
    { method: "DELETE" },
  );
}

export function setDefaultWechatOfficialAccount(accountId: string) {
  return apiJson<{ account: WechatOfficialAccount }>(
    `/api/wechat/accounts/${encodeURIComponent(accountId)}/default`,
    { method: "PUT" },
  );
}

export function updateWechatOfficialAccount(input: {
  appId: string;
  appSecret: string;
}) {
  return apiJson<{ account: WechatOfficialAccount }>("/api/wechat/account", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteWechatOfficialAccount() {
  return apiJson<{ success: boolean }>("/api/wechat/account", {
    method: "DELETE",
  });
}

export type ZhihuAccount = {
  appKey: string;
  secretHint: string;
  updatedAt: string;
};

export function getZhihuAccount() {
  return apiJson<{ account: ZhihuAccount | null }>("/api/zhihu/account");
}

export function updateZhihuAccount(input: {
  appKey: string;
  appSecret?: string;
}) {
  return apiJson<{ account: ZhihuAccount }>("/api/zhihu/account", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteZhihuAccount() {
  return apiJson<{ success: boolean }>("/api/zhihu/account", {
    method: "DELETE",
  });
}

export function publishZhihuArticle(
  docId: string,
  input: { title: string; html: string },
) {
  return apiJson<{
    published: boolean;
    contentToken: string;
    url: string;
  }>(`/api/documents/${encodeURIComponent(docId)}/zhihu/publish`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type XAccount = {
  apiKey: string;
  secretHint: string;
  updatedAt: string;
};

export type XOAuth2Account = {
  userId: string;
  username: string;
  updatedAt: string;
};

export function getXAccount() {
  return apiJson<{ account: XAccount | null; oauth2: XOAuth2Account | null }>(
    "/api/x/account",
  );
}

export function startXOAuth2(params?: {
  redirectTo?: string;
  client?: "desktop" | "desktop-local";
}) {
  const query = new URLSearchParams();
  if (params?.redirectTo) query.set("redirectTo", params.redirectTo);
  if (params?.client) query.set("client", params.client);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiJson<{ url: string }>(`/api/x/oauth2/start${suffix}`);
}

export function deleteXOAuth2Account() {
  return apiJson<{ success: boolean }>("/api/x/oauth2/account", {
    method: "DELETE",
  });
}

export function updateXAccount(input: {
  apiKey: string;
  apiSecret?: string;
  accessToken?: string;
  accessTokenSecret?: string;
}) {
  return apiJson<{ account: XAccount }>("/api/x/account", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteXAccount() {
  return apiJson<{ success: boolean }>("/api/x/account", {
    method: "DELETE",
  });
}

export function publishXThread(
  docId: string,
  input: {
    mode?: "oauth2";
    posts: string[];
    images?: Array<{ postIndex: number; source: string }>;
  },
) {
  return apiJson<{ published: boolean; url: string; postCount: number }>(
    `/api/documents/${encodeURIComponent(docId)}/x/publish`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function publishXArticle(
  docId: string,
  input: {
    mode: "oauth2";
    title: string;
    markdown: string;
    images?: Array<{ source: string; originalSource?: string; alt?: string }>;
    coverImageIndex?: number;
    coverImageSource?: string;
  },
) {
  return apiJson<{
    published: boolean;
    url: string;
    postCount: number;
    contentType: "article";
  }>(`/api/documents/${encodeURIComponent(docId)}/x/publish`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function generateWechatCover(
  prompt: string,
  ratio: WechatCoverRatio,
  signal?: AbortSignal,
  referenceImageSource?: string,
) {
  return apiJson<{ cover: WechatGeneratedCover }>(
    "/api/wechat/cover/generate",
    {
      method: "POST",
      body: JSON.stringify({ prompt, ratio, referenceImageSource }),
      signal,
    },
  );
}

export async function prepareWechatDraftDocument(docId: string): Promise<void> {
  const desktopStore = isDesktopRuntime()
    ? await import("./desktop/offlineStore")
    : null;
  if (
    desktopStore &&
    !(await desktopStore.desktopPrepareDocumentForRemoteMutation(docId))
  ) {
    throw new ApiError(
      409,
      "Document must finish syncing before it can be sent to WeChat",
      "desktop_wechat_sync_required",
    );
  }
}

export async function createWechatDraft(
  docId: string,
  input: {
    accountId?: string;
    title: string;
    author?: string;
    digest?: string;
    html: string;
    coverMode?: WechatCoverMode;
    coverBase64?: string;
    coverRatio?: WechatCoverRatio;
    coverImageSource?: string;
  },
) {
  await prepareWechatDraftDocument(docId);
  return apiJson<{ draft: { mediaId: string } }>(
    `/api/documents/${encodeURIComponent(docId)}/wechat-draft`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export type AgentReviewSuggestion = {
  suggestionId: string;
  ordinal: number;
  target: "title" | "body";
  kind: "content" | "layout";
  category: string;
  sourceTask?: "title" | "proofread" | "structure" | "paragraph" | null;
  operation:
    | "change_block_type"
    | "split_paragraph"
    | "convert_to_list"
    | "emphasize_block"
    | "insert_divider"
    | null;
  before: string;
  after: string;
  reason: string;
  status: "pending" | "applied" | "dismissed";
  appliedAt?: string | null;
};

export type AgentReviewLayoutAssessment = {
  id:
    "hierarchy" | "readability" | "emphasis" | "rhythm" | "modules" | "mobile";
  label: string;
  score: number;
  summary: string;
};

export type AgentReviewTaskProgress = {
  mode?: "standard" | "deep";
  focusDimension?: AgentReviewLayoutAssessment["id"] | null;
  completedTasks: number;
  totalTasks: number;
  stages: Array<{
    id: "title" | "document" | "body" | "layout";
    status: "pending" | "running" | "completed" | "failed";
    completedTasks: number;
    totalTasks: number;
    durationMs: number;
    droppedBodySuggestions?: number;
    droppedLayoutSuggestions?: number;
  }>;
};

export type AgentReviewTask = "title" | "proofread" | "structure" | "paragraph";

export type AgentReviewCreateInput = {
  tasks?: AgentReviewTask[];
  depth?: "deep";
  focusDimension?: AgentReviewLayoutAssessment["id"];
  sourceReviewId?: string;
};

/**
 * 发起前的花费预览。数字由后端用发起时的同一套建计划和预留估算算出，前端不另算
 * 近似值——否则界面上写着 12，实际预留 40，用户被 insufficient_credits 挡住时
 * 无从理解。
 *
 * reservedCredits 是预留上限，不是最终花费：扣费按 provider 上报的用量走，通常
 * 明显低于这个数。
 */
export type AgentReviewEstimate = {
  tasks: AgentReviewTask[];
  totalTasks: number;
  reservedCredits: number;
  documentRevision: number;
};

export type AgentReview = {
  reviewId: string;
  documentId: string;
  baseRevision: number;
  currentRevision: number;
  documentRevision: number;
  providerMode: "builtin" | "byok";
  providerProtocol: "openai" | "anthropic";
  channelId?: string | null;
  model: string;
  status:
    | "running"
    | "ready"
    | "partially_applied"
    | "applied"
    | "dismissed"
    | "failed"
    | "stale";
  summary?: string | null;
  titleScore?: number | null;
  titleAssessment?: string | null;
  layoutAssessment: AgentReviewLayoutAssessment[];
  taskProgress: AgentReviewTaskProgress;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  creditsCharged: number;
  /**
   * 本次审阅自己的预留上限，预留释放或提交后为 null。
   *
   * 不要用账户上的 credits.reserved 代替：那是所有活动预留的聚合值，多个审阅并存
   * 时会把别人的数字算进来。
   */
  reservedCredits?: number | null;
  errorCode?: string | null;
  createdAt: string;
  completedAt?: string | null;
  updatedAt: string;
  suggestions?: AgentReviewSuggestion[];
};

export function createAgentReview(
  docId: string,
  input: AgentReviewCreateInput = {},
) {
  return apiJson<{ review: AgentReview }>(
    `/api/documents/${encodeURIComponent(docId)}/agent-reviews`,
    { method: "POST", body: JSON.stringify({ ...input, providerMode: "builtin" }) },
  );
}

export function listAgentReviews(docId: string) {
  return apiJson<{ reviews: AgentReview[] }>(
    `/api/documents/${encodeURIComponent(docId)}/agent-reviews`,
  );
}

/**
 * signal 由调用方（React Query）给：连续勾选/取消任务会快速发出多次预估，
 * 不取消的话前一次的响应可能后到，把界面上的数字盖回旧值。
 */
export function estimateAgentReview(
  docId: string,
  tasks: AgentReviewTask[],
  signal?: AbortSignal,
  options: {
    depth?: "deep";
    focusDimension?: AgentReviewLayoutAssessment["id"];
    sourceReviewId?: string;
  } = {},
) {
  return apiJson<{ estimate: AgentReviewEstimate }>(
    `/api/documents/${encodeURIComponent(docId)}/agent-reviews/estimate`,
    { method: "POST", body: JSON.stringify({ tasks, ...options }), signal },
  );
}

export function getAgentReview(reviewId: string) {
  return apiJson<{ review: AgentReview }>(
    `/api/agent/reviews/${encodeURIComponent(reviewId)}`,
  );
}

export type AgentReviewMutation = {
  review: AgentReview;
  document: Document;
};

async function reconcileDesktopAgentReviewMutation(
  result: AgentReviewMutation,
): Promise<AgentReviewMutation> {
  if (!isDesktopRuntime()) return result;
  const { desktopAcceptRemoteDocumentMutation } =
    await import("./desktop/offlineStore");
  const accepted = await desktopAcceptRemoteDocumentMutation(result.document);
  return { ...result, document: accepted.document };
}

export async function applyAgentReviewSuggestion(
  reviewId: string,
  suggestionId: string,
  expectedRevision: number,
) {
  const result = await apiJson<AgentReviewMutation>(
    `/api/agent/reviews/${encodeURIComponent(reviewId)}/suggestions/${encodeURIComponent(suggestionId)}/apply`,
    { method: "POST", body: JSON.stringify({ expectedRevision }) },
  );
  return reconcileDesktopAgentReviewMutation(result);
}

export function dismissAgentReviewSuggestion(
  reviewId: string,
  suggestionId: string,
) {
  return apiJson<{ review: AgentReview }>(
    `/api/agent/reviews/${encodeURIComponent(reviewId)}/suggestions/${encodeURIComponent(suggestionId)}/dismiss`,
    { method: "POST" },
  );
}

export async function applyAllAgentReviewSuggestions(
  reviewId: string,
  expectedRevision: number,
) {
  const result = await apiJson<AgentReviewMutation>(
    `/api/agent/reviews/${encodeURIComponent(reviewId)}/apply-all`,
    { method: "POST", body: JSON.stringify({ expectedRevision }) },
  );
  return reconcileDesktopAgentReviewMutation(result);
}

export function dismissAgentReview(reviewId: string) {
  return apiJson<{ review: AgentReview }>(
    `/api/agent/reviews/${encodeURIComponent(reviewId)}/dismiss`,
    { method: "POST" },
  );
}

// ---------- 管理后台 ----------

export type AdminStats = {
  generatedAt: string;
  timeZone: string;
  overview: {
    users: number;
    verifiedUsers: number;
    members: number;
    documents: number;
    images: number;
    documentBytes: number;
    imageBytes: number;
    orders: number;
    todayNewUsers: number;
    todayNewMembers: number;
    todayOrders: number;
  };
  revenue: Array<{
    currency: string;
    totalAmount: number;
    totalOrders: number;
    todayAmount: number;
    todayOrders: number;
  }>;
  trend: Array<{
    date: string;
    newUsers: number;
    newMembers: number;
    orders: number;
  }>;
  recentUsers: Array<{
    id: number;
    name: string;
    email: string;
    isVerified: boolean;
    membershipTier: "free" | "lifetime";
    createdAt: string;
    lastClient: "web" | "desktop" | null;
    lastClientAt: string | null;
  }>;
  recentPayments: Array<{
    userName: string | null;
    userEmail: string | null;
    amount: number;
    currency: string;
    createdAt: string;
  }>;
  paidTokenUsage: {
    paidUsers: number;
    tokensPerCredit: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    usedCredits: number;
    balanceCredits: number;
    reservedCredits: number;
    availableCredits: number;
  };
  paidUsers: Array<{
    id: number;
    name: string;
    email: string;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    usedCredits: number;
    balanceCredits: number;
    reservedCredits: number;
    availableCredits: number;
    updatedAt: string;
  }>;
  traffic: {
    available: boolean;
    reason?: "not_configured" | "upstream_error";
    pageViews: number;
    uniqueVisitors: number;
    requests: number;
    bytes: number;
    from: string;
    to: string;
  };
  funnel: {
    registered: number;
    shareSignup: number;
    firstDocument: number;
    firstUpload: number;
    firstExport: number;
    mcpConnected: number;
    checkoutStarted: number;
    checkoutCompleted: number;
    firstShare: number;
    firstSyncWechatDraft: number;
    firstPublishZhihu: number;
    firstPublishX: number;
    firstSyncXDraft: number;
    window: {
      cumulative: boolean;
      days: number;
      timeZone: string;
      from?: string;
      to: string;
      trackingStartedAt: string | null;
      attributionStartedAt: string | null;
      shareSignupStartedAt: string | null;
      actionMilestonesStartedAt: string | null;
    };
    sources: Record<string, Array<{ source: string; users: number }>>;
  };
  retention: {
    trackingStartedAt: string;
    day1: { eligible: number; returned: number };
    day7: { eligible: number; returned: number };
    day30: { eligible: number; returned: number };
  };
};

export type AdminFunnelDays = 7 | 28 | 90;

export function getAdminStats(funnelDays?: AdminFunnelDays) {
  const query = funnelDays ? `?funnelDays=${funnelDays}` : "";
  return apiJson<AdminStats>(`/api/admin/stats${query}`);
}

export type AdminFeedback = {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  category: FeedbackCategory;
  message: string;
  pagePath: string;
  client: "web" | "desktop";
  userAgent: string;
  createdAt: string;
};

export type AdminFeedbackPage = {
  feedback: AdminFeedback[];
  nextCursor: number | null;
};

export function getAdminFeedback(before: number | null = null, limit = 50) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before != null) params.set("before", String(before));
  return apiJson<AdminFeedbackPage>(`/api/admin/feedback?${params}`);
}

export type AdminServerStatus = {
  available: boolean;
  generatedAt: string;
  uptimeSeconds: number;
  cpu: {
    usagePercent: number | null;
    logicalCPUs: number;
    load1: number;
    load5: number;
    load15: number;
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
    swapTotalBytes: number;
    swapUsedBytes: number;
  };
  disk: {
    available: boolean;
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
  };
  network: {
    available: boolean;
    interfaceName: string;
    receiveBytes: number;
    transmitBytes: number;
    receiveBytesPerSecond: number | null;
    transmitBytesPerSecond: number | null;
  };
};

export function getAdminServerStatus() {
  return apiJson<AdminServerStatus>("/api/admin/server-status");
}

export type AnnouncementTranslation = {
  title: string;
  summary: string;
  highlights: string[];
};

export type Announcement = {
  id: number;
  kind: "release" | "manual";
  version: string | null;
  publishedAt: string;
  translation: AnnouncementTranslation;
};

export type AdminAnnouncement = Omit<Announcement, "translation"> & {
  createdBy: string | null;
  createdAt: string;
  withdrawnAt: string | null;
  translations: Record<string, AnnouncementTranslation>;
};

export function getUnreadAnnouncements(locale: string) {
  return apiJson<{ announcements: Announcement[] }>(
    `/api/announcements/unread?locale=${encodeURIComponent(locale)}`,
  );
}

export function withdrawAdminAnnouncement(announcementId: number) {
  return apiJson<{ success: boolean }>(
    `/api/admin/announcements/${announcementId}`,
    { method: "DELETE" },
  );
}

export function markAnnouncementRead(announcementId: number) {
  return apiJson<{ success: boolean }>(
    `/api/announcements/${announcementId}/read`,
    { method: "POST" },
  );
}

export function getAdminAnnouncements() {
  return apiJson<{
    announcements: AdminAnnouncement[];
    translationEnabled: boolean;
  }>("/api/admin/announcements");
}

export function publishAdminAnnouncement(input: {
  sourceLocale: string;
  translation: AnnouncementTranslation;
}) {
  return apiJson<{ announcement: AdminAnnouncement }>(
    "/api/admin/announcements",
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function trackProductEvent(event: "first_export") {
  return apiJson<{ success: boolean }>("/api/analytics/events", {
    method: "POST",
    body: JSON.stringify({ event }),
  });
}

export type MediaPlatformSettings = {
  wechatEnabled: boolean;
  zhihuEnabled: boolean;
  xEnabled: boolean;
};

export type CustomMediaPlatform = {
  platformId: string;
  name: string;
  endpointUrl: string;
  authTokenHint: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MediaPlatformSettingsResponse = {
  settings: MediaPlatformSettings;
  customPlatforms: CustomMediaPlatform[];
};

export const MEDIA_PLATFORM_SETTINGS_QUERY_KEY = ["media-platform-settings"] as const;

export function getMediaPlatformSettings() {
  return apiJson<MediaPlatformSettingsResponse>("/api/media/settings");
}

export function updateMediaPlatformSettings(settings: MediaPlatformSettings) {
  return apiJson<MediaPlatformSettingsResponse>("/api/media/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

export type CustomMediaPlatformInput = {
  name: string;
  endpointUrl: string;
  authToken?: string;
  clearAuthToken?: boolean;
  enabled: boolean;
};

export function createCustomMediaPlatform(input: CustomMediaPlatformInput) {
  return apiJson<{ platform: CustomMediaPlatform }>("/api/media/custom-platforms", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateCustomMediaPlatform(platformId: string, input: CustomMediaPlatformInput) {
  return apiJson<{ platform: CustomMediaPlatform }>(
    `/api/media/custom-platforms/${encodeURIComponent(platformId)}`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export function deleteCustomMediaPlatform(platformId: string) {
  return apiJson<{ success: boolean }>(
    `/api/media/custom-platforms/${encodeURIComponent(platformId)}`,
    { method: "DELETE" },
  );
}

export function publishCustomMediaPlatform(
  docId: string,
  platformId: string,
  input: {
    title: string;
    markdown: string;
    html: string;
    coverImageSource?: string;
  },
) {
  return apiJson<{ published: boolean; url: string }>(
    `/api/documents/${encodeURIComponent(docId)}/media/${encodeURIComponent(platformId)}/publish`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

// ---------- 文档 ----------

// 曾有第三档 "public"，与 "link" 行为完全相同，已删。
// 存量数据由后端 normalizeShareAccess 归一成 "link"，前端不必再认它。
export type ShareAccess = "link" | "password";

export type DocumentShare = {
  token: string;
  access: ShareAccess;
  requiresPassword: boolean;
  allowCopy?: boolean;
  /** 后端因放宽权限换了新 token，老链接已失效 —— 需要提示用户重新分享 */
  tokenRotated?: boolean;
  viewCount: number;
};

export type Document = {
  docId: string;
  title: string;
  /** 微信排版主题 id，空串表示不套主题 */
  theme: string;
  content: string;
  coverMode?: WechatCoverMode;
  coverRatio?: WechatCoverRatio;
  coverImageSource?: string;
  coverPrompt?: string;
  revision: number;
  /** 桌面端本地缓存对应的云端 revision；网页端不设置。 */
  remoteRevision?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  /** null 表示未分享 */
  share?: DocumentShare | null;
};

/** 公开分享视图：不含任何内部标识 */
export type SharedDocument = {
  title: string;
  theme?: string;
  content: string;
  /** 未登录时服务端只返回前半篇；不得把预览用于全文复制。 */
  isPreview: boolean;
  allowCopy?: boolean;
  updatedAt?: string | null;
  ownerName?: string;
  viewCount: number;
};

// 列表接口不返回 content，只够侧边栏渲染
export type DocumentSummary = {
  tags?: string[];
  organizedAt?: string | null;
  docId: string;
  title: string;
  /** null 表示在根下 */
  folderId: string | null;
  sortOrder: number;
  revision: number;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type TrashedDocumentSummary = {
  docId: string;
  title: string;
  revision: number;
  trashedAt: string;
  deletesAt: string;
};

export function listDocuments() {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopListDocuments }) =>
      desktopListDocuments(),
    );
  }
  return apiJson<{ documents: DocumentSummary[] }>("/api/documents");
}

export type DocumentSearchResult = {
  docId: string;
  title: string;
  /** null or an omitted value means the document is in the root */
  folderId?: string | null;
  snippet: string;
  titleMatched: boolean;
  contentMatched: boolean;
  revision: number;
  updatedAt?: string | null;
};

export function searchDocuments(query: string, limit = 20) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopSearchDocuments }) =>
      desktopSearchDocuments(query, limit),
    );
  }
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  return apiJson<{ results: DocumentSearchResult[] }>(
    `/api/documents/search?${params.toString()}`,
  );
}

export function createDocument(params?: {
  title?: string;
  content?: string;
  /** 新文档的排版主题；省略时使用默认主题 */
  theme?: string;
  /** 直接建在这个文件夹里。省掉「建到根下再移动」那一步的闪烁 */
  folderId?: string | null;
}, importOwner?: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopCreateDocument }) =>
      desktopCreateDocument(params, importOwner),
    ).catch(rethrowImportOwnerError);
  }
  return apiJson<{ document: Document }>("/api/documents", {
    method: "POST",
    headers: importOwnerHeaders(importOwner),
    body: JSON.stringify(params ?? {}),
  });
}

export function getDocument(docId: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopGetDocument }) =>
      desktopGetDocument(docId),
    );
  }
  return getRemoteDocument(docId);
}

// Remote mutations must reconcile the server revision, never a desktop cache's
// local revision (which can advance independently while offline).
export function getRemoteDocument(docId: string) {
  return apiJson<{ document: Document }>(
    `/api/documents/${encodeURIComponent(docId)}`,
  );
}

export function updateDocument(
  docId: string,
  params: {
    title: string;
    content: string;
    theme?: string;
    expectedRevision: number;
    forceVersion?: boolean;
    coverMode?: WechatCoverMode;
    coverRatio?: WechatCoverRatio;
    coverImageSource?: string;
    coverPrompt?: string;
  },
) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopUpdateDocument }) =>
      desktopUpdateDocument(docId, params),
    );
  }
  return apiJson<{ document: Document }>(
    `/api/documents/${encodeURIComponent(docId)}`,
    { method: "PUT", body: JSON.stringify(params) },
  );
}

export type DocumentVersion = {
  revision: number;
  title: string;
  theme: string;
  content?: string;
  source: "web" | "mcp" | "restore";
  safetySnapshot: boolean;
  createdAt?: string | null;
};

export function listDocumentVersions(docId: string) {
  return apiJson<{ versions: DocumentVersion[] }>(
    `/api/documents/${encodeURIComponent(docId)}/versions`,
  );
}

export function getDocumentVersion(docId: string, revision: number) {
  return apiJson<{ version: DocumentVersion }>(
    `/api/documents/${encodeURIComponent(docId)}/versions/${revision}`,
  );
}

export function restoreDocumentVersion(
  docId: string,
  revision: number,
  expectedRevision: number,
) {
  return apiJson<{ document: Document }>(
    `/api/documents/${encodeURIComponent(docId)}/versions/${revision}/restore`,
    { method: "POST", body: JSON.stringify({ expectedRevision }) },
  );
}

export type MCPToken = {
  tokenId: string;
  name: string;
  hint: string;
  scope: "read" | "write" | "publish" | "agent_read" | "agent_write";
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt?: string | null;
  revealable: boolean;
};

export function listMCPTokens() {
  return apiJson<{ tokens: MCPToken[] }>("/api/mcp/tokens");
}

export function createMCPToken(params: {
  name: string;
  scope: "read" | "write" | "publish" | "agent_read" | "agent_write";
  expiresInDays?: number;
  neverExpires?: boolean;
}) {
  return apiJson<{ token: MCPToken; secret: string }>("/api/mcp/tokens", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function updateMCPTokenExpiry(
  tokenId: string,
  params: { expiresInDays?: number; neverExpires?: boolean },
) {
  return apiJson<{ token: MCPToken }>(
    `/api/mcp/tokens/${encodeURIComponent(tokenId)}`,
    { method: "PATCH", body: JSON.stringify(params) },
  );
}

export function revealMCPToken(tokenId: string) {
  return apiJson<{ secret: string }>(
    `/api/mcp/tokens/${encodeURIComponent(tokenId)}/reveal`,
    { method: "POST" },
  );
}

export function revokeMCPToken(tokenId: string) {
  return apiJson<{ success: boolean }>(
    `/api/mcp/tokens/${encodeURIComponent(tokenId)}`,
    { method: "DELETE" },
  );
}

export type MCPActivity = {
  id: number;
  toolName: string;
  result: "success" | "error";
  durationMs: number;
  createdAt?: string | null;
  docId?: string | null;
  documentTitle?: string | null;
  tokenName?: string | null;
  tokenHint?: string | null;
  workspaceId?: number | null;
  sourceRevision?: number | null;
  expectedRevision?: number | null;
  resultingRevision?: number | null;
};

export function listMCPActivity(cursor?: string, limit = 50) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set("cursor", cursor);
  return apiJson<{ activities: MCPActivity[]; nextCursor: string }>(
    `/api/mcp/activity?${query.toString()}`,
  );
}

// ---------- 文件夹 ----------

export type Folder = {
  folderId: string;
  name: string;
  /** null 表示在根下 */
  parentFolderId: string | null;
  /** null 表示用户手动创建或导入的目录。 */
  organizerKind: "smart" | "activity" | null;
};

export function listFolders() {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopListFolders }) =>
      desktopListFolders(),
    );
  }
  return apiJson<{ folders: Folder[] }>("/api/folders");
}

export function createFolder(params: {
  name: string;
  parentFolderId: string | null;
  organizerKind?: Folder["organizerKind"];
}, importOwner?: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopCreateFolder }) =>
      desktopCreateFolder(params, importOwner),
    ).catch(rethrowImportOwnerError);
  }
  return apiJson<{ folder: Folder; created?: boolean }>("/api/folders", {
    method: "POST",
    headers: importOwnerHeaders(importOwner),
    body: JSON.stringify(params),
  });
}

export function deleteEmptyOrganizerFolder(folderId: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(
      ({ desktopDeleteEmptyOrganizerFolder }) =>
        desktopDeleteEmptyOrganizerFolder(folderId),
    );
  }
  return apiJson<{ deleted: boolean }>(
    `/api/folders/${encodeURIComponent(folderId)}/empty`,
    { method: "DELETE" },
  );
}

export function renameFolder(folderId: string, name: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopRenameFolder }) =>
      desktopRenameFolder(folderId, name),
    );
  }
  return apiJson<{ folder: Folder }>(
    `/api/folders/${encodeURIComponent(folderId)}`,
    { method: "PUT", body: JSON.stringify({ name }) },
  );
}

/** Unsynced desktop content a delete would lose; the web app has none. */
export type TrashLoss = { modified: number; created: number };
export type DeleteOptions = { discardUnsynced?: boolean };

export function checkUnsyncedTrashLoss(items: TreeMutationItem[]): Promise<TrashLoss> {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopUnsyncedTrashLoss }) =>
      desktopUnsyncedTrashLoss(items),
    );
  }
  return Promise.resolve({ modified: 0, created: 0 });
}

export function deleteFolder(folderId: string, options: DeleteOptions = {}) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopDeleteFolder }) =>
      desktopDeleteFolder(folderId, options),
    );
  }
  // 级联删除：子文件夹一并删除，其中文档移入回收站。
  return apiJson<{ ok: boolean }>(
    `/api/folders/${encodeURIComponent(folderId)}?cascade=1`,
    { method: "DELETE" },
  );
}

export function moveFolder(folderId: string, parentFolderId: string | null) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopMoveFolder }) =>
      desktopMoveFolder(folderId, parentFolderId),
    );
  }
  return apiJson<{ ok: boolean }>(
    `/api/folders/${encodeURIComponent(folderId)}/parent`,
    { method: "PUT", body: JSON.stringify({ parentFolderId }) },
  );
}

export function moveDocument(docId: string, folderId: string | null) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopMoveDocument }) =>
      desktopMoveDocument(docId, folderId),
    );
  }
  return apiJson<{ ok: boolean }>(
    `/api/documents/${encodeURIComponent(docId)}/folder`,
    { method: "PUT", body: JSON.stringify({ folderId }) },
  );
}

export type TreeMutationItem = {
  kind: "doc" | "folder";
  id: string;
  revision?: number;
};

export function moveTreeItems(items: TreeMutationItem[], folderId: string | null) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopMoveMany }) =>
      desktopMoveMany(items, folderId),
    );
  }
  return apiJson<{ ok: boolean }>("/api/tree/move", {
    method: "POST",
    body: JSON.stringify({ items, folderId }),
  });
}

export function deleteTreeItems(items: TreeMutationItem[], options: DeleteOptions = {}) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopDeleteMany }) =>
      desktopDeleteMany(items, options),
    );
  }
  return apiJson<{ ok: boolean }>("/api/tree/delete", {
    method: "POST",
    body: JSON.stringify({ items, cascade: true }),
  });
}

export function reorderDocuments(
  docId: string,
  params: { folderId: string | null; docIds: string[] },
) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopReorderDocuments }) =>
      desktopReorderDocuments(docId, params),
    );
  }
  return apiJson<{ ok: boolean }>(
    `/api/documents/${encodeURIComponent(docId)}/order`,
    { method: "PUT", body: JSON.stringify(params) },
  );
}

// ---------- 编辑器标签页 ----------

export type EditorTabs = {
  tabs: string[];
  /** null 表示一个都没打开 */
  activeDocId: string | null;
};

export function getEditorTabs() {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopGetEditorTabs }) =>
      desktopGetEditorTabs(),
    );
  }
  return apiJson<EditorTabs>("/api/editor/tabs");
}

export function putEditorTabs(params: EditorTabs) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopPutEditorTabs }) =>
      desktopPutEditorTabs(params),
    );
  }
  return apiJson<EditorTabs>("/api/editor/tabs", {
    method: "PUT",
    body: JSON.stringify(params),
  });
}

// ---------- 分享 ----------

export async function createShare(
  docId: string,
  params: { access: ShareAccess; password?: string; allowCopy?: boolean },
) {
  const desktopStore = isDesktopRuntime()
    ? await import("./desktop/offlineStore")
    : null;
  if (
    desktopStore &&
    !(await desktopStore.desktopPrepareDocumentForRemoteMutation(docId))
  ) {
    throw new ApiError(
      409,
      "Document must finish syncing before it can be shared",
      "desktop_share_sync_required",
    );
  }
  const result = await apiJson<{ share: DocumentShare }>(
    `/api/documents/${encodeURIComponent(docId)}/share`,
    { method: "POST", body: JSON.stringify(params) },
  );
  if (desktopStore) {
    await desktopStore
      .desktopAcceptDocumentShare(docId, result.share)
      .catch((error) => {
        console.warn("Desktop share state could not be cached", error);
        void desktopStore
          .desktopReportSyncError("desktop_share_cache_failed")
          .catch((reportError) =>
            console.warn(
              "Desktop share cache failure could not be reported",
              reportError,
            ),
          );
      });
  }
  return result;
}

export async function revokeShare(docId: string) {
  const desktopStore = isDesktopRuntime()
    ? await import("./desktop/offlineStore")
    : null;
  if (
    desktopStore &&
    !(await desktopStore.desktopPrepareDocumentForRemoteMutation(docId))
  ) {
    throw new ApiError(
      409,
      "Document must finish syncing before sharing can be changed",
      "desktop_share_sync_required",
    );
  }
  const result = await apiJson<{ success: boolean }>(
    `/api/documents/${encodeURIComponent(docId)}/share`,
    { method: "DELETE" },
  );
  if (desktopStore) {
    await desktopStore
      .desktopAcceptDocumentShare(docId, null)
      .catch((error) => {
        console.warn("Desktop share state could not be cleared", error);
        void desktopStore
          .desktopReportSyncError("desktop_share_cache_failed")
          .catch((reportError) =>
            console.warn(
              "Desktop share cache failure could not be reported",
              reportError,
            ),
          );
      });
  }
  return result;
}

/** 公开读取。口令档时返回 { requiresPassword: true }，不含正文。 */
export function getSharedDocument(token: string) {
  return apiJson<{ document?: SharedDocument; requiresPassword?: boolean }>(
    `/api/share/${encodeURIComponent(token)}`,
  );
}

export function getShareCopyPermission(token: string) {
  return apiJson<{ allowCopy: boolean }>(
    `/api/share/${encodeURIComponent(token)}/copy-permission`,
  );
}

export function verifySharePassword(token: string, password: string) {
  return apiJson<{ document: SharedDocument }>(
    `/api/share/${encodeURIComponent(token)}/verify`,
    { method: "POST", body: JSON.stringify({ password }) },
  );
}

// ---------- 图片 ----------

export type UploadedImage = {
  key: string;
  url: string;
  size: number;
  contentType: string;
  flattenedAnimation?: boolean;
};

// Worker 侧按 magic byte 校验真实类型，允许的集合与之保持一致
const UPLOADABLE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);
const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

export function isUploadableImage(file: File): boolean {
  return UPLOADABLE_TYPES.has(file.type);
}

/**
 * 上传图片到 R2（由 Worker 处理，不经过 Go 后端）。
 *
 * 直接发原始字节而非 FormData：Worker 读的是 request.arrayBuffer()，
 * multipart 的分隔符会混进字节流，导致文件头校验失败。
 * 也因此不能复用 apiJson —— 它会强制 Content-Type: application/json，
 * 而 Worker 要拿这个头与真实文件头比对。
 */
export type ImageUploadPurpose = "persistent" | "wechat-export";

export async function uploadImage(
  file: File,
  purpose: ImageUploadPurpose = "persistent",
  importOwner?: string,
): Promise<UploadedImage> {
  if (!isUploadableImage(file)) {
    // 前端先挡一道：服务端也会拒，但等一趟往返才报错体验更差
    throw new ApiError(415, "Unsupported image type", "image_type_unsupported");
  }
  if (isDesktopRuntime() && purpose === "persistent") {
    try {
      let localFile = file;
      let flattenedAnimation = false;
      if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
        const { prepareImportedImage } =
          await import("./importImageCompression");
        const prepared = await prepareImportedImage(file);
        localFile = prepared.file;
        flattenedAnimation = prepared.flattenedAnimation;
      }
      const { desktopStoreLocalImage } = await import("./desktop/offlineStore");
      return {
        ...(await desktopStoreLocalImage(localFile, importOwner)),
        ...(flattenedAnimation ? { flattenedAnimation: true } : {}),
      };
    } catch (error) {
      if (error instanceof Error && error.message === "image_too_large") {
        throw new ApiError(413, "Image is too large", "image_too_large");
      }
      rethrowImportOwnerError(error);
    }
  }

  const response = await fetchAppResource("/api/images", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": file.type,
      "X-Koinote-Image-Purpose": purpose,
      ...importOwnerHeaders(importOwner),
    },
    body: file,
  });
  if (!response.ok) {
    throw await toApiError(response);
  }
  const data = (await response.json()) as { image: UploadedImage };
  return data.image;
}

/**
 * 让服务端代抓一个外链图片并转存进图床。
 *
 * 为什么不在前端抓：浏览器受 CORS 限制读不到跨站图片的字节。<img> 能显示它，但
 * canvas/fetch 拿不到内容，所以「粘贴网页里的图并转存」只能由服务端代抓。
 *
 * 服务端那侧是个 SSRF 原语，防护见 worker/ssrf.ts。
 */
export async function fetchImageToBucket(url: string) {
  const result = await apiJson<{ image: UploadedImage }>("/api/images/fetch", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
  if (isDesktopRuntime()) {
    const { desktopCacheRemoteImage } = await import("./desktop/offlineStore");
    await desktopCacheRemoteImage(result.image.url).catch(() => undefined);
  }
  return result;
}

/**
 * 云端存储用量。配额的真值在后端，前端不写死。
 *
 * 分项给出是因为用户看到"满了"之后要知道该删什么 —— 只报总数的话，
 * 一个存了 400 MB 图片的人可能会去删文档，白费功夫。
 */
export type StorageUsage = {
  /** 总量：文档、图片、配置快照以及划拨给仓库的额外容量 */
  usedBytes: number;
  /** 文档正文与标题（Postgres） */
  documentBytes: number;
  /** 图床对象（R2） */
  imageBytes: number;
  /** 客户端加密配置快照 */
  configBytes?: number;
  agentAllocatedBytes?: number;
  agentSessionBytes?: number;
  koiSkillBytes?: number;
  quotaBytes: number;
};

/**
 * 查当前用户的云端存储用量。
 *
 * 路径是 /api/storage/usage 而不是 /api/images/usage：Worker 对 /api/images/ 下的
 * 若干路径有专门分派，加一个同前缀的路由要改两处，容易漏。
 */
export function getStorageUsage() {
  return apiJson<StorageUsage>("/api/storage/usage");
}

export type ConfigSnapshotSummary = {
  id: string;
  name: string;
  fileCount: number;
  bytes: number;
  envelopeVersion: number;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

export type ConfigSnapshot = ConfigSnapshotSummary & { envelope: string };

export type ConfigSyncGrant = { token: string; expiresAt: string; snapshotId: string; revision: number; mcpUrl: string; downloadUrl: string };

export function createConfigSyncGrant(snapshotId: string, revision: number) {
  return apiJson<ConfigSyncGrant>(`/api/config-snapshots/${encodeURIComponent(snapshotId)}/agent-sync`, {
    method: "POST", body: JSON.stringify({ revision }),
  });
}

export function revokeConfigSyncGrants(snapshotId: string) {
  return apiJson<{ success: boolean }>(`/api/config-snapshots/${encodeURIComponent(snapshotId)}/agent-sync`, { method: "DELETE" });
}

export function getConfigSnapshots() {
  return apiJson<{ snapshots: ConfigSnapshotSummary[] }>("/api/config-snapshots");
}

export function getConfigSnapshot(snapshotId: string) {
  return apiJson<{ snapshot: ConfigSnapshot }>(
    `/api/config-snapshots/${encodeURIComponent(snapshotId)}`,
  );
}

export type ConfigSnapshotInput = {
  name: string;
  fileCount: number;
  envelopeVersion: number;
  envelope: string;
};

export function createConfigSnapshot(input: ConfigSnapshotInput) {
  return apiJson<{ snapshot: ConfigSnapshotSummary }>("/api/config-snapshots", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function deleteConfigSnapshot(snapshotId: string, revision?: number) {
  const query = revision === undefined ? "" : `?revision=${encodeURIComponent(String(revision))}`;
  return apiJson<{ success: boolean }>(
    `/api/config-snapshots/${encodeURIComponent(snapshotId)}${query}`,
    { method: "DELETE" },
  );
}

export function updateConfigSnapshot(snapshotId: string, input: ConfigSnapshotInput & { revision: number }) {
  return apiJson<{ snapshot: ConfigSnapshotSummary }>(
    `/api/config-snapshots/${encodeURIComponent(snapshotId)}`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export async function releaseUnusedImages(keys: string[], importOwner?: string) {
  if (keys.length === 0) return Promise.resolve({ queued: 0 });
  let remoteKeys = keys;
  if (isDesktopRuntime()) {
    const localKeys = keys.filter((key) =>
      key.startsWith("koinote-local-image://"),
    );
    remoteKeys = keys.filter(
      (key) => !key.startsWith("koinote-local-image://"),
    );
    if (localKeys.length > 0) {
      const { desktopReleaseUnusedImages } =
        await import("./desktop/offlineStore");
      await desktopReleaseUnusedImages(localKeys, importOwner).catch(rethrowImportOwnerError);
    }
    const { isDesktopLocalModeSelected } = await import("./desktop/localMode");
    if (isDesktopLocalModeSelected()) return { queued: 0 };
  }
  if (remoteKeys.length === 0) return { queued: 0 };
  return apiJson<{ queued: number }>("/api/storage/release-images", {
    method: "POST",
    headers: importOwnerHeaders(importOwner),
    body: JSON.stringify({ keys: remoteKeys }),
  });
}

export async function retainImportImages(keys: string[], importOwner: string) {
  if (keys.length === 0 || isDesktopRuntime()) return { missingKeys: [] as string[], unrecordedKeys: [] as string[] };
  return apiJson<{ missingKeys: string[]; unrecordedKeys?: string[] }>("/api/storage/retain-import-images", {
    method: "POST",
    headers: importOwnerHeaders(importOwner),
    body: JSON.stringify({ keys }),
  });
}

export function trashDocument(docId: string, options: DeleteOptions = {}) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(({ desktopTrashDocument }) =>
      desktopTrashDocument(docId, options),
    );
  }
  return apiJson<{ success: boolean }>(
    `/api/documents/${encodeURIComponent(docId)}`,
    { method: "DELETE" },
  );
}

export function listTrashedDocuments() {
  if (isDesktopRuntime()) {
    return import("./desktop/localMode").then(
      ({ isDesktopLocalModeSelected }) =>
        isDesktopLocalModeSelected()
          ? import("./desktop/offlineStore").then(
              ({ desktopListLocalTrashedDocuments }) =>
                desktopListLocalTrashedDocuments(),
            )
          : apiJson<{ documents: TrashedDocumentSummary[] }>(
              "/api/documents/trash",
            ),
    );
  }
  return apiJson<{ documents: TrashedDocumentSummary[] }>(
    "/api/documents/trash",
  );
}

export function restoreTrashedDocument(docId: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/localMode").then(
      ({ isDesktopLocalModeSelected }) =>
        isDesktopLocalModeSelected()
          ? import("./desktop/offlineStore").then(
              ({ desktopRestoreLocalTrashedDocument }) =>
                desktopRestoreLocalTrashedDocument(docId),
            )
          : apiJson<{ document: Document }>(
              `/api/documents/${encodeURIComponent(docId)}/restore`,
              { method: "POST" },
            ),
    );
  }
  return apiJson<{ document: Document }>(
    `/api/documents/${encodeURIComponent(docId)}/restore`,
    { method: "POST" },
  );
}

export function permanentlyDeleteDocument(docId: string, confirmation: string) {
  if (isDesktopRuntime()) {
    return import("./desktop/offlineStore").then(
      ({ desktopPermanentlyDeleteDocument }) =>
        desktopPermanentlyDeleteDocument(docId, confirmation),
    );
  }
  return apiJson<{ success: boolean }>(
    `/api/documents/${encodeURIComponent(docId)}/permanent`,
    { method: "DELETE", body: JSON.stringify({ confirmation }) },
  );
}

export type OrganizationFolder = { id: string; name: string; parentId: string };
export type OrganizationTimeFolder = OrganizationFolder & { documentCount: number };
export type OrganizationChoice = { docId: string; folderId: string; newFolders: string[]; tags: string[] };
export type OrganizationOrder = { folderId: string; newFolders: string[]; docIds: string[] };
export type OrganizationItem = {
  docId: string; title: string; revision: number; version: number;
  folderId: string; sortOrder?: number; tags: string[]; organizedAt: string | null;
  suggested?: OrganizationChoice; reason: string; appliedVersion?: number;
  needsReview?: boolean; notAnalyzed?: boolean; failureStatus?: number; applySkipped?: boolean; undoSkipped?: boolean;
};
export type DocumentOrganization = {
  id: string; status: "running" | "ready" | "applied" | "undone" | "failed";
  creditsCharged: number; errorCode: string;
  data: { items: OrganizationItem[]; folders: OrganizationFolder[];
    timeFolders?: OrganizationTimeFolder[];
    /** Current document counts (incl. trash) per folder, for emptied-folder cleanup. */
    folderCounts?: Record<string, number>;
    createdFolders: OrganizationFolder[]; completed: number; skipped: number;
    includeOrganized: boolean; providerMode: string; reservedCredits: number; unbilledBatches?: number; stopReason?: "timeout" | "failure_limit" | "failure_ratio" };
};
export function latestDocumentOrganization() {
  return apiJson<{ organization: DocumentOrganization | null; lastApplied: { id: string; appliedAt: string } | null }>("/api/document-organizations/latest");
}
export function getDocumentOrganization(id: string) {
  return apiJson<{ organization: DocumentOrganization }>(`/api/document-organizations/${encodeURIComponent(id)}`);
}
// docIds is the exact set picked in the document tree; previously organized
// documents are included when picked.
export function estimateDocumentOrganization(docIds: string[], excludeDocIds: string[] = []) {
  return apiJson<{ count: number; skipped: number; reservedCredits: number; providerMode: string }>("/api/document-organizations/estimate", {
    method: "POST", body: JSON.stringify({ includeOrganized: true, docIds, excludeDocIds }),
  });
}
export function createDocumentOrganization(requestId: string, docIds: string[], estimate: { providerMode: string; reservedCredits: number }, excludeDocIds: string[] = []) {
  return apiJson<{ organization: DocumentOrganization }>("/api/document-organizations", {
    method: "POST", body: JSON.stringify({ requestId, includeOrganized: true, docIds, providerMode: estimate.providerMode, maxReservedCredits: estimate.reservedCredits, excludeDocIds }),
  });
}
export function applyDocumentOrganizationPreview(id: string, items: OrganizationChoice[], orders: OrganizationOrder[] = []) {
  return apiJson<{ organization: DocumentOrganization }>(`/api/document-organizations/${encodeURIComponent(id)}/apply`, {
    method: "POST", body: JSON.stringify({ items, orders }),
  });
}
export function undoDocumentOrganization(id: string) {
  return apiJson<{ organization: DocumentOrganization }>(`/api/document-organizations/${encodeURIComponent(id)}/undo`, { method: "POST" });
}

export type AdminLLMSetting = {
  kind: "text" | "image";
  enabled: boolean;
  protocol: "openai" | "anthropic";
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiKeyHint: string;
  thinking: boolean;
  version: number;
  source: "environment" | "admin";
  updatedAt: string | null;
};
export type AdminLLMSettingInput = Pick<AdminLLMSetting, "enabled" | "protocol" | "baseUrl" | "model" | "thinking" | "version"> & { apiKey?: string };
export const ADMIN_LLM_SETTINGS_QUERY_KEY = ["admin-llm-settings"] as const;
export function getAdminLLMSettings(signal?: AbortSignal) {
  return apiJson<{ settings: AdminLLMSetting[] }>("/api/admin/llm/settings", { signal });
}
export function updateAdminLLMSetting(kind: AdminLLMSetting["kind"], input: AdminLLMSettingInput) {
  return apiJson<{ setting: AdminLLMSetting }>(`/api/admin/llm/settings/${kind}`, { method: "PUT", body: JSON.stringify(input) });
}
