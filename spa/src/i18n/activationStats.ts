import type { ActivationEvent, ActivationFeature, ActivationModule, ActivationStage } from "../activationStats";
import type { Locale } from "./types";

type ActivationText = {
  title: string;
  window: string;
  days: string;
  range: string;
  firstHint: string;
  loading: string;
  error: string;
  retry: string;
  refresh: string;
  notStarted: string;
  started: string;
  incomplete: string;
  collectionHint: string;
  cohort: string;
  cohortHint: string;
  denominator: string;
  activationCoverage: string;
  activatedUsers: string;
  gates: string;
  gateHint: string;
  uniqueUsers: string;
  xHint: string;
  clients: string;
  clientHint: string;
  other: string;
  modules: Record<ActivationModule, string>;
  events: Record<ActivationEvent, string>;
  features: Record<ActivationFeature, string>;
  stages: Record<ActivationStage, string>;
};

export const activationText: Record<Locale, ActivationText> = {
  zh: {
    title: "Agent 与文档库首次激活",
    window: "统计窗口", days: "最近 {days} 天",
    range: "UTC 窗口 {from}（含）至 {asOf}（不含）",
    firstHint: "按用户首次事件时间统计窗口内人数。窗口内重复操作沿用首次时间。",
    loading: "正在读取激活统计…", error: "激活统计读取失败，请重试。",
    retry: "重试", refresh: "刷新激活统计",
    notStarted: "尚未开始采集", started: "采集起点 {time}",
    incomplete: "采集起点晚于窗口开始，历史覆盖不足。",
    collectionHint: "采集起点是迁移时间，服务切换与尽力记录可能漏记。旧连接使用已有历史。",
    cohort: "注册用户阶段覆盖", denominator: "窗口内注册用户 {count} 人",
    cohortHint: "统计窗口内注册用户在注册后、截至本次统计时间的首次阶段事件。付款可以早于激活，各阶段独立计数。",
    activatedUsers: "窗口内 MCP 或助手首次激活用户",
    activationCoverage: "激活人数为 MCP 成功连接或助手任务的用户并集。助手尚未采集时仅有 MCP 覆盖。",
    gates: "首次触达会员门槛", gateHint: "每项能力按用户独立去重，总人数按七项能力的用户并集计算。",
    uniqueUsers: "触达任一门槛的用户", xHint: "当前 X 发布没有会员门槛，正常值为 0。",
    clients: "首次可识别客户端",
    clientHint: "按窗口内首次成功连接计数，每位用户一个类别。分类起点单独披露，历史未知归其他，共享令牌采用尽力归类。",
    other: "其他／未知",
    modules: { legacy: "既有里程碑", mcp: "MCP", assistant: "站内助手", hub: "Hub 文档库", config: "配置", gates: "会员门槛" },
    events: {
      mcp_token_created: "首次创建 MCP 令牌", mcp_connected: "首次成功连接 MCP",
      mcp_first_read: "首次 MCP 读取", mcp_first_write: "首次 MCP 写入",
      assistant_first_task: "首次创建助手任务", assistant_first_change_applied: "首次批准并落地变更",
      hub_first_clone: "首次发起 Clone", hub_first_fork: "首次完成 Fork",
      config_first_snapshot: "首次创建配置快照", config_first_agent_sync: "首次签发同步授权",
    },
    features: { mcp: "MCP", assistant: "站内助手", repo: "文档库", config: "配置", wechat: "微信", x: "X", feishu: "飞书" },
    stages: { registered: "已注册", firstDocument: "首次创建文档", activated: "MCP 或助手首次激活", checkoutStarted: "首次发起支付", checkoutCompleted: "首次完成支付" },
  },
  en: {
    title: "First Agent and library activations",
    window: "Reporting window", days: "Last {days} days",
    range: "UTC window from {from} (inclusive) to {asOf} (exclusive)",
    firstHint: "Counts users whose first event falls in this window. Repeated actions keep their original first-event time.",
    loading: "Loading activation statistics…", error: "Activation statistics could not be loaded. Please retry.",
    retry: "Retry", refresh: "Refresh activation statistics",
    notStarted: "Collection has not started", started: "Collection started {time}",
    incomplete: "Collection started after this window began. Historical coverage is incomplete.",
    collectionHint: "Collection starts at migration time. Service transitions and best-effort recording may miss events. Existing history is used for connections.",
    cohort: "Stage coverage for registered users", denominator: "{count} users registered in this window",
    cohortHint: "Counts first stage events after registration and before this snapshot for users registered in the window. Payment may precede activation. Each stage is counted independently.",
    activatedUsers: "Users with a first MCP or assistant activation in this window",
    activationCoverage: "Activation counts the union of users with a successful MCP connection or an assistant task. Coverage includes only MCP until assistant collection starts.",
    gates: "First membership gate encounters", gateHint: "Users are deduplicated within each feature. The total is the union across all seven features.",
    uniqueUsers: "Users encountering any gate", xHint: "X publishing currently has no membership gate. The expected count is 0.",
    clients: "First identifiable client",
    clientHint: "Counts first successful connections in this window, with one category per user. The classification start is shown separately. Unknown history is Other. Shared tokens use best-effort classification.",
    other: "Other / unknown",
    modules: { legacy: "Existing milestones", mcp: "MCP", assistant: "In-app assistant", hub: "Hub libraries", config: "Configuration", gates: "Membership gates" },
    events: {
      mcp_token_created: "First MCP token created", mcp_connected: "First successful MCP connection",
      mcp_first_read: "First MCP read", mcp_first_write: "First MCP write",
      assistant_first_task: "First assistant task created", assistant_first_change_applied: "First approved change applied",
      hub_first_clone: "First Clone initiated", hub_first_fork: "First Fork completed",
      config_first_snapshot: "First configuration snapshot created", config_first_agent_sync: "First sync authorization issued",
    },
    features: { mcp: "MCP", assistant: "In-app assistant", repo: "Libraries", config: "Configuration", wechat: "WeChat", x: "X", feishu: "Feishu" },
    stages: { registered: "Registered", firstDocument: "First document created", activated: "First MCP or assistant activation", checkoutStarted: "First checkout started", checkoutCompleted: "First checkout completed" },
  },
  fr: {
    title: "Premières activations Agent et bibliothèques",
    window: "Période statistique", days: "{days} derniers jours",
    range: "Période UTC du {from} (inclus) au {asOf} (exclu)",
    firstHint: "Nombre d’utilisateurs dont le premier événement se situe dans cette période. Les actions répétées conservent la date du premier événement.",
    loading: "Chargement des statistiques d’activation…", error: "Impossible de charger les statistiques d’activation. Réessayez.",
    retry: "Réessayer", refresh: "Actualiser les statistiques d’activation",
    notStarted: "Collecte pas encore commencée", started: "Début de collecte {time}",
    incomplete: "La collecte a commencé après le début de cette période. La couverture historique est incomplète.",
    collectionHint: "La collecte commence à la migration. Le changement de service et la collecte au mieux peuvent omettre des événements. Les connexions utilisent l’historique existant.",
    cohort: "Couverture des étapes des utilisateurs inscrits", denominator: "{count} utilisateurs inscrits dans cette période",
    cohortHint: "Premiers événements après l’inscription et avant cet instantané pour les utilisateurs inscrits dans la période. Le paiement peut précéder l’activation. Chaque étape est comptée indépendamment.",
    activatedUsers: "Utilisateurs avec une première activation MCP ou assistant dans cette période",
    activationCoverage: "L’activation compte l’union des utilisateurs ayant une connexion MCP réussie ou une tâche d’assistant. Seul MCP est couvert avant le début de la collecte de l’assistant.",
    gates: "Premier accès à une fonction réservée aux membres", gateHint: "Les utilisateurs sont dédupliqués par fonction. Le total est l’union des sept fonctions.",
    uniqueUsers: "Utilisateurs ayant rencontré au moins une restriction", xHint: "La publication sur X ne nécessite actuellement aucun abonnement. Le nombre attendu est 0.",
    clients: "Premier client identifiable",
    clientHint: "Premières connexions réussies dans la période, avec une catégorie par utilisateur. Le début de classification est indiqué séparément. L’historique inconnu est classé Autre. Les jetons partagés sont classés au mieux.",
    other: "Autre / inconnu",
    modules: { legacy: "Jalons existants", mcp: "MCP", assistant: "Assistant intégré", hub: "Bibliothèques Hub", config: "Configuration", gates: "Accès réservés aux membres" },
    events: {
      mcp_token_created: "Premier jeton MCP créé", mcp_connected: "Première connexion MCP réussie",
      mcp_first_read: "Première lecture MCP", mcp_first_write: "Première écriture MCP",
      assistant_first_task: "Première tâche d’assistant créée", assistant_first_change_applied: "Première modification approuvée et appliquée",
      hub_first_clone: "Premier Clone lancé", hub_first_fork: "Premier Fork terminé",
      config_first_snapshot: "Premier instantané de configuration créé", config_first_agent_sync: "Première autorisation de synchronisation émise",
    },
    features: { mcp: "MCP", assistant: "Assistant intégré", repo: "Bibliothèques", config: "Configuration", wechat: "WeChat", x: "X", feishu: "Feishu" },
    stages: { registered: "Inscrits", firstDocument: "Premier document créé", activated: "Première activation MCP ou assistant", checkoutStarted: "Premier paiement initié", checkoutCompleted: "Premier paiement terminé" },
  },
  ja: {
    title: "Agent・ライブラリの初回アクティベーション",
    window: "集計期間", days: "過去 {days} 日間",
    range: "UTC 集計期間 {from}（含む）から {asOf}（含まない）まで",
    firstHint: "初回イベントが期間内に発生したユーザー数です。繰り返し操作でも初回時刻を使用します。",
    loading: "アクティベーション統計を読み込み中…", error: "アクティベーション統計を読み込めませんでした。再試行してください。",
    retry: "再試行", refresh: "アクティベーション統計を更新",
    notStarted: "収集はまだ開始されていません", started: "収集開始 {time}",
    incomplete: "収集開始が期間の開始より後のため、過去のデータが不足しています。",
    collectionHint: "収集開始はマイグレーション時刻です。サービス切り替えやベストエフォートの記録では欠落が生じる場合があります。接続には既存の履歴を使用します。",
    cohort: "登録ユーザーの各段階の人数", denominator: "期間内の登録ユーザー {count} 人",
    cohortHint: "期間内に登録したユーザーについて、登録後から今回の集計時刻までの初回イベントを数えます。支払いがアクティベーションより先の場合も含め、各段階を独立に集計します。",
    activatedUsers: "期間内に MCP または助手を初めて利用したユーザー",
    activationCoverage: "MCP 接続に成功したユーザーと助手タスクを作成したユーザーの和集合です。助手の収集開始までは MCP のみが対象です。",
    gates: "会員限定機能への初回アクセス", gateHint: "各機能内でユーザーを重複排除します。合計は全 7 機能のユーザーの和集合です。",
    uniqueUsers: "いずれかの会員制限に達したユーザー", xHint: "現在、X への公開に会員制限はなく、通常は 0 です。",
    clients: "最初に識別できたクライアント",
    clientHint: "期間内の初回接続成功を、ユーザーごとに 1 カテゴリで集計します。分類の収集開始を別途表示します。過去の不明な履歴は「その他」に含め、共有トークンはベストエフォートで分類します。",
    other: "その他／不明",
    modules: { legacy: "既存のマイルストーン", mcp: "MCP", assistant: "アプリ内助手", hub: "Hub ライブラリ", config: "設定", gates: "会員制限" },
    events: {
      mcp_token_created: "初回 MCP トークン作成", mcp_connected: "初回 MCP 接続成功",
      mcp_first_read: "初回 MCP 読み取り", mcp_first_write: "初回 MCP 書き込み",
      assistant_first_task: "初回助手タスク作成", assistant_first_change_applied: "初回承認・変更適用",
      hub_first_clone: "初回 Clone 開始", hub_first_fork: "初回 Fork 完了",
      config_first_snapshot: "初回設定スナップショット作成", config_first_agent_sync: "初回同期認可発行",
    },
    features: { mcp: "MCP", assistant: "アプリ内助手", repo: "ライブラリ", config: "設定", wechat: "WeChat", x: "X", feishu: "Feishu" },
    stages: { registered: "登録済み", firstDocument: "初回ドキュメント作成", activated: "MCP または助手の初回アクティベーション", checkoutStarted: "初回支払い開始", checkoutCompleted: "初回支払い完了" },
  },
};
