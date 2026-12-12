package server

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/stripe/stripe-go/v82"

	"koinote/backend/internal/config"
	"koinote/backend/internal/httpx"
	"koinote/backend/internal/model"
)

type App struct {
	agentGPTTestExternalID  string // Set only by live integration fixtures.
	agentObjectStore        agentRepositoryObjectStore
	agentRepositorySyncMu   sync.Mutex
	agentRepositorySyncs    map[agentRepositoryRefreshKey]*agentRepositoryRefresh
	githubHTTPClient        *http.Client
	githubImportOnce        sync.Once
	githubImportSlots       chan struct{}
	mcpSchemaCache          mcp.SchemaCache
	cfg                     config.Config
	db                      *pgxpool.Pool
	emailSender             verificationEmailSender
	turnstileHTTPClient     *http.Client
	limiter                 *rateLimiter
	limiterOnce             sync.Once
	shareReadOnce           sync.Once
	shareReadSlots          chan struct{}
	documentCreateOnce      sync.Once
	documentCreateSlots     chan struct{}
	stripeCheckout          stripeCheckoutSessionClient
	paymentNotifier         paymentNotifier
	siteAnalytics           siteAnalyticsClient
	adminOverview           adminOverviewCache
	homeStats               homeStatsCache
	productActivity         activityTracker
	clientActivity          clientActivityTracker
	announcementTranslator  announcementTranslator
	agentLLMHTTPClient      *http.Client
	wechatAPIHTTPClient     *http.Client
	wechatImageHTTPClient   *http.Client
	wechatCoverHTTPClient   *http.Client
	zhihuAPIHTTPClient      *http.Client
	zhihuAPIBaseURL         string
	xAPIHTTPClient          *http.Client
	xImageHTTPClient        *http.Client
	xTrustedImageHTTPClient *http.Client
	xOAuth2HTTPClient       *http.Client
	mediaHTTPClient         *http.Client
	feishuDocsHTTPClient    *http.Client
	feishuAccountSlots      chan struct{}
	feishuRequestMu         sync.Mutex
	feishuNextRequest       time.Time
	wechatTokenMu           sync.Mutex
	wechatTokens            map[string]wechatAccessToken
	wechatTokenRefreshes    map[wechatTokenRefreshKey]*wechatTokenRefresh
	xOAuth2TokenMu          sync.Mutex
	xOAuth2Refreshes        map[int]*xOAuth2Refresh
	serverStatus            *serverStatusMonitor
	serverStatusOnce        sync.Once
	writingWake             chan struct{}
}

