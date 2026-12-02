package config

import (
	"fmt"
	"log"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// Config 保存后端运行所需的环境配置。
type Config struct {
	Port             string
	DatabaseURL      string
	MetricsReadToken string // Dedicated read-only metrics credential; empty disables access.
	InternalToken    string // Worker 与后端双向调用使用的内部鉴权令牌
	SessionSecret    string // session HMAC 签名密钥，不允许回退到其他凭据
	// MCPTokenEncryptionKey 用于加密需要再次展示的 MCP 个人访问令牌。
	// 生产环境必须独立配置；开发环境可回退到 SessionSecret，方便本地启动。
	MCPTokenEncryptionKey string
	// LLMCredentialEncryptionKey 用于加密后台模型渠道及历史个人渠道 API Key，不能与
	// 会话、MCP token 或第三方服务密钥复用。
	LLMCredentialEncryptionKey         string
	CustomMediaCredentialEncryptionKey string
	// WechatCredentialEncryptionKey 只用于加密用户绑定的微信公众号 AppSecret。
	// 各环境都必须显式配置，不能回退或复用 SessionSecret。
	WechatCredentialEncryptionKey string
	// ZhihuCredentialEncryptionKey 只用于加密用户绑定的知乎 OpenAPI AppSecret。
	// 生产环境必须独立配置；开发环境可回退到 SessionSecret，方便本地测试。
	ZhihuCredentialEncryptionKey string
	// XCredentialEncryptionKey 只用于加密用户绑定的 X API 凭证。
	// 生产环境必须独立配置；开发环境可回退到 SessionSecret，方便本地测试。
	XCredentialEncryptionKey      string
	FeishuClientID                string
	FeishuClientSecret            string
	FeishuCredentialEncryptionKey string
	// X OAuth 2.0 应用凭证只用于服务端授权码交换，不能下发给 SPA 或桌面客户端。
	XOAuth2ClientID     string
	XOAuth2ClientSecret string
	NodeEnv             string // "production" | "development"
	AutoMigrate         bool
	MigrationsDir       string
	AllowedOrigins      []string

	// DotEnvPath 记录实际加载的 .env 绝对路径，空表示没找到（如容器内）。仅用于启动日志。
	DotEnvPath string

	// WorkerURL 是 Cloudflare Worker 的基址。后端调它删除 R2 对象，并通过
	// Email binding 发送注册验证码。空表示图片回收不启动、验证码发信返回 503。
	WorkerURL string
	// Production repository content is stored in R2; database mode is development-only.
	AgentRepositoryStorage string
	// Folder Skill management is staged independently of the task runtime.
	// Empty means closed; values are comma-separated auth user IDs.
	KoiSkillTestAccounts []string

	// ImageQuotaBytes 是每用户的图床上限，来自 IMAGE_QUOTA_MB。
	//
	// 放环境变量而不是代码常量：这是运营旋钮，改它不该要重新编译，dev、自部署、
	// 生产也本该能给不同的值。
	ImageQuotaBytes int64
	// DocumentCountLimit includes trash: empty documents still occupy database rows and indexes.
	DocumentCountLimit int
	FolderCountLimit   int

	// OAuth：用于拼回调地址的对外基址，及各 provider 的凭证
	AppURL            string
	GoogleOAuthID     string
	GoogleOAuthSecret string
	GitHubOAuthID     string
	GitHubOAuthSecret string

	// 邮箱验证码由后端生成并写入 Postgres，再调用 Worker 的 Email binding 发出。
	// 开发环境可回退复用 SessionSecret；生产环境由 main.go 强制要求独立配置。
	EmailVerificationSecret string
	EnableMockEmail         bool
	TurnstileSiteKey        string
	TurnstileSecretKey      string

	// Stripe Checkout：Secret/Webhook 由会员和 Credits 商品共用；两个 Product
	// 可分别留空以关闭对应购买入口。
	StripeSecretKey         string
	StripeWebhookSecret     string
	StripeLifetimeProductID string
	StripeCreditsProductID  string

	// AI 优化的环境默认模型。四项齐全时启用；后台保存的全局渠道优先于此配置。
	AgentLLMProtocol       string
	AgentLLMBaseURL        string
	AgentLLMAPIKey         string
	AgentLLMModel          string
	AgentLLMThinking       bool
	AgentGPTBaseURL        string
	AgentGPTAPIKey         string
	AgentGPTSigningSecret  string
	AgentGPTSignRequests   bool
	AgentGPTAppID          string
	AgentGPTUserNamespace  string
	AgentGPTPublicURL      string
	AgentGPTModel          string
	AgentGPTModelTimeoutMS int

	// 微信公众号封面生成使用 OpenAI-compatible Images API。三项齐全时启用，
	// API Key 只留在后端，绝不下发给桌面客户端。
	WechatCoverImageBaseURL string
	WechatCoverImageAPIKey  string
	WechatCoverImageModel   string
	// WechatAPIProxyURL 是可选的 HTTP(S) CONNECT 代理。公网直连中转机须使用
	// HTTPS；微信 API 的 TLS 仍由本后端端到端终止。
	WechatAPIProxyURL string

	// 飞书付款通知沿用 Kimiseek 的机器人配置名。两项同时配置才启用；
	// 生产环境只配置一项时拒绝启动，避免付款后静默漏通知。
	BotWebhook       string
	BotWebhookSecret string

	// Admin 流量面板通过 Cloudflare GraphQL Analytics API 读取边缘 UV/PV。
	// Token 应只授予目标 Zone 的 Analytics Read 权限；缺失时业务统计仍可用。
	CloudflareZoneID         string
	CloudflareAnalyticsToken string
	CloudflareAnalyticsHost  string
	TimeZone                 string

	// 站内提醒翻译使用兼容 Anthropic Messages 的中转接口。密钥只在后端使用，
	// 不得下发给 Worker 或 SPA。三项齐全时管理员才能发布手动提醒。
	AnnouncementLLMBaseURL string
	AnnouncementLLMAPIKey  string
	AnnouncementLLMModel   string
	// 构建阶段从四语 Changelog 生成的版本提醒。文件不存在时只跳过自动导入，
	// 不影响手动提醒和服务启动。
	ReleaseAnnouncementPath string

	// Admin 服务器监控从只读的 proc 文件和文件系统探针读取宿主机指标。
	// 生产容器通过 compose 把所需文件单独挂载到这两个路径；本机 Linux
	// 开发默认直接读取 /proc 和 /。
	HostMetricsProcPath       string
	HostMetricsFilesystemPath string
}

// dotenvCandidates 是相对工作目录向上查找 .env 的顺序。
// 裸跑 `go run ./cmd/server` 时 cwd 是 backend/，.env 在上一级；
// 在仓库根跑时就是 ./.env。容器里没有 .env，全部落空也不算错。
var dotenvCandidates = []string{".env", "../.env", "../../.env"}

// loadDotEnv 加载第一个找到的 .env 文件。
// 用 godotenv.Load（非 Overload）：真实环境变量优先级更高，
// 所以 docker-compose 注入的值不会被文件里的旧值覆盖。
func loadDotEnv() string {
	for _, candidate := range dotenvCandidates {
		if _, err := os.Stat(candidate); err != nil {
			continue
		}
		if err := godotenv.Load(candidate); err != nil {
			continue
		}
		abs, err := filepath.Abs(candidate)
		if err != nil {
			return candidate
		}
		return abs
	}
	return ""
}

func Load() Config {
	dotEnvPath := loadDotEnv()

	nodeEnv := getenv("NODE_ENV", "development")
	cfg := Config{
		DotEnvPath:            dotEnvPath,
		Port:                  getenv("PORT", "8080"),
		DatabaseURL:           getenv("DATABASE_URL", "postgres://koinote:koinote@localhost:5432/koinote?sslmode=disable"),
		InternalToken:         os.Getenv("BACKEND_INTERNAL_TOKEN"),
		MetricsReadToken:      strings.TrimSpace(os.Getenv("METRICS_READ_TOKEN")),
		SessionSecret:         os.Getenv("SESSION_SECRET"),
		MCPTokenEncryptionKey: strings.TrimSpace(os.Getenv("MCP_TOKEN_ENCRYPTION_KEY")),
		LLMCredentialEncryptionKey: strings.TrimSpace(
			os.Getenv("LLM_CREDENTIAL_ENCRYPTION_KEY"),
		),
		CustomMediaCredentialEncryptionKey: strings.TrimSpace(
			os.Getenv("CUSTOM_MEDIA_CREDENTIAL_ENCRYPTION_KEY"),
		),
		WechatCredentialEncryptionKey: strings.TrimSpace(
			os.Getenv("WECHAT_CREDENTIAL_ENCRYPTION_KEY"),
		),
		ZhihuCredentialEncryptionKey: strings.TrimSpace(
			os.Getenv("ZHIHU_CREDENTIAL_ENCRYPTION_KEY"),
		),
		XCredentialEncryptionKey: strings.TrimSpace(
			os.Getenv("X_CREDENTIAL_ENCRYPTION_KEY"),
		),
		FeishuClientID:                strings.TrimSpace(os.Getenv("FEISHU_CLIENT_ID")),
		FeishuClientSecret:            strings.TrimSpace(os.Getenv("FEISHU_CLIENT_SECRET")),
		FeishuCredentialEncryptionKey: strings.TrimSpace(os.Getenv("FEISHU_CREDENTIAL_ENCRYPTION_KEY")),
		XOAuth2ClientID:               strings.TrimSpace(os.Getenv("X_OAUTH2_CLIENT_ID")),
		XOAuth2ClientSecret:           strings.TrimSpace(os.Getenv("X_OAUTH2_CLIENT_SECRET")),
		NodeEnv:                       nodeEnv,
		AutoMigrate:                   getenv("AUTO_MIGRATE", "true") == "true",
		MigrationsDir:                 getenv("MIGRATIONS_DIR", "migrations"),
		WorkerURL:                     strings.TrimRight(os.Getenv("WORKER_URL"), "/"),
		AgentRepositoryStorage:        strings.ToLower(strings.TrimSpace(getenv("AGENT_REPOSITORY_STORAGE", "r2"))),
		KoiSkillTestAccounts:          strings.Split(os.Getenv("KOI_SKILL_TEST_ACCOUNTS"), ","),

		ImageQuotaBytes:    imageQuotaBytes(),
		DocumentCountLimit: documentCountLimit(),
		FolderCountLimit:   folderCountLimit(),

		// OAuth 回调基址：本地 dev 默认走 Vite dev server（前端同源代理 /api 到后端）。
		// 5273 要与 vite.config.ts 的 DEV_PORT 回落值一致 —— 这两处默认值不一致时，
		// 没设 DEV_PORT 的人会遇到「前端在 5273，而 OAuth 回跳去 5173」，
		// 而 provider 按登记地址回跳打到空端口，报错还查不出来。
		AppURL:            getenv("APP_URL", "http://localhost:5273"),
		GoogleOAuthID:     os.Getenv("GOOGLE_CLIENT_ID"),
		GoogleOAuthSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		GitHubOAuthID:     os.Getenv("GITHUB_CLIENT_ID"),
		GitHubOAuthSecret: os.Getenv("GITHUB_CLIENT_SECRET"),

		EmailVerificationSecret: os.Getenv("EMAIL_VERIFICATION_SECRET"),
		EnableMockEmail:         nodeEnv != "production" && getenv("ENABLE_MOCK_EMAIL", "false") == "true",
		TurnstileSiteKey:        strings.TrimSpace(os.Getenv("TURNSTILE_SITE_KEY")),
		TurnstileSecretKey:      strings.TrimSpace(os.Getenv("TURNSTILE_SECRET_KEY")),

		StripeSecretKey:         strings.TrimSpace(os.Getenv("STRIPE_SECRET_KEY")),
		StripeWebhookSecret:     strings.TrimSpace(os.Getenv("STRIPE_WEBHOOK_SECRET")),
		StripeLifetimeProductID: strings.TrimSpace(os.Getenv("STRIPE_LIFETIME_PRODUCT_ID")),
		StripeCreditsProductID:  strings.TrimSpace(os.Getenv("STRIPE_CREDITS_PRODUCT_ID")),

		AgentLLMProtocol:       strings.ToLower(strings.TrimSpace(os.Getenv("AGENT_LLM_PROTOCOL"))),
		AgentLLMBaseURL:        strings.TrimSpace(os.Getenv("AGENT_LLM_BASE_URL")),
		AgentLLMAPIKey:         strings.TrimSpace(os.Getenv("AGENT_LLM_API_KEY")),
		AgentLLMModel:          strings.TrimSpace(os.Getenv("AGENT_LLM_MODEL")),
		AgentLLMThinking:       strings.EqualFold(strings.TrimSpace(os.Getenv("AGENT_LLM_THINKING")), "true"),
		AgentGPTBaseURL:        strings.TrimRight(getenv("AGENT_GPT_BASE_URL", "https://agent.coderliang.com"), "/"),
		AgentGPTAPIKey:         strings.TrimSpace(os.Getenv("AGENT_GPT_API_KEY")),
		AgentGPTSigningSecret:  strings.TrimSpace(os.Getenv("AGENT_GPT_SIGNING_SECRET")),
		AgentGPTSignRequests:   strings.EqualFold(strings.TrimSpace(os.Getenv("AGENT_GPT_SIGN_REQUESTS")), "true"),
		AgentGPTAppID:          strings.TrimSpace(os.Getenv("AGENT_GPT_APP_ID")),
		AgentGPTUserNamespace:  strings.TrimSpace(getenv("AGENT_GPT_USER_NAMESPACE", "koinote")),
		AgentGPTPublicURL:      strings.TrimRight(os.Getenv("AGENT_GPT_PUBLIC_URL"), "/"),
		AgentGPTModel:          strings.TrimSpace(os.Getenv("AGENT_GPT_MODEL")),
		AgentGPTModelTimeoutMS: agentGPTModelTimeoutMS(),

		WechatCoverImageBaseURL: strings.TrimSpace(os.Getenv("WECHAT_COVER_IMAGE_BASE_URL")),
		WechatCoverImageAPIKey:  strings.TrimSpace(os.Getenv("WECHAT_COVER_IMAGE_API_KEY")),
		WechatCoverImageModel:   strings.TrimSpace(os.Getenv("WECHAT_COVER_IMAGE_MODEL")),
		WechatAPIProxyURL:       strings.TrimSpace(os.Getenv("WECHAT_API_PROXY_URL")),

		BotWebhook:       strings.TrimSpace(os.Getenv("BOT_WEBHOOK")),
		BotWebhookSecret: strings.TrimSpace(os.Getenv("BOT_WEBHOOK_SECRET")),

		CloudflareZoneID:         strings.TrimSpace(os.Getenv("CLOUDFLARE_ZONE_ID")),
		CloudflareAnalyticsToken: strings.TrimSpace(os.Getenv("CLOUDFLARE_ANALYTICS_TOKEN")),
		CloudflareAnalyticsHost:  strings.TrimSpace(os.Getenv("CLOUDFLARE_ANALYTICS_HOST")),
		TimeZone:                 getenv("TZ", "Asia/Shanghai"),

		AnnouncementLLMBaseURL: strings.TrimSpace(os.Getenv("ANNOUNCEMENT_LLM_BASE_URL")),
		AnnouncementLLMAPIKey:  strings.TrimSpace(os.Getenv("ANNOUNCEMENT_LLM_API_KEY")),
		AnnouncementLLMModel:   strings.TrimSpace(os.Getenv("ANNOUNCEMENT_LLM_MODEL")),
		ReleaseAnnouncementPath: strings.TrimSpace(getenv(
			"RELEASE_ANNOUNCEMENT_PATH",
			"release-announcement.json",
		)),
		HostMetricsProcPath:       strings.TrimSpace(getenv("HOST_METRICS_PROC_PATH", "/proc")),
		HostMetricsFilesystemPath: strings.TrimSpace(getenv("HOST_METRICS_FILESYSTEM_PATH", "/")),
	}

	if cfg.CloudflareAnalyticsHost == "" {
		if parsed, err := url.Parse(cfg.AppURL); err == nil {
			cfg.CloudflareAnalyticsHost = parsed.Hostname()
		}
	}

	// 同上：5273 与 vite 的默认端口对齐
	origins := getenv("ALLOWED_ORIGINS", "http://localhost:5273,http://localhost:3000")
	for _, o := range strings.Split(origins, ",") {
		if trimmed := strings.TrimSpace(o); trimmed != "" {
			cfg.AllowedOrigins = append(cfg.AllowedOrigins, trimmed)
		}
	}

	return cfg
}

func (c Config) Addr() string {
	return ":" + c.Port
}

func (c Config) IsProduction() bool {
	return c.NodeEnv == "production"
}

// Database storage is an explicit local-development escape hatch, never a
// fallback after an R2 failure. Invalid production configuration fails at startup.
func (c Config) ValidateAgentRepositoryStorage() error {
	if c.AgentRepositoryStorage == "database" && !c.IsProduction() {
		return nil
	}
	if c.AgentRepositoryStorage != "r2" {
		return fmt.Errorf("AGENT_REPOSITORY_STORAGE must be r2 (database is permitted only outside production)")
	}
	u, err := url.Parse(c.WorkerURL)
	if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && (c.IsProduction() || u.Scheme != "http")) {
		return fmt.Errorf("repository R2 storage requires a valid WORKER_URL (HTTPS in production)")
	}
	if strings.TrimSpace(c.InternalToken) == "" {
		return fmt.Errorf("repository R2 storage requires BACKEND_INTERNAL_TOKEN")
	}
	return nil
}

