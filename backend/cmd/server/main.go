package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"koinote/backend/internal/config"
	"koinote/backend/internal/db"
	"koinote/backend/internal/migrations"
	"koinote/backend/internal/server"
)

func main() {
	cfg := config.Load()

	if cfg.DotEnvPath != "" {
		log.Printf("已加载环境变量文件 %s", cfg.DotEnvPath)
	}
	// 会话密钥缺失一律拒绝启动，不分环境。
	//
	// 以前这道检查只在 NODE_ENV=production 时生效，缺失时回退到一个硬编码常量。
	// 那条路在开源之后是致命的：常量公开可见，拿它就能签出任意用户的会话。
	// 而 .env.example 里的 NODE_ENV 是 development，照 README 走一遍就绕过了检查
	// —— 三个各自合理的决定凑成一个默认不安全的部署。
	//
	// 不给开发环境留后门：生成一个密钥是十几秒的事，而"开发环境能跑、生产环境
	// 忘了配"这条缝隙的代价是全站会话可伪造。宁可让第一次 clone 的人多跑一行命令。
	if cfg.SessionSecret == "" {
		log.Fatal("必须设置 SESSION_SECRET。生成一个：openssl rand -base64 48")
	}
	if err := cfg.ValidateAgentRepositoryStorage(); err != nil {
		log.Fatal(err)
	}
	if cfg.IsProduction() && cfg.EmailVerificationSecret == "" {
		log.Fatal("生产环境必须设置独立的 EMAIL_VERIFICATION_SECRET。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.MCPTokenEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 MCP_TOKEN_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.LLMCredentialEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 LLM_CREDENTIAL_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.CustomMediaCredentialEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 CUSTOM_MEDIA_CREDENTIAL_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.WechatCredentialEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 WECHAT_CREDENTIAL_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.ZhihuCredentialEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 ZHIHU_CREDENTIAL_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if cfg.IsProduction() && cfg.XCredentialEncryptionKey == "" {
		log.Fatal("生产环境必须设置独立的 X_CREDENTIAL_ENCRYPTION_KEY。生成一个：openssl rand -base64 48")
	}
	if err := cfg.ValidateXOAuth2Config(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateStripeConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateAgentLLMConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateWechatCoverImageConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateWechatAPIProxyConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateFeishuConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateFeishuDocsConfig(); err != nil {
		log.Fatal(err)
	}
	if err := cfg.ValidateAnnouncementLLMConfig(); err != nil {
		log.Fatal(err)
	}

	// 启动时把生效的配额打出来。配错的表现是"传图突然失败"，那时再去翻配置很绕；
	// 启动日志里有这一行，一眼就能对上。
	log.Printf("云端存储配额: 每用户 %d MB（文档正文 + 图片）", cfg.ImageQuotaBytes/(1024*1024))
	if cfg.StripeEnabled() {
		log.Printf("Stripe 终生会员购买已启用")
	} else {
		log.Printf("Stripe 未配置，会员购买功能关闭")
	}
	if cfg.StripeCreditsEnabled() {
		log.Printf("Stripe Credits 购买已启用")
	} else {
		log.Printf("Stripe Credits 商品未配置，Credits 购买功能关闭")
	}
	if cfg.AgentLLMEnabled() {
		log.Printf("AI 优化环境默认模型已配置（protocol=%s model=%s，后台配置优先）", cfg.AgentLLMProtocol, cfg.AgentLLMModel)
	} else {
		log.Printf("AI 优化环境默认模型未配置；可在管理后台配置统一渠道")
	}
	if cfg.WechatCoverImageEnabled() {
		log.Printf("微信公众号封面环境默认模型已配置（model=%s，后台配置优先）", cfg.WechatCoverImageModel)
	} else {
		log.Printf("微信公众号封面环境默认模型未配置；可在管理后台配置生图渠道")
	}
	if cfg.XOAuth2Enabled() {
		log.Printf("X OAuth 2.0 已启用")
	} else {
		log.Printf("X OAuth 2.0 未配置，仍可使用 OAuth 1.0a")
	}
	if cfg.FeishuEnabled() {
		log.Printf("飞书付款通知已启用")
	} else {
		log.Printf("飞书付款通知未配置或当前不是生产环境")
	}
	if cfg.CloudflareZoneID != "" && cfg.CloudflareAnalyticsToken != "" {
		log.Printf("Admin Cloudflare 流量统计已启用")
	} else {
		log.Printf("Admin Cloudflare 流量统计未配置，业务统计仍可用")
	}
	if cfg.AnnouncementTranslationEnabled() {
		log.Printf("Admin 手动提醒多语言翻译已启用")
	} else {
		log.Printf("Admin 手动提醒翻译未配置，版本提醒仍会自动导入")
	}

	ctx := context.Background()
	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("连接数据库失败: %v", err)
	}
	defer pool.Close()

	if cfg.AutoMigrate {
		if err := migrations.Apply(ctx, pool, cfg.MigrationsDir); err != nil {
			log.Fatalf("执行迁移失败: %v", err)
		}
	}

	app := server.New(cfg, pool)
	if err := app.SyncBundledReleaseAnnouncement(ctx); err != nil {
		log.Printf("导入版本提醒失败，跳过本次提醒但继续启动服务: %v", err)
	}

	// 后台维护任务都跟随 HTTP 服务的生命周期一起收摊。
	backgroundCtx, stopBackground := context.WithCancel(ctx)
	defer stopBackground()
	app.StartImageGC(backgroundCtx)
	app.StartDocumentTrashCleanup(backgroundCtx)
	app.StartPaymentNotificationRetry(backgroundCtx)
	app.StartStripeCheckoutCleanup(backgroundCtx)
	app.StartMCPAuditCleanup(backgroundCtx)
	app.StartBrowserPageviewCleanup(backgroundCtx)
	app.StartConfigSyncCleanup(backgroundCtx)
	app.StartAgentRepositoryCleanup(backgroundCtx)
	app.StartAgentRepositoryObjectMaintenance(backgroundCtx)
	app.StartAgentRepositoryKoiInstallability(backgroundCtx)
	app.StartWritingAgent(backgroundCtx)

	httpServer := &http.Server{
		Addr:              cfg.Addr(),
		Handler:           app.Routes(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("koinote backend 监听 %s (env=%s)", cfg.Addr(), cfg.NodeEnv)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("HTTP 服务异常: %v", err)
		}
	}()

	var localTLS *http.Server
	if os.Getenv("KOINOTE_LOCAL_TLS") == "1" {
		localTLS = &http.Server{Addr: ":8443", Handler: httpServer.Handler, ReadHeaderTimeout: httpServer.ReadHeaderTimeout}
		go func() {
			if err := localTLS.ListenAndServeTLS("/run/koinote/backend.crt", "/run/koinote/backend.key"); err != nil && err != http.ErrServerClosed {
				log.Fatalf("Local TLS listener: %v", err)
			}
		}()
	}

	var vpcTLS *http.Server
	if os.Getenv("KOINOTE_LOCAL_VPC_TLS") == "1" {
		routes := http.NewServeMux()
		routes.Handle("/api/writing-agent/mcp/", httpServer.Handler)
		routes.Handle("/api/writing-agent/callback/", httpServer.Handler)
		vpcTLS = &http.Server{Addr: ":8444", Handler: routes, ReadHeaderTimeout: httpServer.ReadHeaderTimeout}
		go func() {
			if err := vpcTLS.ListenAndServeTLS("/run/koinote-vpc/origin.crt", "/run/koinote-vpc/origin.key"); err != nil && err != http.ErrServerClosed {
				log.Fatalf("Local VPC TLS listener: %v", err)
			}
		}()
	}

	// 优雅关闭
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop
	log.Println("正在关闭服务…")
	stopBackground()

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if vpcTLS != nil {
		_ = vpcTLS.Shutdown(shutdownCtx)
	}
	if localTLS != nil {
		_ = localTLS.Shutdown(shutdownCtx)
	}
	_ = httpServer.Shutdown(shutdownCtx)
}