func New(cfg config.Config, db *pgxpool.Pool) *App {
	app := &App{
		cfg:                     cfg,
		db:                      db,
		emailSender:             newWorkerVerificationEmailSender(cfg),
		limiter:                 newRateLimiter(),
		paymentNotifier:         newPaymentNotifier(cfg),
		siteAnalytics:           newCloudflareAnalyticsClient(cfg),
		announcementTranslator:  newAnnouncementTranslator(cfg),
		wechatAPIHTTPClient:     newWechatAPIHTTPClient(cfg.WechatAPIProxyURL),
		wechatImageHTTPClient:   newSafeLLMHTTPClient(),
		zhihuAPIHTTPClient:      newZhihuAPIHTTPClient(),
		zhihuAPIBaseURL:         zhihuOpenAPIBaseURL,
		xAPIHTTPClient:          newXAPIHTTPClient(),
		xImageHTTPClient:        newSafeLLMHTTPClient(),
		xTrustedImageHTTPClient: newTrustedXImageHTTPClient(),
		xOAuth2HTTPClient:       newXAPIHTTPClient(),
		mediaHTTPClient:         newSafeLLMHTTPClient(),
		feishuDocsHTTPClient:    newFeishuDocsHTTPClient(),
		feishuAccountSlots:      make(chan struct{}, feishuAccountConcurrency),
		writingWake:             make(chan struct{}, 1), // before any task POST can notify
		wechatTokens:            make(map[string]wechatAccessToken),
		wechatTokenRefreshes:    make(map[wechatTokenRefreshKey]*wechatTokenRefresh),
		xOAuth2Refreshes:        make(map[int]*xOAuth2Refresh),
		serverStatus: newServerStatusMonitor(
			cfg.HostMetricsProcPath,
			cfg.HostMetricsFilesystemPath,
		),
	}
	if cfg.IsProduction() || cfg.AgentRepositoryStorage == "r2" {
		app.agentObjectStore = &workerAgentRepositoryObjects{baseURL: cfg.WorkerURL, token: cfg.InternalToken,
			client: &http.Client{Timeout: 45 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	}
	if cfg.StripeClientEnabled() {
		app.stripeCheckout = stripe.NewClient(cfg.StripeSecretKey).V1CheckoutSessions
	}
	return app
}

// rateLimit 惰性取限流器。测试里直接构造 App{} 时 limiter 为 nil，
// 这里兜住，避免走到限流路径就 panic。
func (a *App) rateLimit() *rateLimiter {
	a.limiterOnce.Do(func() {
		if a.limiter == nil {
			a.limiter = newRateLimiter()
		}
	})
	return a.limiter
}

// Routes 注册所有路由并套上 CORS 中间件。
func (a *App) Routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", a.health)
	mux.HandleFunc("GET /api/public/home-stats", a.publicHomeStats)
	mux.HandleFunc("/api/metrics/", a.metrics)
	mux.HandleFunc("GET /api/auth/turnstile", a.authTurnstileConfig)
	mux.HandleFunc("POST /api/auth/register", a.authRegister)
	mux.HandleFunc("POST /api/auth/verification-code", a.authVerificationCode)
	mux.HandleFunc("POST /api/auth/verify-email", a.authVerifyEmail)
	mux.HandleFunc("POST /api/auth/password-reset-code", a.authPasswordResetCode)
	mux.HandleFunc("POST /api/auth/password-reset", a.authPasswordReset)
	mux.HandleFunc("POST /api/auth/password", a.authPasswordChange)
	mux.HandleFunc("POST /api/auth/sessions/invalidate", a.authSessionsInvalidate)
	mux.HandleFunc("POST /api/auth/login", a.authLogin)
	mux.HandleFunc("POST /api/auth/logout", a.authLogout)
	mux.HandleFunc("GET /api/auth/session", a.authSession)
	mux.HandleFunc("GET /api/auth/oauth/{provider}/start", a.oauthStart)
	mux.HandleFunc("GET /api/auth/oauth/{provider}/callback", a.oauthCallback)
	mux.HandleFunc("POST /api/auth/desktop/authorize", a.desktopAuthorize)
	mux.HandleFunc("POST /api/auth/desktop/token", a.desktopToken)
	mux.HandleFunc("POST /api/auth/desktop/revoke", a.desktopRevoke)
	mux.HandleFunc("DELETE /api/account", a.accountDelete)
	mux.HandleFunc("GET /api/media/settings", a.mediaPlatformSettingsGet)
	mux.HandleFunc("PUT /api/media/settings", a.mediaPlatformSettingsPut)
	mux.HandleFunc("POST /api/media/custom-platforms", a.customMediaPlatformCreate)
	mux.HandleFunc("PUT /api/media/custom-platforms/{platformId}", a.customMediaPlatformUpdate)
	mux.HandleFunc("DELETE /api/media/custom-platforms/{platformId}", a.customMediaPlatformDelete)

	mux.HandleFunc("GET /api/billing/status", a.billingStatus)
	mux.HandleFunc("GET /api/billing/pricing", a.billingPricing)
	mux.HandleFunc("POST /api/billing/checkout", a.billingCheckout)
	mux.HandleFunc("POST /api/billing/checkout/confirm", a.billingCheckoutConfirm)
	mux.HandleFunc("POST /api/billing/webhook", a.billingWebhook)
	mux.HandleFunc("POST /api/feedback", a.feedbackCreate)
	mux.HandleFunc("GET /api/admin/stats", a.adminStats)
	mux.HandleFunc("GET /api/admin/llm/settings", a.adminLLMSettingsGet)
	mux.HandleFunc("PUT /api/admin/llm/settings/{kind}", a.adminLLMSettingsPut)
	mux.HandleFunc("GET /api/admin/server-status", a.adminServerStatus)
	mux.HandleFunc("GET /api/admin/feedback", a.adminFeedbackList)
	mux.HandleFunc("GET /api/admin/agent-repositories", a.agentSystemRepositoriesList)
	mux.HandleFunc("POST /api/admin/agent-repositories/import/github", a.agentSystemGitHubImportPost)
	mux.HandleFunc("GET /api/admin/agent-repositories/{workspaceId}/sharing", a.agentSystemRepositorySharing)
	mux.HandleFunc("PUT /api/admin/agent-repositories/{workspaceId}/sharing", a.agentSystemRepositorySharing)
	mux.HandleFunc("DELETE /api/admin/agent-repositories/{workspaceId}/sharing", a.agentSystemRepositorySharing)
	mux.HandleFunc("GET /api/admin/announcements", a.adminAnnouncementsList)
	mux.HandleFunc("POST /api/admin/announcements", a.adminAnnouncementPublish)
	mux.HandleFunc("DELETE /api/admin/announcements/{announcementId}", a.adminAnnouncementWithdraw)
	mux.HandleFunc("GET /api/announcements/unread", a.announcementsUnread)
	mux.HandleFunc("POST /api/announcements/{announcementId}/read", a.announcementMarkRead)
	mux.HandleFunc("POST /api/analytics/events", a.analyticsEvent)
	mux.HandleFunc("POST /api/analytics/pageviews", a.browserPageview)
	mux.HandleFunc("POST /api/analytics/feature-gates", a.featureGateEvent)
	mux.HandleFunc("GET /api/invitations", a.invitationsOverview)
	mux.HandleFunc("GET /api/mcp/tokens", a.mcpTokensList)
	mux.HandleFunc("POST /api/mcp/tokens", a.mcpTokenCreate)
	mux.HandleFunc("PATCH /api/mcp/tokens/{tokenId}", a.mcpTokenUpdateExpiry)
	mux.HandleFunc("POST /api/mcp/tokens/{tokenId}/reveal", a.mcpTokenReveal)
	mux.HandleFunc("DELETE /api/mcp/tokens/{tokenId}", a.mcpTokenRevoke)
	mux.HandleFunc("GET /api/mcp/activity", a.mcpActivityList)
	mux.HandleFunc("GET /api/agent/channels", a.personalLLMChannelsDisabled)
	mux.HandleFunc("POST /api/agent/channels", a.personalLLMChannelsDisabled)
	mux.HandleFunc("PUT /api/agent/channels/{channelId}", a.personalLLMChannelsDisabled)
	mux.HandleFunc("DELETE /api/agent/channels/{channelId}", a.personalLLMChannelsDisabled)
	mux.HandleFunc("GET /api/agent/settings", a.agentSettingsGet)
	mux.HandleFunc("PUT /api/agent/settings", a.agentSettingsPut)
	mux.HandleFunc("GET /api/agent/github-credential", a.agentGitHubCredentialGet)
	mux.HandleFunc("PUT /api/agent/github-credential", a.agentGitHubCredentialPut)
	mux.HandleFunc("DELETE /api/agent/github-credential", a.agentGitHubCredentialDelete)
	mux.HandleFunc("POST /api/agent/workspaces/import/github", a.agentGitHubImportPost)
	mux.HandleFunc("GET /api/agent/repositories", a.publicAgentRepositoriesList)
	// Literal segment outranks {workspaceId} in ServeMux, so this never reaches the ID handler
	mux.HandleFunc("GET /api/agent/repositories/sitemap", a.publicAgentRepositorySitemap)
	mux.HandleFunc("GET /api/agent/repositories/{workspaceId}", a.publicAgentRepositoryGet)
	mux.HandleFunc("GET /api/agent/repositories/{workspaceId}/files/{fileId}", a.publicAgentRepositoryFileGet)
	mux.HandleFunc("POST /api/agent/repositories/{workspaceId}/fork", a.publicAgentRepositoryFork)
	mux.HandleFunc("PUT /api/agent/repositories/{workspaceId}/star", a.publicAgentRepositoryStar)
	mux.HandleFunc("DELETE /api/agent/repositories/{workspaceId}/star", a.publicAgentRepositoryStar)
	mux.HandleFunc("POST /api/agent/repositories/{workspaceId}/clone", a.publicAgentRepositoryClone)
	mux.HandleFunc("POST /api/agent/repositories/{workspaceId}/sync", a.publicAgentRepositorySync)
	mux.HandleFunc("GET /api/agent/workspaces/{workspaceId}/sharing", a.agentRepositorySharing)
	mux.HandleFunc("PUT /api/agent/workspaces/{workspaceId}/sharing", a.agentRepositorySharing)
	mux.HandleFunc("DELETE /api/agent/workspaces/{workspaceId}/sharing", a.agentRepositorySharing)
	mux.HandleFunc("GET /api/agent/workspace/settings", a.agentWorkspaceSettingsGet)
	mux.HandleFunc("GET /api/agent/workspace/storage", a.agentWorkspaceStorageGet)
	mux.HandleFunc("PUT /api/agent/workspace/storage", a.agentWorkspaceStoragePut)
	mux.HandleFunc("PUT /api/agent/workspace/settings", a.agentWorkspaceSettingsPut)
	mux.HandleFunc("GET /api/agent/workspaces", a.agentWorkspacesList)
	mux.HandleFunc("POST /api/agent/workspaces", a.agentWorkspaceCreate)
	mux.HandleFunc("GET /api/agent/workspaces/{workspaceId}", a.agentWorkspaceGet)
	mux.HandleFunc("GET /api/agent/workspaces/{workspaceId}/commits", a.agentWorkspaceCommitsList)
	mux.HandleFunc("GET /api/agent/workspaces/{workspaceId}/commits/{revision}", a.agentWorkspaceCommitGet)
	mux.HandleFunc("GET /api/agent/workspaces/{workspaceId}/commits/{revision}/file", a.agentWorkspaceCommitFileGet)
	mux.HandleFunc("POST /api/agent/workspaces/{workspaceId}/commits/{revision}/restore", a.agentWorkspaceCommitRestore)
	mux.HandleFunc("PUT /api/agent/workspaces/{workspaceId}", a.agentWorkspacePut)
	mux.HandleFunc("PATCH /api/agent/workspaces/{workspaceId}", a.agentWorkspacePatch)
	mux.HandleFunc("PUT /api/agent/workspaces/{workspaceId}/metadata", a.agentWorkspaceManage)
	mux.HandleFunc("DELETE /api/agent/workspaces/{workspaceId}", a.agentWorkspaceManage)
	mux.HandleFunc("GET /api/agent/workspace", a.agentWorkspaceGet)
	mux.HandleFunc("PUT /api/agent/workspace", a.agentWorkspacePut)
	mux.HandleFunc("PATCH /api/agent/workspace", a.agentWorkspacePatch)
	mux.HandleFunc("GET /api/agent/workspace/prompt", a.agentWorkspacePromptGet)
	mux.HandleFunc("GET /api/agent/workspace/files/{fileId}", a.agentWorkspaceFileGet)
	mux.HandleFunc("GET /api/agent/credits", a.agentCreditsGet)
	mux.HandleFunc("POST /api/agent/credits/checkout", a.agentCreditsCheckout)
	mux.HandleFunc("POST /api/agent/credits/checkout/confirm", a.agentCreditsCheckoutConfirm)
	mux.HandleFunc("GET /api/documents/{docId}/wechat-geo-summary", a.wechatGeoSummaryGet)
	mux.HandleFunc("PUT /api/documents/{docId}/wechat-geo-summary", a.wechatGeoSummaryUpdate)
	mux.HandleFunc("POST /api/documents/{docId}/wechat-geo-summary/generate", a.wechatGeoSummaryGenerate)
	mux.HandleFunc("GET /api/wechat/account", a.wechatOfficialAccountGet)
	mux.HandleFunc("PUT /api/wechat/account", a.wechatOfficialAccountPut)
	mux.HandleFunc("DELETE /api/wechat/account", a.wechatOfficialAccountDelete)
	mux.HandleFunc("GET /api/wechat/accounts", a.wechatOfficialAccountsList)
	mux.HandleFunc("POST /api/wechat/accounts", a.wechatOfficialAccountCreate)
	mux.HandleFunc("PUT /api/wechat/accounts/{accountId}", a.wechatOfficialAccountUpdate)
	mux.HandleFunc("DELETE /api/wechat/accounts/{accountId}", a.wechatOfficialAccountDeleteByID)
	mux.HandleFunc("PUT /api/wechat/accounts/{accountId}/default", a.wechatOfficialAccountSetDefault)
	mux.HandleFunc("POST /api/wechat/cover/generate", a.wechatCoverGenerate)
	mux.HandleFunc("POST /api/documents/{docId}/wechat-draft", a.wechatDraftCreate)
	mux.HandleFunc("POST /api/documents/{docId}/zhihu/publish", a.zhihuPublish)
	mux.HandleFunc("GET /api/zhihu/account", a.zhihuAccountGet)
	mux.HandleFunc("PUT /api/zhihu/account", a.zhihuAccountPut)
	mux.HandleFunc("DELETE /api/zhihu/account", a.zhihuAccountDelete)
	mux.HandleFunc("POST /api/documents/{docId}/x/publish", a.xPublish)
	mux.HandleFunc("POST /api/documents/{docId}/media/{platformId}/publish", a.customMediaPlatformPublish)
	mux.HandleFunc("GET /api/x/account", a.xAccountGet)
	mux.HandleFunc("PUT /api/x/account", a.xAccountPut)
	mux.HandleFunc("DELETE /api/x/account", a.xAccountDelete)
	mux.HandleFunc("GET /api/x/oauth2/start", a.xOAuth2Start)
	mux.HandleFunc("GET /api/x/oauth2/desktop-start", a.xOAuth2DesktopStart)
	mux.HandleFunc("GET /api/x/oauth2/callback", a.xOAuth2Callback)
	mux.HandleFunc("DELETE /api/x/oauth2/account", a.xOAuth2AccountDelete)
	mux.HandleFunc("GET /api/feishu/oauth/start", a.feishuOAuthStart)
	mux.HandleFunc("GET /api/feishu/oauth/desktop-start", a.feishuOAuthDesktopStart)
	mux.HandleFunc("GET /api/feishu/oauth/callback", a.feishuOAuthCallback)
	mux.HandleFunc("GET /api/feishu/account", a.feishuAccountGet)
	mux.HandleFunc("DELETE /api/feishu/account", a.feishuAccountDelete)
	mux.HandleFunc("POST /api/documents/{docId}/feishu-sync", a.feishuDocumentSync)
	mux.HandleFunc("POST /api/documents/{docId}/agent-reviews", a.retiredAgentReview)
	mux.HandleFunc("GET /api/documents/{docId}/agent-reviews", a.agentReviewsList)
	mux.HandleFunc("POST /api/documents/{docId}/agent-reviews/estimate", a.retiredAgentReview)
	mux.HandleFunc("GET /api/agent/reviews/{reviewId}", a.agentReviewGet)
	mux.HandleFunc("POST /api/agent/reviews/{reviewId}/suggestions/{suggestionId}/apply", a.agentReviewSuggestionApply)
	mux.HandleFunc("POST /api/agent/reviews/{reviewId}/suggestions/{suggestionId}/dismiss", a.agentReviewSuggestionDismiss)
	mux.HandleFunc("POST /api/agent/reviews/{reviewId}/apply-all", a.agentReviewApplyAll)
	mux.HandleFunc("POST /api/agent/reviews/{reviewId}/dismiss", a.agentReviewDismiss)
	mux.HandleFunc("GET /api/settings/document-history", a.documentHistorySettingsGet)
	mux.HandleFunc("PUT /api/settings/document-history", a.documentHistorySettingsPut)
	mux.Handle("/mcp", a.mcpHandler())

	mux.HandleFunc("GET /api/agent/artifacts/{artifactId}", a.agentArtifactDownload)
	mux.HandleFunc("GET /api/agent/publications/{publicationId}", a.agentPublicationGet)
	mux.HandleFunc("POST /api/agent/publications/{publicationId}/{action}", a.agentPublicationAction)
	mux.HandleFunc("GET /api/agent/session-settings", a.agentSettings)
	mux.HandleFunc("PUT /api/agent/session-settings", a.agentSettings)
	mux.HandleFunc("POST /api/documents/{docId}/koi-session", a.articleAgentSession)
	mux.HandleFunc("GET /api/agent/sessions", a.agentSessions)
	mux.HandleFunc("POST /api/agent/sessions", a.agentSessions)
	mux.HandleFunc("GET /api/agent/sessions/{sessionId}", a.agentSessionGet)
	mux.HandleFunc("PUT /api/agent/sessions/{sessionId}", a.agentSessionUpdate)
	mux.HandleFunc("DELETE /api/agent/sessions/{sessionId}", a.agentSessionDelete)
	mux.HandleFunc("GET /api/koi/settings", a.koiSettingsGet)
	mux.HandleFunc("PUT /api/koi/settings", a.koiSettingsPut)
	mux.HandleFunc("GET /api/koi/skills", a.koiSkillsList)
	mux.HandleFunc("PATCH /api/koi/skills/{skillId}", a.koiSkillPatch)
	mux.HandleFunc("POST /api/koi/skills/{skillId}/check-update", a.koiSkillCheckUpdate)
	mux.HandleFunc("POST /api/koi/skill-migration/skip", a.koiMigrationSkip)
	mux.HandleFunc("GET /api/koi/skills/{skillId}", a.koiSkillGet)
	mux.HandleFunc("GET /api/koi/skills/{skillId}/files/{fileId}", a.koiSkillFileGet)
	mux.HandleFunc("DELETE /api/koi/skills/{skillId}", a.koiSkillDelete)
	mux.HandleFunc("POST /api/koi/skill-imports", a.koiImportCreate)
	mux.HandleFunc("GET /api/koi/skill-imports/{importId}", a.koiImportGet)
	mux.HandleFunc("DELETE /api/koi/skill-imports/{importId}", a.koiImportDelete)
	mux.HandleFunc("PUT /api/koi/skill-imports/{importId}/files", a.koiImportFilePut)
	mux.HandleFunc("POST /api/koi/skill-imports/{importId}/analyze", a.koiImportAnalyze)
	mux.HandleFunc("POST /api/koi/skill-imports/{importId}/confirm", a.koiImportConfirm)
	mux.HandleFunc("POST /api/agent/sessions/{sessionId}/tasks", a.agentTaskCreate)
	mux.HandleFunc("POST /api/agent/operations/{operationId}/{action}", a.agentOperationAction)
	mux.HandleFunc("POST /api/agent/tasks/{taskId}/operations/{action}", a.agentOperationBatchAction)
	mux.HandleFunc("GET /api/writing-agent/config", a.writingConfig)
	mux.HandleFunc("GET /api/writing-agent/tasks", a.writingTasksList)
	mux.HandleFunc("POST /api/writing-agent/tasks", a.writingTaskCreate)
	mux.HandleFunc("GET /api/writing-agent/tasks/{taskId}", a.writingTaskGet)
	mux.HandleFunc("POST /api/writing-agent/tasks/{taskId}/cancel", a.writingTaskCancel)
	mux.HandleFunc("POST /api/writing-agent/tasks/{taskId}/apply", a.writingTaskApply)
	mux.Handle("/api/writing-agent/mcp/{taskId}", a.writingMCP())
	mux.HandleFunc("POST /api/writing-agent/callback/{taskId}", a.writingWebhook)

	mux.HandleFunc("GET /api/document-organizations/latest", a.documentOrganizationLatest)
	mux.HandleFunc("GET /api/document-organizations/{organizationId}", a.documentOrganizationGet)
	mux.HandleFunc("POST /api/document-organizations/estimate", a.documentOrganizationEstimate)
	mux.HandleFunc("POST /api/document-organizations", a.documentOrganizationCreate)
	mux.HandleFunc("POST /api/document-organizations/{organizationId}/apply", a.documentOrganizationApply)
	mux.HandleFunc("POST /api/document-organizations/{organizationId}/undo", a.documentOrganizationUndo)

	mux.HandleFunc("GET /api/folders", a.foldersList)
	mux.HandleFunc("POST /api/folders", a.folderCreate)
	mux.HandleFunc("PUT /api/folders/{folderId}", a.folderRename)
	mux.HandleFunc("DELETE /api/folders/{folderId}", a.folderDelete)
	mux.HandleFunc("DELETE /api/folders/{folderId}/empty", a.folderDeleteEmptyOrganizer)
	mux.HandleFunc("PUT /api/folders/{folderId}/parent", a.folderMove)
	mux.HandleFunc("PUT /api/documents/{docId}/folder", a.documentMove)
	mux.HandleFunc("POST /api/tree/move", a.treeBatchMove)
	mux.HandleFunc("POST /api/tree/delete", a.treeBatchDelete)
	mux.HandleFunc("PUT /api/documents/{docId}/order", a.documentOrder)

	mux.HandleFunc("GET /api/editor/tabs", a.editorTabsGet)
	mux.HandleFunc("PUT /api/editor/tabs", a.editorTabsPut)

	// 图片存储配额。
	//
	// /api/storage/usage 而不是 /api/images/usage：Worker 把 /api/images/<key> 当作
	// 取图处理，"usage" 会被它当成一个 key 截走，永远到不了这里。
	mux.HandleFunc("GET /api/storage/usage", a.storageUsage)
	mux.HandleFunc("POST /api/storage/release-images", a.imageReleaseUnused)
	mux.HandleFunc("POST /api/storage/retain-import-images", a.imageRetainImport)
	mux.HandleFunc("GET /api/config-snapshots", a.configSnapshotsList)
	mux.HandleFunc("POST /api/config-snapshots/{snapshotId}/agent-sync", a.configSyncCreate)
	mux.HandleFunc("DELETE /api/config-snapshots/{snapshotId}/agent-sync", a.configSyncRevoke)
	mux.Handle("/api/config-sync/mcp", a.configSyncMCPHandler())
	mux.HandleFunc("GET /api/config-sync/envelope", a.configSyncDownload)
	mux.HandleFunc("POST /api/config-snapshots", a.configSnapshotCreate)
	mux.HandleFunc("GET /api/config-snapshots/{snapshotId}", a.configSnapshotGet)
	mux.HandleFunc("PUT /api/config-snapshots/{snapshotId}", a.configSnapshotUpdate)
	mux.HandleFunc("DELETE /api/config-snapshots/{snapshotId}", a.configSnapshotDelete)
	// Worker 写完 R2 来报账。鉴权走内部令牌 + X-Auth-User-Id（见 authUserIDFromRequest）
	mux.HandleFunc("POST /api/images/record", a.imageRecord)
	mux.HandleFunc("POST /api/images/admit", a.imageAdmit)
	mux.HandleFunc("POST /api/images/rollback", a.imageRollback)

	mux.HandleFunc("GET /api/documents", a.documentsList)
	mux.HandleFunc("GET /api/documents/search", a.documentsSearch)
	mux.HandleFunc("POST /api/documents", a.documentCreate)
	mux.HandleFunc("GET /api/documents/trash", a.documentsTrashList)
	mux.HandleFunc("POST /api/documents/{docId}/restore", a.documentRestore)
	mux.HandleFunc("DELETE /api/documents/{docId}/permanent", a.documentPurge)
	mux.HandleFunc("GET /api/documents/{docId}", a.documentGet)
	mux.HandleFunc("PUT /api/documents/{docId}", a.documentUpdate)
	mux.HandleFunc("DELETE /api/documents/{docId}", a.documentDelete)
	mux.HandleFunc("GET /api/documents/{docId}/versions", a.documentVersionsList)
	mux.HandleFunc("GET /api/documents/{docId}/versions/{revision}", a.documentVersionGet)
	mux.HandleFunc("POST /api/documents/{docId}/versions/{revision}/restore", a.documentVersionRestore)

	// 分享设置限本人文档，公开读取使用 token，应用内复制需已验证会话。
	mux.HandleFunc("POST /api/documents/{docId}/share", a.shareCreate)
	mux.HandleFunc("DELETE /api/documents/{docId}/share", a.shareRevoke)
	mux.HandleFunc("GET /api/share/{token}", a.shareGet)
	mux.HandleFunc("POST /api/share/{token}/verify", a.shareVerify)
	mux.HandleFunc("GET /api/share/{token}/meta", a.shareMeta)
	mux.HandleFunc("GET /api/share/{token}/copy-permission", a.shareCopyPermission)

	return a.withCORS(mux)
}

func (a *App) serverStatusMonitor() *serverStatusMonitor {
	a.serverStatusOnce.Do(func() {
		if a.serverStatus == nil {
			a.serverStatus = newServerStatusMonitor(
				a.cfg.HostMetricsProcPath,
				a.cfg.HostMetricsFilesystemPath,
			)
		}
	})
	return a.serverStatus
}

func (a *App) health(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// withCORS 允许白名单来源携带 cookie 的跨域请求（dev 下 Vite:5273 直连后端时需要）。
func (a *App) withCORS(next http.Handler) http.Handler {
	allowed := make(map[string]bool, len(a.cfg.AllowedOrigins))
	for _, o := range a.cfg.AllowedOrigins {
		allowed[o] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && allowed[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, "+repositoryLinksHeader+", "+agentCoversHeader+", "+agentCoverApplyHeader+", "+agentPublishingHeader+", "+agentGeoHeader)
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// ---------- 用户查询 ----------

func (a *App) getUserByAuthUserID(ctx context.Context, authUserID string) (model.User, error) {
	return queryUserByAuthUserID(ctx, a.db, authUserID)
}

func queryUserByAuthUserID(ctx context.Context, query interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}, authUserID string) (model.User, error) {
	var u model.User
	err := query.QueryRow(ctx, `
		SELECT id, auth_user_id, email, username, nickname, avatar_url,
		       is_verified, is_admin, password_hash IS NOT NULL, session_version,
		       membership_tier, membership_granted_at,
		       bonus_storage_bytes, stripe_customer_id, created_at, updated_at
		FROM users WHERE auth_user_id = $1 LIMIT 1
	`, authUserID).Scan(
		&u.ID, &u.AuthUserID, &u.Email, &u.Username, &u.Nickname, &u.AvatarURL,
		&u.IsVerified, &u.IsAdmin, &u.HasPassword, &u.SessionVersion,
		&u.MembershipTier, &u.MembershipGrantedAt,
		&u.BonusStorageBytes, &u.StripeCustomerID, &u.CreatedAt, &u.UpdatedAt,
	)
	return u, err
}

type loginRecord struct {
	AuthUserID   string
	Email        string
	PasswordHash string
	IsVerified   bool
}

func (a *App) passwordLoginRecord(ctx context.Context, identifier string) (loginRecord, bool, error) {
	var rec loginRecord
	err := a.db.QueryRow(ctx, `
		SELECT auth_user_id, email, coalesce(password_hash, ''), is_verified
		FROM users
		WHERE lower(email) = lower($1) OR lower(username) = lower($1)
		LIMIT 1
	`, identifier).Scan(&rec.AuthUserID, &rec.Email, &rec.PasswordHash, &rec.IsVerified)
	if errors.Is(err, pgx.ErrNoRows) {
		return loginRecord{}, false, nil
	}
	if err != nil {
		return loginRecord{}, false, err
	}
	return rec, true, nil
}

func (a *App) emailOrUsernameExists(ctx context.Context, email, username string) (bool, error) {
	var exists bool
	err := a.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM users
			WHERE lower(email) = lower($1)
			   OR (username IS NOT NULL AND lower(username) = lower($2))
		)
	`, email, username).Scan(&exists)
	return exists, err
}

type authUserRecord struct {
	ID         int
	AuthUserID string
	IsVerified bool
}

// authUserByEmail 按邮箱（大小写不敏感）查用户，供 OAuth 账号合并使用。
func (a *App) authUserByEmail(ctx context.Context, email string) (authUserRecord, bool, error) {
	var rec authUserRecord
	err := a.db.QueryRow(ctx, `
		SELECT id, auth_user_id, is_verified FROM users
		WHERE lower(email) = lower($1) LIMIT 1
	`, email).Scan(&rec.ID, &rec.AuthUserID, &rec.IsVerified)
	if errors.Is(err, pgx.ErrNoRows) {
		return authUserRecord{}, false, nil
	}
	if err != nil {
		return authUserRecord{}, false, err
	}
	return rec, true, nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}