// StripeEnabled 表示 Checkout 与成功页确认所需的密钥和 Price 已就绪。
// Webhook secret 只在接收 webhook 时需要；本地可先不跑 Stripe CLI。
func (c Config) StripeEnabled() bool {
	return c.StripeSecretKey != "" && c.StripeLifetimeProductID != ""
}

func (c Config) StripeCreditsEnabled() bool {
	return c.StripeSecretKey != "" && c.StripeCreditsProductID != ""
}

func (c Config) StripeClientEnabled() bool {
	return c.StripeEnabled() || c.StripeCreditsEnabled()
}

func (c Config) StripeWebhookEnabled() bool {
	return c.StripeClientEnabled() && c.StripeWebhookSecret != ""
}

func (c Config) AgentLLMEnabled() bool {
	return c.AgentLLMProtocol != "" && c.AgentLLMBaseURL != "" && c.AgentLLMAPIKey != "" && c.AgentLLMModel != ""
}

func (c Config) WechatCoverImageEnabled() bool {
	return c.WechatCoverImageBaseURL != "" && c.WechatCoverImageAPIKey != "" && c.WechatCoverImageModel != ""
}

func (c Config) XOAuth2Enabled() bool {
	return c.XOAuth2ClientID != "" && c.XOAuth2ClientSecret != ""
}

func (c Config) ValidateXOAuth2Config() error {
	configured := 0
	for _, value := range []string{c.XOAuth2ClientID, c.XOAuth2ClientSecret} {
		if value != "" {
			configured++
		}
	}
	if configured == 0 {
		return nil
	}
	if configured != 2 {
		return fmt.Errorf("X_OAUTH2_CLIENT_ID、X_OAUTH2_CLIENT_SECRET 必须同时配置或同时留空")
	}
	if len(c.XOAuth2ClientID) > 512 || len(c.XOAuth2ClientSecret) > 8<<10 {
		return fmt.Errorf("X OAuth 2.0 客户端凭证长度无效")
	}
	return nil
}

func (c Config) ValidateWechatCoverImageConfig() error {
	configured := 0
	for _, value := range []string{c.WechatCoverImageBaseURL, c.WechatCoverImageAPIKey, c.WechatCoverImageModel} {
		if value != "" {
			configured++
		}
	}
	if configured == 0 {
		return nil
	}
	if configured != 3 {
		return fmt.Errorf("WECHAT_COVER_IMAGE_BASE_URL、WECHAT_COVER_IMAGE_API_KEY、WECHAT_COVER_IMAGE_MODEL 必须同时配置或同时留空")
	}
	parsed, err := url.Parse(c.WechatCoverImageBaseURL)
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" || parsed.User != nil ||
		parsed.RawQuery != "" || parsed.Fragment != "" {
		return fmt.Errorf("WECHAT_COVER_IMAGE_BASE_URL 必须是合法的 HTTPS URL")
	}
	return nil
}

func (c Config) ValidateWechatAPIProxyConfig() error {
	rawURL := strings.TrimSpace(c.WechatAPIProxyURL)
	if rawURL == "" {
		return nil
	}
	if len(rawURL) > 2_048 {
		return fmt.Errorf("WECHAT_API_PROXY_URL 必须不超过 2048 字节")
	}
	parsed, err := url.Parse(rawURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" ||
		parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" ||
		(parsed.Path != "" && parsed.Path != "/") {
		return fmt.Errorf("WECHAT_API_PROXY_URL 必须是无路径、无认证信息的 HTTP(S) 代理 URL")
	}
	if parsed.Scheme == "http" {
		address, err := netip.ParseAddr(parsed.Hostname())
		localDockerHost := c.NodeEnv != "production" && strings.EqualFold(parsed.Hostname(), "host.docker.internal")
		if err != nil && !localDockerHost {
			return fmt.Errorf("公网微信代理必须使用 HTTPS；HTTP 代理只允许回环或私网 IP（WireGuard）")
		}
		if err == nil && !address.IsPrivate() && !address.IsLoopback() {
			return fmt.Errorf("公网微信代理必须使用 HTTPS；HTTP 代理只允许回环或私网 IP（WireGuard）")
		}
	}
	return nil
}

// ValidateAgentLLMConfig 验证环境默认模型：全空表示不提供环境回退，部分
// 配置则拒绝启动。后台配置的渠道另行在请求边界做更严格的 SSRF 校验。
func (c Config) ValidateAgentLLMConfig() error {
	configured := 0
	for _, value := range []string{c.AgentLLMProtocol, c.AgentLLMBaseURL, c.AgentLLMAPIKey, c.AgentLLMModel} {
		if value != "" {
			configured++
		}
	}
	if configured == 0 {
		return nil
	}
	if configured != 4 {
		return fmt.Errorf("AGENT_LLM_PROTOCOL、AGENT_LLM_BASE_URL、AGENT_LLM_API_KEY、AGENT_LLM_MODEL 必须同时配置或同时留空")
	}
	if c.AgentLLMProtocol != "openai" && c.AgentLLMProtocol != "anthropic" {
		return fmt.Errorf("AGENT_LLM_PROTOCOL 必须是 openai 或 anthropic")
	}
	parsed, err := url.Parse(c.AgentLLMBaseURL)
	if err != nil || parsed.Host == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" ||
		(parsed.Scheme != "https" && (c.IsProduction() || parsed.Scheme != "http")) {
		return fmt.Errorf("AGENT_LLM_BASE_URL 必须是合法的 HTTPS URL")
	}
	return nil
}

func (c Config) FeishuEnabled() bool {
	if !c.IsProduction() || c.BotWebhook == "" || c.BotWebhookSecret == "" {
		return false
	}
	return validBotWebhook(c.BotWebhook)
}

func (c Config) FeishuDocsEnabled() bool {
	return c.FeishuClientID != "" && c.FeishuClientSecret != "" && c.FeishuCredentialEncryptionKey != ""
}

func (c Config) ValidateFeishuDocsConfig() error {
	configured := 0
	for _, value := range []string{c.FeishuClientID, c.FeishuClientSecret, c.FeishuCredentialEncryptionKey} {
		if value != "" {
			configured++
		}
	}
	if configured == 0 {
		return nil
	}
	if configured != 3 {
		return fmt.Errorf("FEISHU_CLIENT_ID、FEISHU_CLIENT_SECRET、FEISHU_CREDENTIAL_ENCRYPTION_KEY 必须同时配置或同时留空")
	}
	return nil
}

func validBotWebhook(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	return err == nil && parsed.Scheme == "https" && parsed.Host != "" && parsed.User == nil
}

// ValidateStripeConfig 在生产环境拒绝只配置一部分的状态。开发环境允许暂缺 webhook
// secret，靠成功页确认即可本地走通；生产必须有 webhook 兜住用户未回跳的情况。
func (c Config) ValidateStripeConfig() error {
	productsConfigured := c.StripeLifetimeProductID != "" || c.StripeCreditsProductID != ""
	if !productsConfigured && c.StripeSecretKey == "" && c.StripeWebhookSecret == "" {
		return nil
	}
	if productsConfigured && c.StripeSecretKey == "" {
		return fmt.Errorf("配置 Stripe Product 时必须同时设置 STRIPE_SECRET_KEY")
	}
	if c.StripeSecretKey != "" && !productsConfigured {
		return fmt.Errorf("STRIPE_LIFETIME_PRODUCT_ID、STRIPE_CREDITS_PRODUCT_ID 至少配置一个")
	}
	if c.StripeWebhookSecret != "" && c.StripeSecretKey == "" {
		return fmt.Errorf("STRIPE_WEBHOOK_SECRET 不能脱离 STRIPE_SECRET_KEY 单独配置")
	}
	if c.IsProduction() && c.StripeWebhookSecret == "" {
		return fmt.Errorf("生产环境启用 Stripe 时必须设置 STRIPE_WEBHOOK_SECRET")
	}
	return nil
}

// ValidateFeishuConfig 与 Kimiseek 一样只在生产环境发送通知。自部署可以把两项
// 都留空来关闭；若要启用，必须成对配置且只能请求 HTTPS webhook。
func (c Config) ValidateFeishuConfig() error {
	if !c.IsProduction() || (c.BotWebhook == "" && c.BotWebhookSecret == "") {
		return nil
	}
	if c.BotWebhook == "" || c.BotWebhookSecret == "" {
		return fmt.Errorf("BOT_WEBHOOK、BOT_WEBHOOK_SECRET 必须同时配置或同时留空")
	}
	if !validBotWebhook(c.BotWebhook) {
		return fmt.Errorf("BOT_WEBHOOK 必须是合法的 HTTPS URL")
	}
	return nil
}

func (c Config) AnnouncementTranslationEnabled() bool {
	return c.AnnouncementLLMBaseURL != "" && c.AnnouncementLLMAPIKey != "" && c.AnnouncementLLMModel != ""
}

// ValidateAnnouncementLLMConfig 防止“后台显示可发布、点下去才发现少一项”的
// 半配置状态。生产环境还要求 HTTPS，避免 Bearer 密钥经明文链路发送。
func (c Config) ValidateAnnouncementLLMConfig() error {
	configured := 0
	for _, value := range []string{c.AnnouncementLLMBaseURL, c.AnnouncementLLMAPIKey, c.AnnouncementLLMModel} {
		if value != "" {
			configured++
		}
	}
	if configured == 0 {
		return nil
	}
	if configured != 3 {
		return fmt.Errorf("ANNOUNCEMENT_LLM_BASE_URL、ANNOUNCEMENT_LLM_API_KEY、ANNOUNCEMENT_LLM_MODEL 必须同时配置或同时留空")
	}
	parsed, err := url.Parse(c.AnnouncementLLMBaseURL)
	if err != nil || parsed.Host == "" || parsed.User != nil || (parsed.Scheme != "https" && (c.IsProduction() || parsed.Scheme != "http")) {
		return fmt.Errorf("ANNOUNCEMENT_LLM_BASE_URL 必须是合法的 HTTPS URL")
	}
	return nil
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

const DefaultAgentGPTModelTimeoutMS = 180000

// WritingAgentModelTimeoutMS also supplies a safe default for directly constructed
// Config values. agent-gpt accepts 1–300 seconds per model call, not per job.
func (c Config) WritingAgentModelTimeoutMS() int {
	if c.AgentGPTModelTimeoutMS < 1000 || c.AgentGPTModelTimeoutMS > 300000 {
		return DefaultAgentGPTModelTimeoutMS
	}
	return c.AgentGPTModelTimeoutMS
}

func agentGPTModelTimeoutMS() int {
	raw := strings.TrimSpace(os.Getenv("AGENT_GPT_MODEL_TIMEOUT_MS"))
	if raw == "" {
		return DefaultAgentGPTModelTimeoutMS
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value < 1000 || value > 300000 {
		log.Printf("AGENT_GPT_MODEL_TIMEOUT_MS must be an integer from 1000 to 300000; using %d ms", DefaultAgentGPTModelTimeoutMS)
		return DefaultAgentGPTModelTimeoutMS
	}
	return value
}

// DefaultImageQuotaMB 是没配 IMAGE_QUOTA_MB 时的默认值。
const DefaultImageQuotaMB int64 = 500

const DefaultDocumentCountLimit = 10_000
const DefaultFolderCountLimit = 1_000

func folderCountLimit() int {
	raw := strings.TrimSpace(os.Getenv("FOLDER_COUNT_LIMIT"))
	if raw == "" {
		return DefaultFolderCountLimit
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit <= 0 || limit > 1_000_000 {
		log.Printf("FOLDER_COUNT_LIMIT is invalid; using %d", DefaultFolderCountLimit)
		return DefaultFolderCountLimit
	}
	return limit
}

func documentCountLimit() int {
	raw := strings.TrimSpace(os.Getenv("DOCUMENT_COUNT_LIMIT"))
	if raw == "" {
		return DefaultDocumentCountLimit
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit <= 0 || limit > 1_000_000 {
		log.Printf("DOCUMENT_COUNT_LIMIT is invalid; using %d", DefaultDocumentCountLimit)
		return DefaultDocumentCountLimit
	}
	return limit
}

// imageQuotaBytes 读 IMAGE_QUOTA_MB 并换成字节。
//
// 单位用 MB 而不是字节：让人在 .env 里写 500 比写 524288000 好 —— 后者既难读，
// 也容易少打一个 0 而无人察觉。
//
// 解析失败或值非正时回落到默认值，而不是取 0：0 的后果是所有人都传不了图，
// 也就是一个手滑的配置（`IMAGE_QUOTA_MB=` 或 `IMAGE_QUOTA_MB=五百`）能让功能整体失效。
// 配置错误宁可退回一个能用的默认值，并在日志里说明。
func imageQuotaBytes() int64 {
	const mib = 1024 * 1024
	raw := strings.TrimSpace(os.Getenv("IMAGE_QUOTA_MB"))
	if raw == "" {
		return DefaultImageQuotaMB * mib
	}

	parsed, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || parsed <= 0 {
		log.Printf(
			"IMAGE_QUOTA_MB=%q 无法解析为正整数，回落到默认的 %d MB",
			raw, DefaultImageQuotaMB,
		)
		return DefaultImageQuotaMB * mib
	}

	// 上界：超过这个数就说明单位写错了（比如把字节数填进了 MB 字段）。
	// 不加的话 parsed*mib 会溢出 int64 变成负数，而负配额意味着谁都传不了图
	const maxMB = 1024 * 1024 // 1 PB，远超任何真实用途
	if parsed > maxMB {
		log.Printf(
			"IMAGE_QUOTA_MB=%d 过大（上限 %d），回落到默认的 %d MB —— 单位是 MB，不是字节",
			parsed, maxMB, DefaultImageQuotaMB,
		)
		return DefaultImageQuotaMB * mib
	}

	return parsed * mib
}
