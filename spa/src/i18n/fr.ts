import { WECHAT_CLOUD_EGRESS_IP } from "../wechatEgress";
import type { Messages } from "./types";
import { agentWorkspaceFr } from "./agentWorkspace.fr";

export const fr: Messages = {
  nav: {
    editor: "Éditeur",
    download: "Télécharger",
    pricing: "Tarifs",
    docs: "Documentation",
    docsHome: "Centre de documentation",
    aiGuide: "Assistant IA intégré",
    mcpGuide: "Intégration MCP",
    versionHistoryGuide: "Contrôle de version",
    settings: "Paramètres",
    space: "Mon espace",
    documents: "Mes documents",
    trash: "Corbeille",
    admin: "Administration",
    login: "Se connecter",
    logout: "Se déconnecter",
    userMenu: "Menu du compte",
    more: "Plus",
  },
  space: {
    subtitle: "Enregistrez et migrez vos configurations locales en toute sécurité pour retrouver votre environnement sur chaque appareil.",
    configTitle: "Configurations et environnement",
    koiTab: "Koi AI",
    repositoryTab: "Dépôts Skills/Agent",
    cloneTitle: "Cloner les configurations IA et développement locales",
    cloneTagline: "Synchronisez vos fichiers de configuration locaux vers le cloud en un clic et retrouvez-les sur chaque appareil.",
    cloneDescription: "Regroupez les configurations de développement locales dans un instantané chiffré. Les Skills et prompts système partageables sont conservés séparément dans les dépôts Skills/Agent.",
    cloneSecurity: "Les fichiers sont compressés et chiffrés localement avec votre mot de passe de migration. Il n'est jamais envoyé ; le serveur ne conserve que le contenu chiffré. Un mot de passe oublié est irrécupérable.",
    cloneCategories: ["Git", "SSH", "Shell et terminal (zsh, bash, fish, tmux)", "Agents de codage (Claude Code, Codex, DeepSeek Harness, Pi, OpenCode, Aider, Cline, etc.)", "Agents personnels et d'automatisation (OpenClaw, Hermes, etc.)", "Éditeurs et IDE (Cursor, Windsurf, VS Code, Zed, Continue, etc.)", "Cloud et DevOps (AWS, GCP, Azure, Docker, Kubernetes, Terraform)", "Langages et gestionnaires de paquets (npm, pnpm, Yarn, Bun, Cargo, pip)", "Autres outils IA (Gemini, etc.)", "Autres configurations de développement"],
    syncButton: "Synchroniser",
    syncDialogTitle: "Synchroniser les configurations locales",
    syncDialogDescription: "Définissez un mot de passe de migration et choisissez les catégories à analyser et téléverser. Les catégories non cochées sont exclues de l’aperçu, du chiffrement et du téléversement.",
    syncNameLabel: "Nom de l'instantané",
    syncPasswordLabel: "Mot de passe de migration",
    syncConfirmLabel: "Confirmer le mot de passe",
    syncSelectLabel: "Configurations à synchroniser",
    syncSelectAll: "Tout sélectionner",
    syncClearAll: "Effacer",
    syncSelected: "{count} catégories sélectionnées",
    syncScan: "Analyse automatique",
    syncStatusScanning: "Analyse de la configuration locale…",
    syncStatusUploading: "Chiffrement et téléversement…",
    syncStatusCompleted: "Synchronisation terminée",
    syncReviewTitle: "Vérifier le téléversement",
    syncReviewDescription: "L’analyse est terminée. Vérifiez le contenu qui sera chiffré et enregistré.",
    syncReviewFilesLabel: "Fichiers",
    syncReviewSizeLabel: "Taille",
    syncReviewGroupsLabel: "Catégories de configuration",
    syncReviewSelectAll: "Tout sélectionner",
    syncReviewClearAll: "Effacer",
    syncReviewFiles: "{count} fichiers",
    syncReviewSize: "Taille en clair : {size}",
    syncReviewWarning: "Les fichiers peuvent contenir des clés ou des identifiants. Ils sont chiffrés localement avant l’envoi.",
    syncReviewCancel: "Annuler",
    syncReviewUpload: "Confirmer l’envoi",
    syncUnlockPasswordLabel: "Mot de passe de déverrouillage",
    syncUnlockPasswordHint: "Saisissez le mot de passe de migration utilisé pour créer cet instantané. Le serveur ne peut pas le réinitialiser ni le récupérer.",
    syncUnlockPasswordRequired: "Saisissez d’abord le mot de passe de migration de cet instantané.",
    syncUnlockTitle: "Déverrouiller l’instantané de configuration",
    syncUnlockContinue: "Déverrouiller et continuer",
    syncUnlockWorking: "Traitement en cours…",
    syncUnlockFailed: "Le mot de passe de migration est incorrect ou l’instantané est endommagé. Vérifiez le mot de passe et réessayez.",
    syncSnapshotsHint: "Après déverrouillage, synchronisez cette révision sans ressaisir le mot de passe sur cette page, avec Koinote ou votre agent IA. Actualiser la page ou modifier la révision exige un nouveau déverrouillage.",
    syncManual: "Choisir des fichiers",
    syncCancel: "Annuler",
    syncCloudOnly: "Le mode local ne se connecte pas au cloud. Passez à un compte cloud pour synchroniser les configurations.",
    syncUpdateHint: "Si un compte gratuit possède déjà un instantané, il sera mis à jour. Utilisez son mot de passe de migration ; les fichiers non cochés sont conservés.",
    configSnapshots: {
      defaultName: "Ma configuration",
      passwordMismatch: "Les mots de passe de migration ne correspondent pas.",
      saved: "Configuration chiffrée et enregistrée. Le serveur ne peut pas lire son contenu.",
      deleted: "Instantané de configuration supprimé.",
      restoreConfirm: "Restaurer {count} fichiers de configuration dans le dossier HOME de cet ordinateur et remplacer les fichiers portant le même nom ? Les fichiers existants seront sauvegardés.",
      restoreCancelled: "Restauration annulée.",
      restored: "{count} fichiers restaurés. Les fichiers existants ont été sauvegardés automatiquement.",
      downloaded: "ZIP déchiffré et téléchargé. Extrayez-le, vérifiez les chemins, puis copiez les fichiers aux emplacements correspondants.",
      categoryNoFiles: "Aucun fichier de configuration trouvé dans {category}. Choisissez des fichiers dans le dossier correspondant.",
      deletedAll: "Tous les fichiers de configuration ont été supprimés ; l'instantané a donc été retiré.",
      deletedFiles: "{count} fichiers supprimés et nouvel instantané chiffré enregistré.",
      updated: "Configuration {category} mise à jour et nouvel instantané chiffré enregistré.",
      uploadCancelled: "Envoi annulé.",
      categoryRequired: "Sélectionnez au moins une catégorie de configuration.",
      selectedCategoriesEmpty: "Aucun fichier de configuration trouvé dans les catégories sélectionnées.",
      savedTitle: "Instantanés enregistrés",
      loading: "Chargement…",
      empty: "Aucun instantané de configuration.",
      filesSummary: "{count} fichiers · {size} · {date}",
      collapse: "Réduire la configuration",
      expandUnlock: "Développer et déverrouiller",
      restoreAll: "Tout synchroniser sur cet ordinateur",
      downloadAll: "Tout déchiffrer et télécharger",
      chooseFolder: "Choisir un dossier",
      deleteSnapshotConfirm: "Supprimer « {name} » ?",
      deleteSnapshotAria: "Supprimer {name}",
      groupFiles: "{count} fichiers",
      restoreGroup: "Synchroniser sur cet ordinateur",
      updateFromLocal: "Mettre à jour depuis cet ordinateur",
      deleteGroupAria: "Supprimer la configuration {category}",
      treeExpand: "Développer",
      treeCollapse: "Réduire",
      treeView: "Afficher {path}",
      treeDelete: "Supprimer {path}",
      treeSelect: "Sélectionner {path}",
      previewTitle: "Afficher le fichier de configuration",
      previewClose: "Fermer l’aperçu du fichier",
      emptyFile: "(fichier vide)",
      binaryFile: "Ce fichier contient des données binaires et ne peut pas être aperçu comme texte. Vous pouvez tout de même le restaurer ou le télécharger après déchiffrement.",
      truncatedFile: "Ce fichier est volumineux ; seuls les premiers {size} sont affichés. Le fichier complet peut être restauré ou téléchargé.",
      errorLimit: "Les comptes gratuits peuvent enregistrer un seul instantané. Mettez à jour l’instantané existant ou passez à une offre supérieure.",
      errorQuota: "L’espace cloud est plein. Supprimez un ancien instantané ou document, puis réessayez.",
      errorConflict: "Cet instantané a été mis à jour ailleurs. Développez-le à nouveau et déverrouillez la dernière version.",
      errorInvalid: "Le format de l’instantané est invalide. Analysez et envoyez-le à nouveau.",
      errorPassword: "Le mot de passe de migration est incorrect ou l’instantané est endommagé.",
      errorPasswordShort: "Le mot de passe de migration doit comporter au moins 8 caractères.",
      errorFileCount: "Sélectionnez au moins un fichier de configuration.",
      errorNoFiles: "Aucun fichier de configuration correspondant trouvé.",
      errorHome: "Le dossier HOME de l’utilisateur actuel est introuvable.",
      errorOutsideHome: "L’application de bureau ne peut sélectionner que des fichiers dans le dossier HOME.",
      errorPath: "Le chemin du fichier de configuration est invalide ou dupliqué.",
      syncWithKoinote: "Synchroniser avec Koinote",
      downloadWithKoinote: "Télécharger le ZIP avec Koinote",
      syncWithAgent: "Copier pour un agent IA",
      agentSecretHint: "Copie le point MCP, un accès en lecture seule de 30 minutes à cet instantané et sa clé de déchiffrement. À transmettre uniquement à un agent IA de confiance.",
      agentTokenHint: "Copie le point MCP et un jeton en lecture seule pouvant accéder à vos dépôts. À transmettre uniquement à un agent IA de confiance.",
      agentCopyManual: "Vous pouvez aussi sélectionner le texte ci-dessous et utiliser le raccourci de copie. Il contient des identifiants ; ne le collez que dans un agent IA de confiance.",
      revokeAgentAccess: "Révoquer l’accès IA",
      revokeAgentAccessConfirm: "Révoquer tous les accès de synchronisation IA à « {name} » ? Les identifiants copiés cesseront immédiatement de fonctionner. Les contenus déjà téléchargés ne peuvent pas être rappelés.",
      agentAccessRevoked: "Tous les accès de synchronisation IA à cet instantané ont été révoqués.",
      agentCopyReady: "Les instructions sont prêtes. Cliquez à nouveau pour copier, sans créer de nouveaux identifiants.",
      agentCopyFailed: "Accès au presse-papiers refusé. Autorisez la copie dans votre navigateur, puis réessayez.",
      agentCopied: "Instructions, point MCP et identifiants copiés. Collez-les dans votre agent IA pour synchroniser et fusionner les fichiers locaux.",
      crossPlatformHint: "La synchronisation adapte les dossiers des applications prises en charge au système et affiche les destinations avant écriture. Les commandes, chemins absolus et scripts restent inchangés ; vérifiez-les pour cet ordinateur.",
      errorPlatformUnsupported: "Certains chemins ne peuvent pas être adaptés, ou un dossier se trouve hors de votre dossier personnel. Exportez vers un dossier choisi et ajustez-les manuellement. Aucun fichier écrit.",
      errorPlatformConflict: "Plusieurs fichiers correspondent à des chemins locaux identiques ou incompatibles. Exportez vers un dossier choisi pour résoudre le conflit. Aucun fichier écrit.",
      errorGeneric: "Échec de l’opération. Réessayez plus tard.",
    },
  },
  home: {
    faqs: [
      { question: "Qu’est-ce que Koinote ?", answer: "Koinote est une bibliothèque personnelle de documents et de connaissances pour l’IA. Vous y rédigez vos notes en Markdown, les classez par dossier et choisissez si votre agent peut les lire ou les modifier." },
      { question: "Qu’apporte Koinote par rapport à un éditeur Markdown ?", answer: "Un agent peut travailler sur plusieurs notes de votre bibliothèque. Avec l’adhésion à vie, vous pouvez par exemple lui demander de retrouver les notes d’un projet, puis de consigner une décision dans l’une d’elles en lui accordant le droit d’écriture." },
      { question: "Que comprend le compte gratuit ?", answer: "Le compte gratuit permet de rédiger et de synchroniser des notes, d’importer des images, d’exporter des documents et de les partager en lecture seule." },
      { question: "Faut-il un compte pour écrire dans l’éditeur web ?", answer: "Oui, il faut se connecter pour créer et gérer ses documents dans l’éditeur web. L’inscription est gratuite. Les guides publics se consultent sans compte." },
      { question: "Quelles fonctions d’IA nécessitent l’adhésion à vie ?", answer: "L’adhésion à vie donne accès à l’assistant IA intégré et permet d’autoriser un agent à accéder aux documents ou aux dépôts via MCP. Elle se paie en une fois. L’assistant consomme des credits selon l’usage du modèle." },
    ],
    badge: "Écriture Markdown avec vos agents",
    title: "Votre bibliothèque personnelle de documents et de connaissances pour l’IA",
    subtitle: "Bibliothèque personnelle de documents et de connaissances pour l’IA. Écriture Markdown, recherche, lecture et modification sécurisées par vos agents via MCP.",
    access: "L’offre gratuite inclut édition, synchronisation, images hébergées, exports et partage en lecture seule. MCP et l’assistant IA intégré nécessitent l’adhésion à vie. L’IA intégrée consomme des credits selon l’usage.",
    desktop: "L’application de bureau privilégie le travail local et propose un mode entièrement local chiffré pour les documents et images. Les agents en ligne, la synchronisation et la publication nécessitent le mode cloud.",
    ctaStart: "Commencer à écrire",
    ctaDownload: "Télécharger l’application",
    ctaRegister: "Créer un compte",
    features: [
      {
        title: "Écrire en Markdown",
        desc: "Rédigez et organisez vos connaissances avec un rendu Markdown immédiat et une sauvegarde automatique pendant la saisie.",
      },
      {
        title: "Utiliser vos agents",
        desc: "L’adhésion à vie permet d’autoriser vos agents via MCP à rechercher, lire et modifier vos documents, et d’utiliser l’assistant IA intégré pour écrire et organiser.",
      },
      {
        title: "Gérer documents et versions",
        desc: "Classez vos documents par dossiers et recherchez dans les titres et le contenu. Les membres à vie peuvent configurer l’historique complet. Lorsque l’historique complet MCP est désactivé, les écritures MCP conservent le dernier instantané de sécurité.",
      },
      {
        title: "Images hébergées par Koinote",
        desc: "Collez ou déposez des images pour les téléverser sur l’hébergement Koinote. Le document conserve leurs liens.",
      },
      {
        title: "Exporter et partager",
        desc: "Exportez gratuitement en Markdown / HTML / DOCX / PDF et partagez vos documents par des liens en lecture seule.",
      },
      {
        title: "Publier et synchroniser",
        desc: "Après connexion et autorisation des comptes, enregistrez dans les brouillons WeChat Official Account ou publiez sur Zhihu via OpenAPI ou copie assistée (sans images en publication directe). X Articles nécessite les droits du compte/API et consomme des credits. L’adhésion à vie permet une synchronisation à sens unique vers Feishu.",
      },
    ],
    counts: { verifiedUsers: "Comptes vérifiés", documents: "Documents hors corbeille" },
    mcp: {
      eyebrow: "Accès MCP ouvert",
      title: "Intégrez les agents à votre écriture",
      description: "Les membres à vie peuvent créer des jetons en lecture seule ou en lecture-écriture, fixer leur expiration et les révoquer à tout moment. Les agents compatibles MCP comme Codex, Claude Code, OpenCode et OpenClaw peuvent rechercher dans les titres et le contenu, lire et modifier les documents Koinote dans le périmètre autorisé.",
      agents: "Compatible avec les clients MCP Streamable HTTP",
      steps: [
        {
          title: "Limiter les droits",
          desc: "Créez des jetons en lecture seule ou lecture-écriture, consultables et révocables à tout moment.",
        },
        {
          title: "Écrire sans écraser",
          desc: "Chaque modification vérifie la révision du document et signale les conflits.",
        },
        {
          title: "Garder un point de secours",
          desc: "Les membres règlent l'historique complet et conservent toujours le dernier instantané de sécurité.",
        },
      ],
      cta: "Voir les avantages membre",
    },
  },
  pricing: {
    title: "Une mise à niveau, une écriture sereine",
    subtitle:
      "Éditez, synchronisez, hébergez vos images, exportez et partagez gratuitement. L’offre à vie inclut MCP et l’assistant IA intégré, facturé en credits à l’usage.",
    freeName: "Gratuit",
    freeDescription:
      "Tout ce qu'il faut pour commencer à écrire et découvrir l'éditeur.",
    freePrice: "Gratuit",
    freePeriod: "Utilisable sans limite de durée",
    lifetimeName: "À vie",
    lifetimeDescription:
      "Pour l'écriture au long cours et la collaboration avec les agents.",
    lifetimePeriod:
      "Paiement unique, accès à vie, sans renouvellement automatique",
    included: "Inclus",
    freeFeatures: [
      "{storage} de stockage cloud de base, plus les bonus d’invitation",
      "Édition Markdown complète, sauvegarde automatique et synchronisation multi-appareils",
      "Hébergement d’images, export et partage en lecture seule",
      "Enregistrer et mettre à jour 1 instantané de configuration chiffré dans votre quota de stockage",
    ],
    lifetimeFeatures: [
      "{storage} de stockage cloud de base et toutes les fonctions gratuites",
      "Autoriser des agents compatibles à rechercher, lire et modifier les documents via MCP",
      "Historique configurable et instantanés de sécurité pour les écritures MCP",
      "Assistant IA intégré pour réviser et organiser, facturé selon l’utilisation des modèles",
      "1 000 credits offerts à l’activation de l’accès à vie",
      "Synchronisation des brouillons WeChat et couvertures IA facturées par opération réussie",
      "Synchronisation à sens unique vers Feishu après association du compte",
      "Dépôts privés Hub et Fork après activation des dépôts",
      "Plusieurs instantanés de configuration chiffrés dans votre quota de stockage",
      "10 modèles premium de gestion, rédaction, produit, recherche et technique",
    ],
    loginToUpgrade: "Se connecter pour passer membre",
    usageSummary: "1 000 crédits inclus. L’assistant IA intégré et certaines actions de publication consomment des crédits.",
    manageMembership: "Gérer l’IA et MCP",
    active: "Votre accès à vie est actif",
    recommendedBadge: "Recommandé",
    loading: "Chargement des tarifs actuels…",
    loadFailed: "Impossible de charger les tarifs. Réessayez.",
    unavailable: "Le paiement en ligne n'est pas configuré sur ce déploiement.",
    creditsTitle: "Credits IA",
    creditsDescription:
      "L’assistant IA intégré et les modèles de la plateforme consomment des credits selon l’utilisation réelle. Les canaux LLM personnels sont désactivés.",
    creditsMembersOnly:
      "Les credits sont réservés aux membres à vie. Activez d’abord l’offre ci-dessus avant d’acheter un pack.",
    creditsNote:
      "Les credits achetés sont ajoutés automatiquement au compte ; le solde et l’historique sont visibles dans les paramètres IA.",
    buyCredits: "Acheter",
    faqTitle: "Questions fréquentes",
    faqs: [
      {
        question: "Est-ce un abonnement ?",
        answer:
          "L’accès à vie est un paiement unique sans renouvellement automatique.",
      },
      {
        question: "Les comptes gratuits peuvent-ils utiliser MCP et l’assistant IA ?",
        answer:
          "L’accès aux documents via MCP et l’assistant IA intégré nécessitent l’accès à vie. Les comptes gratuits disposent de l’édition, de la synchronisation, de l’hébergement d’images, de l’export, du partage et de 1 instantané de configuration chiffré.",
      },
      {
        question: "Que permet MCP ?",
        answer:
          "Les membres à vie peuvent autoriser des agents compatibles à rechercher, lire, créer, compléter, modifier, restaurer et déplacer des documents vers la corbeille. Votre agent fournit le modèle pour les outils documentaires ordinaires. Les outils qui appellent les modèles de Koinote consomment des credits.",
      },
      {
        question: "Puis-je restaurer un document sans historique MCP complet ?",
        answer:
          "Oui. Les écritures MCP des membres conservent au moins le dernier instantané de sécurité, dans la même limite de versions que l’historique ordinaire.",
      },
      {
        question: "Comment l’IA intégrée est-elle facturée ?",
        answer:
          "L’activation de l’accès à vie inclut 1 000 credits. L’assistant IA et les modèles de la plateforme consomment des credits selon l’utilisation réelle. Les canaux LLM personnels sont désactivés et les modèles sont configurés par l’administrateur.",
      },
      {
        question: "Comment les publications et couvertures IA sont-elles facturées ?",
        answer:
          "Chaque synchronisation réussie d’un brouillon WeChat coûte 20 credits. Un échec libère la réservation. Chaque couverture IA générée avec succès coûte 20 credits supplémentaires. Un X Article coûte 20 credits à la publication, y compris si un brouillon X est créé mais que sa publication échoue. Une exemption MCP WeChat exige une autorisation spécifique de l’opérateur. Les couvertures IA restent facturées séparément.",
      },
      {
        question: "Quels sont les prérequis des intégrations ?",
        answer:
          "Les brouillons WeChat, couvertures IA, la synchronisation Feishu, les dépôts privés Hub et Fork nécessitent l’accès à vie. Activez la fonction et associez ou autorisez la plateforme. L’IA et les publications payantes exigent aussi assez de credits et un service configuré. X exige une connexion, une plateforme activée et une autorisation X, avec assez de credits pour les Articles. La synchronisation Feishu va de Koinote vers Feishu.",
      },
      {
        question: "Quelles sont les limites de stockage et des instantanés ?",
        answer:
          "Les comptes gratuits peuvent enregistrer et mettre à jour 1 instantané de configuration chiffré. Les membres peuvent en enregistrer plusieurs dans leur quota. Documents, images, instantanés, sessions Agent et Skills occupent le stockage selon les règles existantes. L’extension Hub réserve aussi de l’espace. Les bonus d’invitation s’ajoutent au quota de base.",
      },
    ],
  },
  mcpGuide: {
    faqs: [
      { question: "Comment connecter mon agent à mes notes Koinote ?", answer: "Ajoutez https://koinote.app/mcp à un client compatible Streamable HTTP et utilisez un jeton de document pour l’authentification Bearer. Créez ce jeton dans les paramètres, puis appelez list_documents pour vérifier la connexion." },
      { question: "Un compte gratuit peut-il lire ou modifier des notes via MCP ?", answer: "L’accès aux documents par MCP nécessite l’adhésion à vie et un jeton de document. L’accès aux dépôts nécessite aussi cette adhésion et un jeton distinct. Un compte gratuit peut accorder un accès temporaire en lecture seule à sa sauvegarde de configuration." },
      { question: "Quelle autorisation choisir si mon agent doit seulement consulter mes notes ?", answer: "Choisissez read pour autoriser la recherche et la lecture. Accordez write si l’agent doit modifier des documents. Vous pouvez révoquer le jeton dans les paramètres." },
      { question: "Puis-je connecter mon client MCP avec OAuth ?", answer: "Koinote MCP utilise des jetons Bearer et ne propose pas d’autorisation OAuth. Un client qui exige OAuth et ne permet pas d’envoyer un en-tête Bearer ne peut pas se connecter directement." },
      { question: "La recherche de notes via MCP utilise-t-elle des vecteurs ou le RAG ?", answer: "Non. L’outil search_documents cherche une suite de caractères dans le titre et le texte des documents, sans distinguer majuscules et minuscules. Essayez quelques mots consécutifs dont vous vous souvenez." },
    ],
    eyebrow: "Guide d’intégration MCP",
    title: "Autorisez vos agents à travailler avec vos documents",
    subtitle:
      "Connectez Codex, Claude Code, OpenCode, OpenClaw ou tout client MCP Streamable HTTP compatible à Koinote.",
    overviewTitle: "Fonctionnement",
    overviewBody:
      "Pour les outils documentaires habituels, le modèle est fourni par votre agent. Koinote gère l’autorisation, les outils, les conflits et l’audit ; la génération d’un résumé GEO utilise le modèle de la plateforme et consomme des credits. Après avoir lié Feishu, un jeton d’écriture peut aussi appeler sync_document_to_feishu pour créer ou mettre à jour un document Feishu.",
    setupTitle: "Avant de commencer",
    setupSteps: [
      {
        title: "Activez l’offre à vie",
        desc: "MCP est un avantage de l’offre à vie.",
      },
      {
        title: "Créez un jeton",
        desc: "Choisissez lecture seule, lecture-écriture ou publication seule, avec une durée limitée ou permanente.",
      },
      {
        title: "Configurez le client",
        desc: "Utilisez la méthode correspondante pour https://koinote.app/mcp.",
      },
    ],
    clientsTitle: "Connexion des agents",
    clientsSubtitle:
      "Un jeton est un identifiant de compte. Gardez-le dans une variable d’environnement ou un stockage sécurisé, jamais dans Git.",
    clientDescriptions: [
      "Déclarez le MCP dans ~/.codex/config.toml, lisez le jeton depuis l’environnement, puis redémarrez Codex.",
      "Ajoutez le serveur HTTP et son en-tête Bearer avec la CLI Claude Code.",
      "Déclarez un MCP remote dans opencode.json et injectez l’en-tête depuis l’environnement.",
      "Enregistrez le serveur avec la CLI OpenClaw, puis vérifiez-le avec doctor.",
      "WorkBuddy et les autres clients doivent accepter Streamable HTTP et un en-tête Authorization.",
    ],
    tokenPlaceholder: "Remplacez l’exemple par le jeton du tableau de bord",
    verifyLabel: "Exemples à essayer",
    usageTitle: "Utilisation depuis un agent",
    usageBody:
      "Aucune syntaxe spéciale n’est requise. Demandez simplement à l’agent d’utiliser Koinote et précisez le document pour les remplacements ou la corbeille. Après avoir lié Feishu, demandez-lui d’appeler sync_document_to_feishu pour effectuer une synchronisation à sens unique de Koinote vers Feishu. Avec un jeton de publication seule, demandez à l’agent d’envoyer un document nommé vers les brouillons du compte WeChat lié ou de générer et gérer son résumé GEO ; demandez explicitement l’inclusion du GEO lors de l’envoi.",
    prompts: [
      "Liste mes cinq documents Koinote modifiés le plus récemment.",
      "Rédige un article sur le travail à distance et enregistre-le dans Koinote.",
      "Trouve « Checklist de lancement » et ajoute une section de bilan.",
      "Place « Ancien brouillon » dans la corbeille sans suppression définitive.",
    ],
    permissionsTitle: "Permissions et suppression",
    permissions: [
      "Les jetons en lecture seule peuvent lister, rechercher et lire les documents et l’historique.",
      "Les jetons en écriture peuvent créer, ajouter, mettre à jour, restaurer et gérer la corbeille ; après liaison de Feishu, ils peuvent aussi appeler sync_document_to_feishu pour créer ou mettre à jour un document Feishu.",
      "Les jetons de publication seule peuvent lire les documents et appeler push_wechat_draft pour créer un brouillon WeChat, sans modifier ni supprimer les documents Koinote.",
      "Les jetons d’écriture et de publication seule peuvent générer ou gérer un résumé GEO WeChat ; le modèle intégré consomme des credits et les brouillons l’omettront sauf demande explicite.",
      "Un agent ne peut pas supprimer définitivement un document ; cette action reste dans l’interface web.",
      "Chaque jeton peut être révoqué et cesse de fonctionner à son expiration ou à la fin de l’adhésion.",
    ],
    tokensCta: "Créer un jeton MCP",
    historyCta: "Comprendre le versionnage",
    pricingCta: "Voir les avantages",
  },
  versionGuide: {
    eyebrow: "Guide du contrôle de version",
    title: "Gardez chaque modification importante récupérable",
    subtitle:
      "Découvrez comment Koinote conserve les versions, coordonne le navigateur et les agents, puis restaure un contenu après une erreur.",
    overviewTitle: "Fonctionnement de l’historique",
    overviewBody:
      "Les modifications du navigateur et de MCP partagent les mêmes révisions et règles d’historique. Les versions facilitent la récupération, tandis que les révisions empêchent un ancien contenu d’écraser silencieusement le nouveau.",
    availabilityTitle: "Adhésion et limites",
    availabilityBody:
      "L’historique est réservé aux membres à vie. Chaque document peut conserver 1 à 100 versions, avec une limite commune de 100 pour tout le compte ; les plus anciennes sont supprimées en premier.",
    featuresTitle: "Fonctions principales",
    features: [
      {
        title: "Instantanés regroupés",
        desc: "Les modifications web sont regroupées dans le temps au lieu de créer une version à chaque sauvegarde automatique.",
      },
      {
        title: "Limites flexibles",
        desc: "Activez ou désactivez l’historique et choisissez de 1 à 100 versions par document.",
      },
      {
        title: "Instantané de sécurité",
        desc: "Même sans historique MCP complet, le dernier état récupérable est gardé avant un remplacement par un agent.",
      },
      {
        title: "Détection des conflits",
        desc: "Une écriture exige la dernière révision ; une version périmée échoue au lieu d’écraser le contenu récent.",
      },
      {
        title: "Restauration réversible",
        desc: "L’état actuel est sauvegardé avant de restaurer une ancienne version.",
      },
    ],
    webTitle: "Consulter et restaurer sur le Web",
    webSteps: [
      "Ouvrez l’historique depuis la barre d’outils de l’éditeur pour voir les versions du document courant.",
      "Chaque version indique son heure et sa source : éditeur web, agent MCP ou restauration.",
      "Une restauration rend l’ancienne version courante tout en conservant l’état précédent comme point de récupération.",
    ],
    mcpTitle: "Règles pour les écritures MCP",
    mcpRules: [
      "Choisissez séparément si les écritures des agents conservent l’historique complet.",
      "Désactiver l’historique complet ne supprime pas l’instantané de sécurité avant un remplacement intégral.",
      "Les clients MCP autorisés en écriture peuvent lire et modifier ces règles ; les jetons en lecture seule peuvent seulement les consulter.",
    ],
    safetyTitle: "Réglages recommandés",
    safetyBody:
      "Gardez l’historique et l’historique MCP complet pour les documents importants. Ajustez la limite par document en tenant compte des 100 versions partagées par le compte, et demandez à l’agent de lire la dernière révision avant un remplacement.",
    settingsCta: "Régler l’historique",
    mcpCta: "Voir l’intégration MCP",
    pricingCta: "Voir les avantages",
  },
  wechatGuide: {
    eyebrow: "Configuration d’un compte officiel WeChat",
    title: "Associer un compte et enregistrer les articles en brouillon",
    subtitle:
      "Associez jusqu’à 5 comptes officiels dans Koinote sur le web ou le bureau, puis enregistrez chaque article mis en forme dans les brouillons du compte choisi.",
    prerequisitesTitle: "Avant de commencer",
    prerequisitesIntro:
      "Avant d’associer un compte, préparez ses autorisations WeChat et ses identifiants développeur. Ces étapes ne sont nécessaires qu’une fois par compte.",
    prerequisites: [
      "Un ou plusieurs comptes officiels WeChat vérifiés, avec accès aux API de brouillons et de médias.",
      "L’AppID et l’AppSecret du compte. Saisissez l’AppSecret uniquement dans le formulaire Koinote ; ne l’envoyez jamais par chat ou commentaire.",
      `L’IP actuelle de sortie de l’API WeChat de Koinote Cloud est ${WECHAT_CLOUD_EGRESS_IP} ; en auto-hébergement, utilisez l’adresse publique de sortie du serveur.`,
      "Un compte Koinote connecté avec un abonnement à vie ; l’association, la génération de couverture et l’envoi de brouillons sont disponibles pour les membres payants. Le mode local du bureau ne peut pas contacter WeChat ni générer de couverture.",
    ],
    platformTitle: "Configurer la plateforme développeur WeChat",
    platformIntro:
      "Autorisez d’abord le backend de Koinote à appeler les API WeChat, puis revenez dans Koinote pour saisir les identifiants. Les noms des menus peuvent évoluer, mais ces réglages restent dans la gestion des API.",
    platformSteps: [
      {
        title: "Ouvrir la plateforme développeur",
        desc: "Rendez-vous sur developers.weixin.qq.com/platform et connectez-vous comme administrateur du compte à associer.",
      },
      {
        title: "Ouvrir la gestion des API",
        desc: "Sélectionnez le compte officiel à associer, ouvrez la gestion des API et repérez les identifiants développeur ainsi que la liste blanche IP.",
      },
      {
        title: "Ajouter l’IP à la liste blanche",
        desc: `Pour Koinote Cloud, ajoutez ${WECHAT_CLOUD_EGRESS_IP} (IP de sortie de l’API WeChat) ; en auto-hébergement, ajoutez l’IP publique de sortie du serveur. Saisissez une adresse par ligne si WeChat le demande.`,
      },
      {
        title: "Préparer les identifiants",
        desc: "Copiez l’AppID et générez ou copiez l’AppSecret. WeChat peut ne l’afficher qu’une fois : enregistrez-le d’abord dans un gestionnaire de mots de passe.",
      },
    ],
    platformScreenshotAlt:
      "Liste blanche IP des API sur la page des clés de développement WeChat",
    platformScreenshotCaption:
      `IP de sortie WeChat actuelle de Koinote : ${WECHAT_CLOUD_EGRESS_IP}. Ajoutez-la à la liste blanche des API de chaque compte officiel associé.`,
    ipTitle: "Pourquoi l’IP de sortie est-elle nécessaire ?",
    ipBody:
      `WeChat vérifie le serveur qui effectue chaque requête API. Koinote appelle WeChat uniquement depuis son backend : la liste blanche doit donc contenir l’IP de sortie du serveur, pas celle de votre ordinateur. Pour Koinote Cloud, utilisez ${WECHAT_CLOUD_EGRESS_IP} ; en auto-hébergement, utilisez l’adresse publique de sortie du serveur.`,
    koinoteTitle: "Associer et envoyer depuis Koinote",
    koinoteIntro:
      "Une fois les réglages WeChat terminés, associez le compte dans Koinote et enregistrez l’article comme brouillon depuis l’éditeur. Koinote ne publie jamais directement l’article : vous pouvez le vérifier dans WeChat avant publication.",
    koinoteSteps: [
      "Ouvrez Koinote dans votre navigateur ou sur le bureau et connectez-vous avec un compte membre à vie.",
      "Dans Réglages → WeChat, saisissez un libellé, l’AppID et l’AppSecret de chaque compte. Vous pouvez en associer jusqu’à 5 et en choisir un par défaut.",
      "Ouvrez un document, choisissez Exporter vers les plateformes sociales, sélectionnez WeChat puis Synchroniser avec les brouillons du compte. Choisissez le compte cible dans le panneau ; à défaut, Koinote utilise le compte par défaut.",
      "La couverture est facultative. Si vous voulez une couverture IA, saisissez un prompt et choisissez 2.35:1 ou 1:1. Chaque couverture générée avec succès coûte 20 credits ; une nouvelle génération est facturée séparément.",
      "Vous pouvez enregistrer le brouillon WeChat sans générer de couverture IA, puis choisir la couverture par défaut ou une image de l’article. Les images de l’article sont transférées avant la création du brouillon ; Koinote ne publie jamais directement l’article.",
    ],
    billingTitle: "Coût et accès",
    billingBody:
      "L’association du compte ne consomme aucun credit ; chaque synchronisation de brouillon réussie coûte 20 credits et les échecs ne sont pas facturés. L’association et l’envoi de brouillons sont disponibles pour les membres payants. Une couverture IA réussie coûte 20 credits supplémentaires ; un échec n’est pas facturé. La génération nécessite aussi un abonnement à vie, un solde suffisant et un modèle d’image configuré pour le service.",
    troubleshootingTitle: "Résoudre les problèmes courants",
    troubleshooting: [
      {
        problem: "L’IP du backend n’est pas autorisée",
        solution:
          `Retournez dans la gestion des API de la plateforme développeur WeChat. Koinote Cloud utilise ${WECHAT_CLOUD_EGRESS_IP} ; en auto-hébergement, ajoutez l’IP publique de sortie du serveur, pas celle de votre ordinateur.`,
      },
      {
        problem: "Le compte n’a pas accès aux API",
        solution:
          "Vérifiez que le compte est certifié et dispose des API de brouillons et de médias. Certains types de comptes doivent activer ces droits côté WeChat.",
      },
      {
        problem: "Le modèle est indisponible ou le solde est insuffisant",
        solution:
          "Vérifiez qu’au moins 20 credits sont disponibles. Si le modèle reste indisponible, contactez l’administrateur Koinote.",
      },
      {
        problem: "Une image de l’article ne peut pas être transférée",
        solution:
          "Revenez à l’éditeur, attendez la fin de la synchronisation des images, puis réessayez. En cas d’échec, Koinote tente de supprimer la couverture nouvellement envoyée.",
      },
    ],
    securityTitle: "Rappels de sécurité",
    securityBody:
      "L’AppSecret est chiffré sur le serveur Koinote ; il n’est pas conservé en clair par le client et n’est pas envoyé au fournisseur du modèle de couverture. Ne le mettez jamais dans un document, un commentaire ou une capture. En cas de doute, réinitialisez-le dans WeChat puis associez à nouveau le compte dans Koinote.",
    backToDocs: "Retour à la documentation",
    openGuide: "Lire le guide de configuration WeChat",
    openEditor: "Ouvrir l’éditeur",
    openPlatform: "Ouvrir la plateforme développeur WeChat",
    pricingCta: "Voir l’offre et les credits",
    footerNote:
      "En cas d’échec, vérifiez l’IP de sortie, l’AppID/AppSecret et les permissions API du compte avant de réessayer.",
  },
  aiGuide: {
    eyebrow: "Assistant IA intégré",
    title: "Guide de l’assistant IA intégré",
    subtitle: "L’assistant IA intégré aide à réviser et organiser vos documents. Appelé Koi AI dans l’application, il nécessite un abonnement à vie, Internet et des credits.",
    checks: [
      { title: "Donner des instructions dans la barre latérale", desc: "Ouvrez Koi AI dans l’éditeur et décrivez la modification souhaitée, par exemple raccourcir l’introduction en conservant chiffres et citations. Vous pouvez nommer des documents accessibles comme références. Chaque article possède sa conversation, avec des modifications limitées à cet article, sa couverture et son résumé GEO." },
      { title: "Examiner les différences et annuler", desc: "Comparez la proposition à l’original, puis approuvez ou refusez. La barre latérale exige toujours votre approbation. Vous pouvez annuler une modification appliquée. Si cela écraserait des changements ultérieurs, l’annulation est bloquée afin de vérifier la dernière version et demander une nouvelle proposition." },
      { title: "Utiliser la conversation du bas", desc: "Ouvrez l’assistant en bas de l’écran pour rechercher et lire des documents, puis demander leur création, modification ou déplacement et gérer des dossiers. La conversation suit l’autorisation choisie, vos droits d’accès et le périmètre de la tâche." },
      { title: "Organiser documents et dossiers", desc: "Choisissez l’organisation IA dans le menu d’organisation de la liste des documents. La conversation du bas s’ouvre avec une demande préremplie. Vérifiez-la et envoyez-la pour obtenir un plan de dossiers et de déplacements par thème. Examinez les destinations et les opérations, puis appliquez selon l’autorisation de la conversation." },
      { title: "Valider chaque modification", desc: "Choisissez Valider chaque modification dans la conversation du bas pour examiner les différences ou la liste des opérations avant de les approuver. Vous pouvez refuser une proposition ou ajuster votre demande." },
      { title: "Valider pour moi", desc: "Avec Valider pour moi, une correction mineure unique ou un nouveau brouillon peut être approuvé automatiquement après les vérifications d’exécution. Les modifications importantes, incertaines ou groupées demandent votre validation." },
      { title: "Autorisation complète", desc: "L’option Autorisation complète applique directement les modifications permises dans le périmètre de la tâche et conserve les informations de restauration. Les droits d’accès et conflits de version sont vérifiés." },
      { title: "Utilisation du texte et credits", desc: "Les conversations, révisions et opérations d’organisation utilisent les modèles de la plateforme et consomment des credits selon l’usage réel. La réservation et le débit final sont affichés séparément dans les tâches. Une simple demande d’analyse peut aussi consommer des credits." },
      { title: "Générer et appliquer une couverture", desc: "L’application web actuelle permet de générer des couvertures. Chaque image générée avec succès coûte 20 credits supplémentaires, hors utilisation du texte. Prévisualisez l’image puis demandez de l’appliquer à l’article. Appliquer une image déjà générée ne facture pas une nouvelle génération et suit l’autorisation de la conversation." },
      { title: "Résumés GEO pour WeChat", desc: "Demandez de générer, modifier ou activer un résumé masqué pour un compte officiel WeChat. La génération du brouillon est facturée selon les tokens, en plus de la conversation. Approuver, refuser ou annuler ne facture pas de génération supplémentaire et ne rembourse pas la génération. Un résumé à jour peut être réutilisé gratuitement. Seule l’autorisation complète permet l’application directe, les autres modes exigent une approbation." },
    ],
    caseEyebrow: "Une revue réelle",
    caseTitle:
      "Cas réel : « L’éditeur Markdown à 1 000 $ devient open source »",
    caseIntro:
      "Cet article d’annonce produit contenait 18 paragraphes. La revue a conservé sa voix personnelle et son message central, corrigé quelques détails d’expression et ajouté la hiérarchie qui manquait. Les chiffres et exemples suivants proviennent d’une revue réelle effectuée le 19 août 2026.",
    caseSourceCta: "Lire l’article historique original",
    caseCarouselLabel: "Cas de revue réel",
    casePrevious: "Afficher la dimension précédente",
    caseNext: "Afficher la dimension suivante",
    caseFacts: [
      { label: "Force du titre", value: "76 / 100" },
      { label: "Suggestions de texte", value: "3" },
      { label: "Suggestions de structure", value: "6" },
      { label: "Coût réel", value: "3 credits" },
    ],
    caseTitleReviewTitle:
      "76 points : précis, intrigant et confirmé par l’article",
    caseTitleReviewBody:
      "Le chiffre concret de 1 000 $ crée une forte curiosité et l’article explique réellement cette dépense en tokens, sans exagération. « Open source » ajoute un second bénéfice. Ne pas nommer directement l’IA conserve un suspense raisonnable : le titre reste clair, précis et crédible sans nécessiter de réécriture forcée.",
    caseContentTitle: "Suggestion de texte : alléger une phrase surchargée",
    caseContentBody:
      "La phrase initiale relie par des virgules trois idées : pourquoi le service est gratuit, l’absence de frais de bande passante et la capacité de stockage qui en résulte. Couper après les frais de bande passante clarifie le lien de cause à effet sur mobile sans changer les mots de l’auteur.",
    beforeLabel: "Original",
    afterLabel: "Suggestion",
    caseBefore:
      "所以目前是完全免费的，感谢赛博菩萨 cloudflare 低廉的存储价格，并且还免流量费，让我能为每个用户设置 500MB 的存储空间，对于大多数轻量级用户来说，这个容量应该完全够用了。",
    caseAfter:
      "所以目前是完全免费的，感谢赛博菩萨 cloudflare 低廉的存储价格，并且还免流量费。这让我能为每个用户设置 500MB 的存储空间，对于大多数轻量级用户来说，这个容量应该完全够用了。",
    caseStructureTitle:
      "Suggestion de structure : diagnostiquer avant de hiérarchiser",
    caseStructureBody:
      "Les 18 paragraphes étaient initialement au même niveau. L’analyse en six dimensions a identifié la hiérarchie et l’emphase comme points les plus faibles, puis proposé des sections distinctes pour le lancement, l’open source et la suite.",
    caseDimensions: [
      { label: "Hiérarchie", score: 30 },
      { label: "Lisibilité", score: 68 },
      { label: "Emphase", score: 40 },
      { label: "Rythme", score: 58 },
      { label: "Modularité", score: 55 },
      { label: "Mobile", score: 72 },
    ],
    caseChangesTitle: "Suggestions concrètes et différences Markdown",
    caseChanges: [
      {
        before:
          "今天非常欣喜地宣布，koinote（锦鲤笔记）的 1.0 已经完成并且上线了，欢迎大家试用，多提意见。",
        after:
          "## 今天非常欣喜地宣布，koinote（锦鲤笔记）的 1.0 已经完成并且上线了，欢迎大家试用，多提意见。",
        reason:
          "Cette phrase est le cœur de l’annonce de la version 1.0. La transformer en H2 permet de repérer immédiatement le début de la section de lancement.",
      },
      {
        before: "并且完整的代码库也都开源了：",
        after: "### 并且完整的代码库也都开源了：",
        reason:
          "Le dépôt est un sous-thème de l’annonce. Un H3 le place sous la section 1.0 et rend la hiérarchie parent-enfant explicite.",
      },
      {
        before: "欢迎各位大佬多提 issue 和 PR。",
        after: "欢迎各位大佬多提 issue 和 PR。\n\n---",
        reason:
          "L’invitation à contribuer se termine ici et le paragraphe suivant passe au bilan des coûts. Un séparateur marque clairement ce changement de sujet.",
      },
      {
        before: "下一步打算完善一下会员体系，之后就是大家都期待的 AI 能力了。",
        after:
          "## 下一步打算完善一下会员体系，之后就是大家都期待的 AI 能力了。",
        reason:
          "Le texte passe de l’état actuel du produit aux projets d’adhésion et d’IA. Un H2 sépare la feuille de route de la présentation précédente.",
      },
      {
        before: "关于 AI 这块，不知道大家都有哪些点子呢？",
        after: "> **关于 AI 这块，不知道大家都有哪些点子呢？**",
        reason:
          "C’est la question la plus directe de l’article. Une citation mise en valeur évite qu’elle disparaisse lors d’une lecture rapide et encourage les réponses.",
      },
      {
        before:
          "所以欢迎给我留言，说说你们想要的功能，如果评估合理的话，一定都会加上的。",
        after:
          "> **所以欢迎给我留言，说说你们想要的功能，如果评估合理的话，一定都会加上的。**",
        reason:
          "Cette dernière phrase est le véritable appel à l’action. L’isoler transforme une explication ordinaire en demande finale claire.",
      },
    ],
    caseSafetyTitle:
      "Les neuf suggestions ont été appliquées après confirmation",
    caseSafetyBody:
      "La revue a produit trois suggestions de texte et six de structure. Koinote a conservé le résultat sans modifier le brouillon avant la confirmation de l’auteur ; les neuf suggestions ont finalement été appliquées pour 3 credits.",
    caseSafetyItems: [
      "Chaque proposition montre l’original, la modification et sa raison, sans changement silencieux.",
      "Si le document évolue pendant l’analyse, les suggestions restent disponibles avec un avertissement indiquant qu’elles peuvent ne plus refléter la dernière version ; la correspondance du texte source protège les ajouts récents.",
      "L’application des changements IA crée un point de récupération complet pour comparer ou restaurer.",
      "L’historique garde le résumé, les notes, l’état des suggestions et les credits réellement consommés.",
    ],
    caseOriginalEyebrow: "Archive historique de l’assistant IA intégré",
    caseOriginalTitle: "烧了一千刀的在线 markdown，开源了",
    caseOriginalDescription: "Cet article chinois a été enregistré avant une revue de l’ancien système IA le 19 août 2026. Le texte et les images sont archivés. Les scores et frais historiques concernent cette revue. Le guide actuel explique l’assistant sur instructions.",
    caseOriginalBack: "Retour au guide de l’assistant IA intégré",
    faqTitle: "Questions fréquentes",
    faqs: [
      { question: "Comment l’assistant IA intégré peut-il m’aider à retravailler un article ?", answer: "Il peut réviser l’article ouvert en suivant vos consignes. Dans la barre latérale, demandez par exemple de raccourcir l’introduction tout en conservant les chiffres, puis relisez la modification proposée." },
      { question: "Qui peut utiliser l’assistant IA intégré ?", answer: "Les membres à vie peuvent utiliser l’assistant en se connectant à leur compte avec un accès à Internet. Il est indisponible en mode entièrement local. Le compte gratuit permet toujours de rédiger, synchroniser, exporter et partager des notes." },
      { question: "Que se passe-t-il si je change d’article ?", answer: "Chaque article possède sa conversation. Rouvrez Koi AI pour retrouver ses tâches et propositions. La conversation du bas possède ses propres sessions et autorisations." },
      { question: "Refuser ou annuler rembourse-t-il les credits ?", answer: "L’utilisation déjà effectuée du modèle reste facturée. La génération réussie d’une couverture et la génération d’un brouillon GEO ont déjà engagé leurs frais. Refuser leur application ou annuler une modification ne rembourse pas ces frais. Consultez le relevé de la tâche." },
      { question: "Comment les références sont-elles utilisées ?", answer: "Vous pouvez indiquer à l’assistant un document auquel vous avez accès pour que le modèle cloud s’y réfère. L’assistant cherche dans les titres et le texte des notes de votre compte. Le modèle peut donc aussi recevoir les titres et des extraits d’autres notes qui correspondent à la recherche. Depuis la barre latérale, l’assistant peut modifier uniquement l’article ouvert, sa couverture et son résumé GEO." },
    ],
    pricingCta: "Voir l’offre et les credits",
  },
  docsCenter: {
    eyebrow: "Documentation produit",
    title: "Du premier document à un flux de rédaction complet",
    subtitle: "Retrouvez l’édition, la migration, le partage, l’application de bureau, l’assistant IA intégré et la sécurité des données. MCP et le versionnage ont des guides dédiés.",
    quickStartTitle: "Commencer à écrire en cinq minutes",
    quickStartSteps: [
      {
        title: "Créer ou importer du contenu",
        desc: "Créez un document vide ou importez des fichiers .md, des dossiers et une archive ZIP Koinote depuis Mes documents.",
      },
      {
        title: "Organiser documents et dossiers",
        desc: "Utilisez l’arborescence, les onglets et les dossiers. Appuyez sur ⌘K / Ctrl+K pour rechercher dans tous les titres et contenus.",
      },
      {
        title: "Rédiger et ajouter des images",
        desc: "L’éditeur affiche le rendu et enregistre automatiquement. Collez, déposez ou choisissez une image pour insérer un lien hébergé stable.",
      },
      {
        title: "Partager, exporter ou publier",
        desc: "Créez un lien en lecture seule, exportez en Markdown, HTML, Word ou PDF, ou préparez le contenu pour WeChat, Zhihu et X.",
      },
    ],
    workflowsTitle: "Parcourir par flux de travail",
    workflows: [
      {
        title: "Édition et organisation",
        desc: "Une expérience Markdown à panneau unique pensée pour les textes longs.",
        items: [
          "Rendu direct, sauvegarde automatique et raccourci de sauvegarde",
          "Dossiers, onglets, plan et organisation intelligente des documents racine",
          "Recherche globale dans les titres et le contenu avec surlignage",
          "Corbeille de 30 jours avec restauration ou suppression définitive",
        ],
      },
      {
        title: "Images et migration",
        desc: "Importez ou exportez les documents avec leurs images, sans verrouillage.",
        items: [
          "Coller, déposer ou sélectionner des images à envoyer",
          "Importer des .md, dossiers et ZIP contenant des images",
          "Compresser les grandes images dans le navigateur avant l’envoi",
          "Exporter tous les documents et images dans un ZIP de migration",
        ],
      },
      {
        title: "Partage et publication",
        desc: "Passez d’un brouillon privé à la lecture publique et à la diffusion.",
        items: [
          "Lien aléatoire ou mot de passe d’au moins six caractères",
          "Titre dynamique, carte OpenGraph et compteur de lectures",
          "Copie indépendante d’un document vers le Koinote du lecteur",
          "Export adapté à WeChat Official Accounts, Zhihu et X",
        ],
      },
      {
        title: "Application de bureau",
        desc: "Édition locale, synchronisation et mises à jour sur macOS et Windows.",
        items: [
          "Versions Apple Silicon, Mac Intel et Windows x64",
          "Édition et collage d’images hors ligne, puis synchronisation automatique",
          "Détection des changements distants et choix de la version en cas de conflit",
          "Vérification périodique des mises à jour GitHub Releases",
        ],
      },
      {
        title: "Assistant IA intégré",
        desc: "Donnez vos instructions dans la barre latérale ou la conversation du bas, puis validez selon l’autorisation choisie.",
        items: [
          "Réviser l’article ouvert avec des documents accessibles comme références",
          "Comparer, approuver, refuser ou annuler les modifications appliquées",
          "Lancer l’organisation des documents et dossiers depuis le menu",
          "Credits selon l’usage des modèles, avec génération de couvertures et GEO facturée séparément",
        ],
      },
      {
        title: "Compte et sécurité des données",
        desc: "Contrôlez les sessions, récupérez l’accès et déplacez ou supprimez vos données.",
        items: [
          "Réinitialiser ou modifier le mot de passe et fermer les autres sessions",
          "Historique configurable et protection contre les conflits",
          "Exporter une archive avant de supprimer le compte",
          "Limiter, expirer, afficher et révoquer les jetons MCP",
        ],
      },
    ],
    modesTitle: "Le mode local n’est pas le mode hors ligne",
    modesSubtitle:
      "Les deux permettent d’écrire sans connexion, mais l’identité, le réseau et la propriété des données diffèrent.",
    modes: [
      {
        title: "Mode hors ligne",
        desc: "Vous êtes connecté au compte mais sans réseau. Documents et images restent sur l’appareil, puis sont envoyés et synchronisés au retour de la connexion.",
      },
      {
        title: "Mode local",
        desc: "Aucune connexion au compte ni requête réseau. Un mot de passe local chiffre documents, noms de dossiers et images avant stockage dans SQLite.",
      },
      {
        title: "Importer les données locales",
        desc: "Après connexion, vérifiez le mot de passe local pour copier ces données dans le compte. Les deux ensembles restent ensuite indépendants.",
      },
    ],
    deepDiveTitle: "Guides détaillés",
    aiTitle: "Assistant IA intégré",
    aiDescription: "L’assistant IA intégré aide à réviser et organiser vos documents. Appelé Koi AI dans l’application, il nécessite un abonnement à vie, Internet et des credits.",
    mcpTitle: "Autoriser les agents à utiliser les documents Koinote",
    mcpDescription:
      "Configurez MCP Streamable HTTP pour Codex, Claude Code, OpenCode, OpenClaw et d’autres clients, avec permissions et exemples d’utilisation.",
    versionTitle: "Historique, différences et restauration",
    versionDescription:
      "Comprenez les limites, instantanés de sécurité, conflits de révision et la comparaison ou restauration des versions web et Agent.",
    xTitle: "Assistant de navigateur X",
    xDescription:
      "Découvrez où trouver auth_token et ct0 et comment démarrer l’assistant local dans l’application.",
    readGuide: "Lire le guide",
    safetyTitle: "Conseil de migration",
    safetyBody:
      "La synchronisation et l’historique ne remplacent pas votre propre sauvegarde longue durée. Exportez régulièrement un ZIP avec les images ; le mode local n’ayant aucune copie cloud, cette précaution y est essentielle.",
    openEditor: "Ouvrir l’éditeur",
    manageDocuments: "Gérer et migrer les documents",
    downloadDesktop: "Télécharger l’application",
  },
  auth: {
    humanVerification: "Vérification humaine",
    humanVerificationLoading: "Effectuez le contrôle de sécurité avant de demander un code par e-mail.",
    humanVerificationPassed: "Vérification humaine réussie.",
    humanVerificationExpired: "Le contrôle a expiré. Veuillez réessayer.",
    humanVerificationUnavailable: "Le contrôle de sécurité ne peut pas être chargé. Veuillez réessayer.",
    retryHumanVerification: "Réessayer le contrôle",
    loginTitle: "Bon retour",
    loginSubtitle: "Connectez-vous pour continuer à écrire",
    registerTitle: "Créer votre compte",
    registerSubtitle: "Inscrivez-vous et commencez à écrire",
    username: "Nom d'utilisateur",
    usernamePlaceholder: "Choisissez un nom",
    email: "E-mail",
    emailPlaceholder: "vous@exemple.com",
    identifier: "Nom d'utilisateur ou e-mail",
    identifierPlaceholder: "Nom d'utilisateur ou e-mail",
    password: "Mot de passe",
    passwordPlaceholderLogin: "Saisissez votre mot de passe",
    passwordPlaceholderRegister: "Au moins 6 caractères",
    confirmPassword: "Confirmer le mot de passe",
    confirmPasswordPlaceholder: "Saisissez à nouveau le mot de passe",
    verificationCode: "Code de vérification de l’e-mail",
    verificationCodePlaceholder: "Code à 6 chiffres",
    sendVerificationCode: "Envoyer le code",
    resendVerificationCode: "Renvoyer",
    sendingVerificationCode: "Envoi…",
    verificationSent: "Code envoyé. Consultez votre boîte de réception.",
    verificationMockFilled:
      "Le code de test local a été saisi automatiquement.",
    emailVerificationRequired:
      "Votre mot de passe est correct. Vérifiez votre e-mail pour continuer.",
    verifyEmailTitle: "Adresse e-mail non vérifiée",
    verifyEmailDescription:
      "Envoyez un code à l’adresse ci-dessous. Vous serez connecté après la vérification.",
    verifyAndLogin: "Vérifier et se connecter",
    backToLogin: "Retour à la connexion",
    submitLogin: "Se connecter",
    submitRegister: "S'inscrire",
    processing: "Traitement…",
    noAccount: "Pas encore de compte ?",
    hasAccount: "Vous avez déjà un compte ?",
    toRegister: "S'inscrire",
    toLogin: "Se connecter",
    passwordMismatch: "Les deux mots de passe ne correspondent pas",
    requestFailed: "Échec de la requête, veuillez réessayer",
    orDivider: "ou",
    continueWithGoogle: "Continuer avec Google",
    continueWithGitHub: "Continuer avec GitHub",
    emailRegistration: "S’inscrire par e-mail",
    collapseEmailRegistration: "Masquer l’inscription par e-mail",
    invitationCode: "Code d’invitation (facultatif)",
    invitationCodePlaceholder: "Saisissez un code de 16 caractères",
    invitationRewardTitle: "Un ami vous offre 500 Mo de stockage",
    invitationBonusHint:
      "Valable avec Google, GitHub ou l’e-mail. Votre ami recevra également 500 Mo après votre inscription.",
    haveInvitationCode: "Vous avez un code d’invitation ?",
    forgotPassword: "Mot de passe oublié ?",
    resetPasswordTitle: "Réinitialiser le mot de passe",
    resetPasswordDescription:
      "Saisissez l’adresse e-mail du compte. Le résultat affiché reste identique, que cette adresse existe ou non.",
    newPassword: "Nouveau mot de passe",
    resetPasswordSubmit: "Réinitialiser le mot de passe",
    resetPasswordSuccess:
      "Mot de passe réinitialisé. Connectez-vous avec le nouveau mot de passe ; les anciennes sessions sont invalidées.",
    resetCodeSent:
      "Si cette adresse correspond à un compte avec mot de passe, un code a été envoyé. Consultez votre boîte de réception.",
  },
  security: {
    title: "Sécurité du compte",
    description:
      "Changer le mot de passe conserve cette session et invalide immédiatement les anciennes sessions ailleurs.",
    desktopDescription:
      "Le changement de mot de passe et la révocation des sessions sont des actions sensibles qui s’ouvrent dans le navigateur système.",
    manageOnWeb: "Gérer sur le Web",
    oauthOnly:
      "Ce compte utilise actuellement Google ou GitHub et ne possède pas de mot de passe Koinote à modifier.",
    currentPassword: "Mot de passe actuel",
    newPassword: "Nouveau mot de passe",
    confirmPassword: "Confirmer le nouveau mot de passe",
    changePassword: "Changer le mot de passe",
    changingPassword: "Modification…",
    passwordChanged:
      "Mot de passe modifié. Les anciennes sessions sur les autres appareils ont été déconnectées.",
    sessionsTitle: "Sessions de connexion",
    sessionsDescription:
      "Conservez ce navigateur connecté et déconnectez immédiatement les autres appareils.",
    invalidateSessions: "Déconnecter les autres appareils",
    invalidatingSessions: "Déconnexion…",
    sessionsInvalidated:
      "Les anciennes sessions sur les autres appareils ont été déconnectées.",
  },
  accountDeletion: {
    title: "Supprimer le compte",
    description:
      "Cette action est irréversible. Exportez d’abord les documents et images à conserver.",
    immediate:
      "Le compte, les documents, versions, partages, jetons MCP, l’association WeChat et les images synchronisées sont immédiatement mis en suppression.",
    membership:
      "L’abonnement à vie prend fin avec le compte. La suppression ne déclenche pas de remboursement automatique ; vos droits légaux restent applicables.",
    paymentRecords:
      "Les données de paiement minimales nécessaires à la fiscalité, aux litiges et à la lutte contre la fraude sont dissociées du compte et conservées conformément à la loi.",
    feedbackRecords:
      "Le texte des commentaires, la page source et les informations client sont dissociés du compte puis conservés pour le diagnostic et l’amélioration du produit ; ils peuvent toujours contenir les données personnelles que vous avez saisies.",
    confirmLabel: "Saisissez l’adresse actuelle {email} pour confirmer",
    finalConfirmation:
      "Supprimer ce compte immédiatement ? Cette action est irréversible.",
    deleteButton: "Supprimer définitivement le compte",
    deleting: "Suppression…",
    mismatch: "L’adresse saisie ne correspond pas à ce compte.",
    paymentPending:
      "Un paiement est encore en cours. Attendez sa fin ou contactez l’assistance avant de supprimer le compte.",
    unavailable:
      "Impossible de fermer le paiement en toute sécurité pour le moment. Réessayez plus tard.",
    failed: "La suppression du compte a échoué. Réessayez plus tard.",
    localCleanupFailed:
      "Le compte cloud a été supprimé, mais certaines données hors ligne n’ont pas pu être effacées de cet appareil. Les jetons serveur sont invalides ; quittez l’application et supprimez manuellement ses données locales.",
  },
  storage: {
    agentAllocated: "Allocation aux dépôts",
    title: "Stockage cloud",
    documents: "Documents",
    config: "Configuration",
    images: "Images",
    usedOf: "{used} sur {quota} utilisés",
    remaining: "{remaining} restants",
    nearLimitHint:
      "Il vous reste peu d'espace cloud. Supprimez définitivement les documents inutiles depuis la corbeille pour en libérer.",
    fullHint:
      "Le stockage cloud est plein : impossible d'enregistrer de nouveaux documents ou images. Supprimez définitivement les documents inutiles depuis la corbeille.",
    loading: "Chargement…",
    loadFailed: "Impossible de charger l'utilisation du stockage",
    quotaDialogTitle: "Stockage cloud plein",
    quotaDialogBody:
      "Vous avez utilisé {used} sur {quota} de stockage cloud, l'opération n'a donc pas abouti.",
    quotaDialogHint:
      "Les documents dans la corbeille occupent encore de l’espace. Après suppression définitive, les images non référencées sont nettoyées en arrière-plan.",
    quotaDialogDismiss: "J'ai compris",
    quotaDialogManage: "Voir l'utilisation",
  },
  membership: {
    title: "Koinote à vie",
    currentPlan: "Offre actuelle",
    freePlan: "Offre gratuite",
    activeBadge: "Actif",
    freeDescription:
      "Vous utilisez actuellement l’offre gratuite avec l’édition essentielle et la synchronisation cloud.",
    currentStorageBenefit: "{quota} de stockage cloud",
    freeCoreBenefit: "Édition essentielle et synchronisation cloud",
    currencyLabel: "Devise de paiement",
    currencyHint: "Stripe Checkout vous facturera dans la devise sélectionnée.",
    aiBenefit: "Optimisation IA",
    aiComingSoon:
      "Inclut 1 000 credits avec le modèle de la plateforme",
    purchase: "Obtenir l'accès à vie",
    redirecting: "Ouverture du paiement sécurisé…",
    activeTitle: "Abonnement à vie débloqué",
    activeDescription:
      "Votre compte bénéficie de 10 Go fixes de stockage cloud, de l’optimisation IA et de tous les avantages à vie.",
    checkoutSuccess: "Paiement confirmé. Votre abonnement à vie est actif.",
    checkoutPending:
      "Le paiement est encore en cours de confirmation. Vos droits seront mis à jour automatiquement.",
    checkoutDelayed:
      "Stripe traite encore ce paiement. Ne payez pas une seconde fois ; revenez plus tard ou contactez l’assistance si le débit reste sans effet.",
    checkoutCancelled: "Le paiement a été annulé. Vous n'avez pas été débité.",
    checkoutFailed: "Le paiement n'a pas abouti. Veuillez réessayer.",
  },
  agentCredits: {
    title: "Credits IA",
    description:
      "L’optimisation IA utilise le modèle de la plateforme et consomme des credits selon l’utilisation réelle.",
    membersOnly:
      "L’optimisation IA est réservée aux membres à vie et inclut 1 000 credits lors de la mise à niveau.",
    available: "{count} disponibles",
    estimatedCharge: "Débit estimé : {count} credits",
    loading: "Chargement des credits…",
    loadFailed: "Impossible de charger les credits. Réessayez.",
    balance: "Solde",
    reserved: "Débit estimé",
    availableLabel: "Disponibles",
    purchaseUnavailable:
      "L’achat de credits n’est pas configuré sur ce déploiement.",
    redirecting: "Ouverture du paiement sécurisé…",
    history: "Activité récente",
    checkoutSuccess: "Les credits ont été ajoutés à votre solde.",
    checkoutPending:
      "Paiement en cours de confirmation. Ne payez pas une seconde fois.",
    checkoutDelayed:
      "Stripe traite encore ce paiement. Ne payez pas une seconde fois ; revenez plus tard.",
    checkoutCancelled: "Achat annulé. Aucun débit n’a été effectué.",
    checkoutFailed: "L’achat n’a pas abouti. Réessayez.",
    transactionKinds: {
      membership_grant: "Bonus membre",
      purchase: "Achat",
      agent_usage: "Optimisation IA",
      adjustment: "Ajustement du solde",
      refund: "Remboursement",
    },
  },
  koi: {
    previewMultiHint: "Cette source contient plusieurs Skills. Seuls les Skills confirmés seront ajoutés à votre bibliothèque.",
    reviewedSubsetHint: "Les dépôts examinés ne proposent que les versions de Skills confirmées compatibles. Les autres Skills ou versions modifiées ne sont pas encore pris en charge. Une seule installation suffit pour les copies identiques d’un même dépôt.",
    installRuntimeNotice: "L'installation n'appelle aucun modèle, ne consomme aucun crédit et n'exécute aucun script.",
    articleUnavailable: "Le panneau d’article ne dispose pas de toutes les capacités nécessaires à ce Skill. Utilisez-le dans le chat inférieur.",
    uploadNewVersion: "Envoyer une nouvelle version",
    installSource: "Source d'installation",
    sourceGithub: "Depuis GitHub",
    sourceHub: "Depuis le Hub",
    githubUrlHint: "Les racines de dépôt, liens tree de sous-dossier et liens SKILL.md sont acceptés. Les dépôts privés utilisent votre identifiant enregistré.",
    githubUrlLabel: "Lien GitHub",
    githubAdvanced: "Avancé : saisir ref et sous-dossier séparément",
    githubRefLabel: "ref (branche ou étiquette)",
    githubPathLabel: "Sous-dossier",
    analyzeSource: "Résoudre la source",
    checkUpdate: "Vérifier les mises à jour",
    upToDate: "Déjà à jour.",
    manualOnly: "Cette source n'a pas d'amont à interroger ; utilisez « Envoyer une nouvelle version ».",
    sourceUnavailable: "La source a été retirée ou est inaccessible ; la version actuelle reste utilisable.",
    installToKoi: "Installer dans Koi AI",
    noInstallableSkills: "Ce dépôt ne contient aucun point d’entrée SKILL.md : aucun Skill à installer.",
    hubBrowse: "Parcourir le Hub",
    githubPrivateHint: "Enregistrez vos identifiants GitHub pour accéder aux dépôts privés.",
    githubCredentials: "Gérer les identifiants GitHub",
    updateAvailable: "Mise à jour disponible",
    checkingUpdate: "Vérification…",
    updateComparison: "Version actuelle {version} · {oldSize} → {newSize}. L’état d’activation est conservé ; les tâches en cours gardent leur version initiale.",
    confirmUpdate: "Confirmer la mise à jour",
    updateTitle: "Mettre à jour le skill",
    githubTokenRequired: agentWorkspaceFr.githubTokenRequired,
    githubTokenInvalid: agentWorkspaceFr.githubTokenInvalid,
    githubCredentialUnavailable: agentWorkspaceFr.githubCredentialUnavailable,
    githubRepositoryInvalid: agentWorkspaceFr.githubRepositoryInvalid,
    githubRepositoryUnavailable: agentWorkspaceFr.githubRepositoryUnavailable,
    githubArchiveInvalid: agentWorkspaceFr.githubArchiveInvalid,
    githubTemporarilyUnavailable: agentWorkspaceFr.githubTemporarilyUnavailable,
    githubRateLimited: agentWorkspaceFr.githubRateLimited,
    reject_missing_description: "Description du Skill manquante",
    alreadyInstalled: "Installé",
    installedCount: "Skills installés : {count}",
    viewSkills: "Voir les Skills",
    installStatusUnavailable: "Impossible de charger l’état de l’installation",
    analyzing: "Résolution…",
    autoSkillsDescription: "Autoriser Koi à découvrir et charger les Skills activés et compatibles dans le chat et le panneau d’article selon les besoins. Koi reste disponible si cette option est désactivée.",
    legacyTitle: "Ajouter les Skills de vos dépôts à Koi AI",
    legacyDescription: "{count} Skills trouvés dans vos dépôts. Le chat continue à les découvrir jusqu’à votre choix. Après la transition, Koi utilise uniquement les Skills installés et activés. Vos dépôts restent inchangés.",
    legacyAction: "Examiner et choisir les Skills",
    legacySkip: "Utiliser une bibliothèque vide",
    legacySkipConfirm: "Koi ne découvrira plus les Skills de vos dépôts. Vos dépôts restent inchangés et le chat reste disponible. Passer à une bibliothèque vide ?",
    legacyAutoDescription: "Autoriser le chat à découvrir les Skills des dépôts selon la règle actuelle. Après la migration, le chat et le panneau d’article utiliseront les Skills installés et activés selon les besoins.",
    legacyPreviewDescription: "Choisissez les Skills à conserver, puis confirmez la transition. Les autres ne seront plus utilisés automatiquement. Vos dépôts restent inchangés.",
    legacyAnalyzing: "Lecture et vérification de {count} Skills des dépôts. Vous pouvez annuler à tout moment…",
    legacyTimeout: "La lecture des Skills a expiré. Réessayez. Vos dépôts et le mode de bibliothèque restent inchangés.",
    legacyStorage: "Les Skills sélectionnés ajoutent {size} au stockage cloud, en plus des dépôts d’origine. Aucun Credit n’est débité.",
    legacyConfirm: "Migrer {count} Skills et continuer",
    legacyRequired: "Examinez les Skills de vos dépôts dans Mon espace → Koi AI avant de poursuivre l’installation.",
    sourceMigration: "Dépôt existant",
    entryBoth: "Disponible dans le chat et le panneau d’article",
    entryConversation: "Disponible uniquement dans le chat",
    autoSkillsTitle: "Utiliser automatiquement les Skills activés",
    backToSkills: "Retour aux Skills",
    binaryFileNoPreview: "Ce fichier binaire ou non UTF-8 ne peut pas être prévisualisé.",
    cancel: "Annuler",
    close: "Fermer",
    confirmInstall: "Installer {count} Skills",
    emptySkills: "Aucun Skill installé. Les capacités de base de Koi restent disponibles.",
    enableAfterInstall: "Activer les Skills nouvellement installés",
    autoSkillsOffInstallHint: "L’utilisation automatique des Skills est désactivée. Après l’installation, activez-la dans Mon espace → Koi AI et vérifiez que le Skill est activé. Les nouvelles tâches pourront alors le charger selon les besoins.",
    enabledToggle: "Activer",
    unavailableEnabledHint: "Le réglage activé est conservé, mais les nouvelles tâches ne peuvent pas utiliser cette compétence. Désactivez-la pour qu’elle reste désactivée si sa compatibilité est rétablie.",
    entryLabel: "Entrée",
    existingKeepsState: "Les Skills déjà installés conservent leur état d’activation.",
    fileCount: "{count} fichiers",
    fileLoadFailed: "Impossible de lire ce fichier. Réessayez.",
    fileLoading: "Lecture du fichier…",
    fileTooLarge: "Chaque fichier de Skill doit faire au plus 128 Kio.",
    filesLabel: "Fichiers",
    filterAllSources: "Toutes les sources",
    filterAllStates: "Tous les états",
    filterSource: "Filtrer par source",
    filterState: "Filtrer par état",
    folderChoose: "Choisir un dossier",
    folderCloudNotice: "« Envoyer et analyser » envoie uniquement les Skills choisis et leurs pièces jointes pour validation. Les fichiers temporaires sont supprimés après installation, annulation ou expiration (validité de l’aperçu : 24 heures).",
    folderDescription: "Choisissez le dossier d’un Skill ou un dossier parent. Sélectionnez les Skills localement avant d’envoyer leurs fichiers et pièces jointes en conservant les chemins relatifs.",
    folderEmpty: "Le dossier choisi ne contient aucun fichier exploitable.",
    folderImportLimit: "Limite de 512 fichiers et 8 Mio par import. Sélectionnez moins de Skills et réessayez.",
    folderSelectSkills: "Choisir les Skills à envoyer",
    formatLabel: "Format",
    formatPlain: "Format compatible",
    formatStandard: "Agent Skills",
    installNotGuaranteed: "Les Skills installés se chargent à la demande ; aucun n'est garanti à chaque tour.",
    installSkill: "Installer un Skill",
    installedLabel: "Installé le",
    installing: "Installation…",
    installingSlow: "L’installation prend plus de temps. En attente du résultat du serveur…",
    installResultUnknown: "Le résultat de l’installation n’est pas encore confirmé. Vérifiez son état ou réessayez avec la même sélection ; l’installation existante sera vérifiée d’abord.",
    checkInstallResult: "Vérifier le résultat",
    checkingInstallResult: "Vérification du résultat…",
    retryInstall: "Réessayer la même sélection",
    installCloseNotice: "Fermer cette fenêtre n’annule pas l’installation. Les Skills installés apparaîtront dans votre bibliothèque.",
    koiAnalysisFailed: "La source n'a pas pu être analysée. Ajustez la saisie et réessayez.",
    koiConflict: "Ces données ont changé ailleurs. Actualisez et réessayez.",
    koiFileTooLarge: "Un fichier dépasse la limite de 128 Kio.",
    koiGenericError: "L'action n'a pas abouti. Réessayez bientôt.",
    koiIncompatible: "Ce Skill est incompatible avec l'environnement Koi actuel.",
    koiLoginRequired: "Veuillez vous connecter.",
    koiMembersOnly: "Installer, mettre à jour et activer nécessitent un abonnement à vie ; vous pouvez toujours consulter et désinstaller les Skills existants.",
    koiNoSkills: "Cette source ne contient aucun Skill installable.",
    koiValidationFailed: "Aucun Skill n’a passé la validation. Corrigez les problèmes indiqués, puis analysez à nouveau la source.",
    koiPreviewExpired: "Cet aperçu a expiré. Résolvez à nouveau la source.",
    koiPreviewNotReady: "L'aperçu n'est pas encore prêt ; réessayez bientôt.",
    koiQuota: "Le stockage cloud est plein. Libérez de l'espace et réessayez.",
    koiSensitive: "Un identifiant ou une clé a été détecté dans les fichiers du Skill. Retirez-le et réessayez.",
    koiSkillInvalid: "Le format ou la taille du Skill ne respecte pas les exigences.",
    koiSkillMissing: "Ce Skill a été supprimé. Revenez à la liste et actualisez-la.",
    koiUnavailable: "La gestion de Koi AI n'est pas disponible pour ce compte.",
    koiUploadIncomplete: "Certains fichiers n'ont pas été envoyés. Choisissez à nouveau le dossier.",
    licenseLabel: "Licence",
    licenseNone: "Non déclarée",
    viewLicense: "Voir la licence",
    loadMore: "Charger la suite",
    loadedSkills: "Skills chargés pour cette tâche :",
    noDescription: "Aucune description",
    noMatches: "Aucun Skill ne correspond à ces filtres.",
    packageReadOnly: "Le contenu du paquet est en lecture seule ; l'installation n'exécute jamais ses scripts.",
    previewTitle: "Confirmer ce qui sera installé",
    rechoose: "Choisir à nouveau",
    reject_empty_entry: "SKILL.md est vide",
    reject_entry_too_large: "SKILL.md dépasse 64 Kio",
    reject_file_too_large: "Une pièce jointe dépasse 128 Kio",
    reject_incompatible: "Incompatible avec cet environnement Koi",
    reject_not_reviewed: "Cette version du Skill n’a pas encore été validée pour Koi AI et ne peut pas être installée",
    reject_invalid_frontmatter: "Frontmatter YAML invalide",
    reject_invalid_metadata_type: "name ou description a un type incorrect",
    reject_invalid_name: "Le nom ne suit pas la convention Agent Skills",
    reject_invalid_runtime_metadata: "Les déclarations du Skill ne répondent pas aux exigences d’exécution",
    reject_missing_name: "Nom du Skill manquant",
    reject_package_too_large: "Le paquet dépasse 512 Kio",
    reject_sensitive_data_detected: "Un fichier contient des informations sensibles. Supprimez-le et réessayez.",
    reject_source_unavailable: "Impossible de lire les fichiers source",
    reject_too_many_files: "Plus de 32 fichiers",
    rejectedTitle: "Candidats ignorés",
    requirement_article_capability_unavailable: "Capacité indisponible dans le panneau de l’article : {name}",
    requirement_article_capability_unavailable_network: "Ce Skill nécessite des recherches sur le web. Utilisez-le dans le chat inférieur.",
    requirement_article_requirement_unavailable: "Exigence non satisfaite dans le panneau de l’article : {name}",
    requirement_article_tool_unavailable: "Outil indisponible dans le panneau de l’article : {name}",
    requirement_credential_required: "Identifiants supplémentaires requis : {name}",
    requirement_dependency_install: "Dépendances supplémentaires requises : {name}",
    requirement_external_mcp: "Autre service MCP requis : {name}",
    requirement_external_write: "Écriture externe non prise en charge requise : {name}",
    requirement_fallback_target_available: "Ce Skill ne s’applique que si cet outil ou groupe d’outils est indisponible : {name}",
    requirement_file_system_read: "Ce Skill doit lire des fichiers sur votre ordinateur, auxquels Koi AI dans le cloud ne peut pas accéder. Utilisez un agent ayant accès aux fichiers locaux.",
    requirement_file_system_write: "Écriture locale non prise en charge requise : {name}",
    requirement_file_too_large: "Le fichier dépasse 128 KiB : {name}",
    requirement_interactive_browser: "Accès interactif au navigateur non pris en charge requis : {name}",
    requirement_invalid_file_path: "Chemin de fichier non pris en charge : {name}",
    requirement_invalid_runtime_metadata: "Vérifiez le champ de déclaration : {name}",
    requirement_local_command: "Commande locale non prise en charge requise : {name}",
    requirement_missing_file: "Fichier déclaré manquant : {name}",
    requirement_model_invocation_disabled: "Ce Skill interdit les appels automatiques du modèle",
    requirement_reference_outside_package: "Référence à des fichiers hors du dossier du Skill",
    requirement_review_not_approved: "Cette version ne fait pas partie des versions validées pour Koi AI. Les nouvelles tâches ne l’utiliseront pas ; les tâches en cours conservent leur version. Vérifiez les mises à jour ou désinstallez-la.",
    requirement_scripts_not_executed: "Les scripts sont conservés ; leur installation et leur chargement ne les exécutent pas",
    requirement_sensitive_data_detected: "Un fichier contient des informations sensibles : {name}",
    requirement_tool_namespace_required: "Utilisez le nom enregistré koinote.{name}",
    requirement_undeclared_file: "Fichier absent de la déclaration files : {name}",
    requirement_unsupported_capability: "Capacité non prise en charge : {name}",
    requirement_unsupported_requirement: "Outil ou groupe d’outils non pris en charge : {name}",
    requirement_unsupported_runtime: "Environnement d’exécution non pris en charge requis : {name}",
    requirement_unsupported_tool: "Outil requis indisponible : {name}",
    requirement_unverified_environment: "Impossible de vérifier la dépendance d’environnement requise : {name}",
    requirement_unverified_platform: "Impossible de vérifier le système d’exploitation requis : {name}",
    searchSkills: "Rechercher des Skills",
    searchSkillsPlaceholder: "Rechercher par nom ou description",
    sizeLabel: "Stockage",
    skillTaskScope: "Les changements concernent les nouvelles tâches ; les tâches en cours conservent leur version. Le panneau d’article utilise uniquement les Skills compatibles et les modifications nécessitent toujours une confirmation.",
    skillsDescription: "Gérer vos copies des Skills. Koi les utilise selon la tâche. Après désinstallation, les données nécessaires aux tâches en cours sont conservées jusqu’à leur fin.",
    skillsLoadFailed: "Impossible de charger la gestion des Skills. Réessayez.",
    skillsTitle: "Skills installés",
    sourceFolder: "Envoyer un dossier",
    startOver: "Choisir une autre source",
    stateDisabled: "Désactivé",
    stateEnabled: "Activé",
    stateUnavailable: "Indisponible",
    unavailableReason: "Indisponible car :",
    uninstall: "Désinstaller",
    uninstallConfirm: "Désinstaller « {name} » ? Les nouvelles tâches ne le découvriront plus ; les tâches en cours peuvent conserver l'ancienne version.",
    updatedLabel: "Mis à jour le",
    uploadAndAnalyze: "Envoyer et analyser",
    uploading: "Envoi…",
    versionLabel: "Version",
    viewSkillMd: "Voir le SKILL.md d'origine",
    warningsLabel: "Remarques :",
    skillStorageLabel: "Stockage des Skills",
    title: "Koi AI",
    subtitle: "Gérez la façon de collaborer avec Koi et ses accès externes.",
    localMode: "Le mode entièrement local ne se connecte pas au cloud Koi. Passez en mode compte pour gérer les réglages.",
    loading: "Lecture des réglages Koi AI…",
    loadFailed: "Les réglages Koi AI n’ont pas pu être chargés. Réessayez.",
    retry: "Réessayer",
    upgrade: "Mettre à niveau",
    saved: "Réglages enregistrés.",
    saveFailed: "Les réglages n’ont pas pu être enregistrés. Réessayez.",
    serviceTitle: "Configuration du service",
    serviceDescription: "Les modèles et les outils sont gérés par la plateforme.",
    serviceConfigured: "Configuré par la plateforme",
    serviceNotConfigured: "Non configuré",
    membershipLabel: "Abonnement",
    membershipLifetime: "À vie",
    membershipNone: "Inactif",
    modelLabel: "Service de modèle",
    modelManaged: "Géré par la plateforme",
    creditsLink: "Solde et consommation",
    defaultsDescription: "S'applique uniquement aux sessions du panneau inférieur créées ensuite ; les sessions existantes gardent leur réglage.",
    defaultsScope: "Le panneau d’article exige toujours une validation humaine. Les autorisations par défaut n’élargissent pas ce que Koi peut modifier.",
    autoSave: "Enregistrement automatique",
    saving: "Enregistrement…",
    membersOnly: "L’abonnement à vie permet de définir les autorisations des nouvelles conversations et d’utiliser Koi dans le cloud.",
  },
  agentModelSettings: {
    title: "Modèle IA",
    description:
      "Les canaux LLM personnels sont désactivés. L’IA intégrée utilise les modèles configurés par l’administrateur et consomme des credits selon l’utilisation réelle.",
    membersOnly: "L’optimisation IA est réservée aux membres à vie.",
    builtIn: "Modèle intégré",
    builtInHint: "Consomme des credits selon l’utilisation réelle.",
    byok: "Votre propre LLM",
    byokUnavailable:
      "Les canaux LLM personnels sont désactivés. L’IA intégrée utilise les modèles configurés par l’administrateur et consomme des credits selon l’utilisation réelle.",
    loading: "Chargement des paramètres du modèle…",
    loadFailed: "Impossible de charger les paramètres du modèle. Réessayez.",
    saveFailed: "Impossible d’enregistrer les paramètres du modèle. Réessayez.",
  },
  agentWorkspace: agentWorkspaceFr,
  llmChannels: {
    title: "Vos canaux LLM",
    description:
      "Les canaux LLM personnels sont désactivés. L’IA intégrée utilise les modèles configurés par l’administrateur et consomme des credits selon l’utilisation réelle.",
    membersOnly:
      "Les canaux LLM personnels sont désactivés. L’IA intégrée utilise les modèles configurés par l’administrateur et consomme des credits selon l’utilisation réelle.",
    add: "Ajouter un canal",
    loading: "Chargement des canaux…",
    loadFailed: "Impossible de charger les canaux. Réessayez.",
    empty: "Aucun canal personnalisé n’est encore configuré.",
    defaultBadge: "Par défaut",
    edit: "Modifier le canal",
    delete: "Supprimer le canal",
    deleteConfirm:
      "Les analyses utilisant ce canal ne fonctionneront plus. Le supprimer ?",
    addTitle: "Ajouter un canal LLM",
    editTitle: "Modifier le canal LLM",
    cancel: "Annuler",
    name: "Nom du canal",
    protocol: "Protocole API",
    baseUrl: "URL de base",
    model: "Modèle",
    apiKey: "Clé API",
    apiKeyOptional: "Clé API (laisser vide pour ne pas la modifier)",
    makeDefault: "Définir comme canal par défaut",
    save: "Enregistrer le canal",
    saving: "Enregistrement…",
    saveFailed:
      "Impossible d’enregistrer le canal. Vérifiez la configuration puis réessayez.",
    deleteFailed: "Impossible de supprimer le canal. Réessayez.",
  },
  agentReview: {
    button: "Optimisation IA",
    title: "Optimisation IA",
    description:
      "Analysez les raisons de cliquer, l’accroche et la réponse apportée par l’article. Vous validez chaque modification.",
    membersOnly: "Cette fonction est réservée aux membres à vie.",
    upgrade: "Devenir membre à vie",
    localModeUnavailable:
      "Le mode local ne se connecte jamais au réseau ; l’optimisation IA est indisponible.",
    provider: "Méthode d’analyse",
    builtIn: "Modèle intégré",
    builtInHint: "Consomme des credits selon le nombre réel de tokens.",
    byok: "Votre canal",
    byokHint:
      "Les canaux LLM personnels sont désactivés. L’IA intégrée utilise les modèles configurés par l’administrateur et consomme des credits selon l’utilisation réelle.",
    channel: "Canal par défaut",
    configureChannels: "Gérer les canaux de modèles",
    availableCredits: "{count} credits disponibles",
    taskSelection: "Choisissez les axes à relire",
    categoryTabs: "Parcourir les suggestions par catégorie",
    allTasks: "Tout optimiser",
    selectAllTasks: "Tout sélectionner",
    selectTaskFirst: "Sélectionnez au moins un axe",
    startWithCount: "Lancer la relecture ({count})",
    alreadyRunning: "Une relecture est déjà en cours",
    estimateLoading: "Estimation du coût…",
    estimateFailed: "Impossible d’estimer le coût. Veuillez réessayer.",
    estimateRetry: "Réessayer l’estimation",
    estimateHint:
      "Réserve jusqu’à {credits} credits. La facturation suit l’usage réel du modèle, généralement inférieur.",
    estimateInsufficient:
      "Il faut réserver {credits} credits, plus que votre solde. Choisissez moins d’axes ou rechargez.",
    anchorHint:
      "Les suggestions sont marquées dans le document : cliquez une carte pour aller au passage, ou un soulignement pour revenir.",
    locateInDocument: "Localiser dans le document",
    layoutDimensionHint:
      "Cliquez une dimension pour lire son évaluation et filtrer les suggestions, puis lancez une analyse approfondie.",
    layoutNotAssessed:
      "L’optimisation de structure n’a pas été retenue cette fois, il n’y a donc pas d’évaluation en six dimensions.",
    weakestDimension: "La plus faible",
    tasks: {
      title: {
        label: "Optimisation du titre",
        description: "Vérifier le public visé, l’envie de cliquer et la promesse du titre",
      },
      proofread: {
        label: "Correction",
        description:
          "Repérer les formulations et faits qui nuisent à la compréhension",
      },
      structure: {
        label: "Optimisation de la structure",
        description: "Vérifier la hiérarchie, l’accent et la lecture mobile",
      },
      paragraph: {
        label: "Optimisation des paragraphes",
        description:
          "Examiner l’accroche, le raisonnement, le rythme et la voix de l’auteur",
      },
    },
    start: "Lancer l’analyse",
    running: "L’IA analyse votre article…",
    progress: "{completed}/{total} sous-tâches terminées",
    partialResults:
      "Des résultats partiels sont disponibles. Les modifications pourront être appliquées à la fin.",
    stageTitle: "Titre et introduction",
    stageDocument: "Révision globale",
    stageBody: "Analyse du contenu",
    stageLayout: "Structure et mise en page",
    backgroundRunning: "L’optimisation IA s’exécute en arrière-plan",
    backgroundRunningDescription:
      "Vous pouvez continuer à écrire ou changer de page. Koinote vous avertira lorsque l’analyse sera prête.",
    backgroundReady: "L’optimisation IA est terminée",
    backgroundReadyDescription:
      "Les suggestions pour le titre, le contenu et la mise en page sont prêtes.",
    backgroundFailed: "L’optimisation IA n’a pas abouti",
    backgroundFailedDescription:
      "Le canal du modèle ou le réseau est peut-être temporairement indisponible. Ouvrez le document et réessayez.",
    backgroundTimeoutDescription:
      "L’analyse a expiré ou le service a redémarré. Ouvrez le document et relancez-la.",
    viewBackgroundResult: "Voir les suggestions",
    dismissNotification: "Fermer la notification",
    saveFailed:
      "Impossible d’enregistrer le document actuel. Corrigez le problème puis réessayez.",
    loading: "Chargement de l’analyse…",
    loadFailed: "Impossible de charger l’historique des analyses. Réessayez.",
    noPreviousReviews: "Aucune analyse pour le moment.",
    previousReviews: "Analyses précédentes",
    newReview: "Nouvelle analyse",
    rerunReview: "Nouvelle analyse",
    rerunReviewTitle: "Choisir la portée et relancer",
    summary: "Résumé de l’analyse",
    titleReview: "Suggestions de titre",
    contentReview: "Expression du texte",
    layoutReview: "Structure et mise en page",
    layoutAssessment: "Évaluation en six dimensions",
    deepAnalysis: "Analyse approfondie",
    deepAnalysisStarting: "Démarrage…",
    deepAnalysisExpandHint: "Sélectionnez cette dimension pour voir son coût.",
    deepReviewBadge: "Analyse approfondie · {dimension}",
    titleScore: "Évaluation éditoriale du titre : {score}/100",
    suggestions: "Modifications proposées",
    before: "Avant",
    after: "Après",
    apply: "Appliquer",
    applying: "Application…",
    dismiss: "Ignorer",
    applyAll: "Tout appliquer",
    applyingAll: "Application de tout…",
    dismissAll: "Tout ignorer",
    dismissAllConfirm:
      "Cette action ferme l’analyse. Ignorer toutes les suggestions restantes ?",
    applied: "Appliquée",
    dismissed: "Ignorée",
    staleTitle: "L’article a changé pendant l’optimisation IA",
    staleDescription:
      "Vous pouvez toujours consulter et appliquer ces suggestions, mais elles peuvent ne pas refléter la dernière version. Vérifiez-les une par une avant application.",
    failedTitle: "L’IA n’a pas pu terminer l’analyse",
    retry: "Relancer l’analyse",
    noSuggestions:
      "L’article est en bon état ; aucune modification n’est proposée.",
    noTitleSuggestions:
      "Aucune alternative assez fiable pour remplacer le titre actuel n’a été trouvée.",
    noTitleSuggestionsLowScore:
      "Le titre obtient une note faible, mais aucune alternative étayée n’a été trouvée : l’article ne porte pas encore de promesse plus forte. Ajoutez un résultat ou un public concret, puis relancez la revue.",
    noContentSuggestions:
      "Le texte est déjà solide. Aucune modification éditoriale n’est nécessaire.",
    noLayoutSuggestions:
      "La structure actuelle fonctionne déjà. Aucun changement de mise en page sûr n’est nécessaire.",
    noFilteredLayoutSuggestions:
      "Cette analyse ne contient aucun changement pour « {dimension} ». Lancez une analyse approfondie ciblée.",
    otherLayoutSuggestions: "Autres suggestions de structure",
    usage: "{credits} credits consommés",
    close: "Fermer",
    categories: {
      title: "Titre",
      clarity: "Clarté",
      structure: "Structure",
      engagement: "Attractivité",
      accuracy: "Exactitude",
      style: "Style",
      conversion: "Appel à l’action",
      hierarchy: "Hiérarchie",
      readability: "Lisibilité",
      emphasis: "Mise en valeur",
      rhythm: "Rythme",
      modules: "Modules",
      mobile: "Mobile",
    },
    statuses: {
      running: "Analyse en cours",
      ready: "Prête",
      partially_applied: "Partiellement appliquée",
      applied: "Appliquée",
      dismissed: "Ignorée",
      failed: "Échec",
      stale: "Article modifié",
    },
  },
  mcp: {
    title: "Accès Agent aux documents (MCP)",
    description:
      "Autorisez Codex, Claude Code, OpenCode et d'autres agents MCP standard à lire ou modifier vos documents Koinote selon la portée choisie.",
    membersOnly:
      "L'accès MCP est réservé aux membres payants. Passez membre pour créer des jetons révocables, temporaires ou permanents.",
    upgrade: "Devenir membre à vie",
    tokenName: "Nom du jeton",
    scope: "Portée",
    readOnly: "Lecture seule",
    readWrite: "Lecture et écriture",
    publishOnly: "Publication seule",
    expiry: "Expiration",
    days: "{n} jours",
    neverExpires: "Permanent",
    editExpiry: "Modifier l’expiration",
    saveExpiry: "Enregistrer l’expiration",
    cancelExpiry: "Annuler la modification",
    expiryUpdateFailed: "Impossible de modifier l’expiration. Réessayez.",
    create: "Créer le jeton",
    createFailed: "Impossible de créer le jeton. Réessayez.",
    sharedTokenLimitReached: "Votre compte a atteint la limite commune de 20 jetons actifs pour les documents MCP et les dépôts Agent. Chaque page n’affiche que son type de jeton. Révoquez un jeton inutilisé ici ou dans l’autre page de paramètres avant d’en créer un autre.",
    manageDocumentTokens: "Gérer les jetons MCP de documents dans les paramètres IA",
    manageRepositoryTokens: "Gérer les jetons de dépôts dans les paramètres de Mon espace",
    secretStored:
      "Le jeton est stocké chiffré et peut être consulté ou copié à nouveau ci-dessous.",
    activeTokens: "Jetons actifs",
    loading: "Chargement…",
    loadFailed: "Impossible de charger les jetons",
    empty: "Aucun jeton actif.",
    expires: "Expire le",
    lastUsed: "Dernière utilisation",
    reveal: "Afficher",
    hide: "Masquer",
    revealFailed: "Impossible d’afficher le jeton. Réessayez.",
    legacyNotRevealable:
      "Cet ancien jeton ne peut pas être récupéré. Il reste utilisable, ou vous pouvez le révoquer et le recréer.",
    revoke: "Révoquer",
    revokeConfirm:
      "Les agents connectés perdront immédiatement l'accès. Révoquer ce jeton ?",
    activity: "Journal d’activité",
  },
  mcpActivity: {
    title: "Journal d’activité MCP",
    description:
      "Consultez les outils appelés par l’Agent, les documents concernés et le résultat. Les journaux sont conservés 180 jours sans contenu de document ni de jeton.",
    back: "Retour aux paramètres MCP",
    membersOnly: "Le journal d’activité MCP est réservé aux membres à vie.",
    loading: "Chargement de l’activité…",
    loadFailed: "Impossible de charger l’activité MCP. Réessayez.",
    retry: "Réessayer",
    empty:
      "Aucune activité MCP. Les appels apparaîtront après la première utilisation d’un outil par un Agent.",
    loadMore: "Charger plus",
    success: "Réussi",
    error: "Échec",
    deletedToken: "Jeton révoqué ou supprimé",
    deletedDocument: "Document supprimé",
  },
  documentHistorySettings: {
    title: "Historique des versions",
    description:
      "Choisissez si les documents conservent des versions et comment les écritures Web et Agent sont enregistrées.",
    membersOnly:
      "L’historique est réservé aux membres à vie. Passez membre pour configurer la conservation.",
    enabled: "Activer l’historique",
    enabledHint:
      "La désactivation arrête les instantanés Web sans supprimer les versions conservées ; l’Agent garde toujours le dernier instantané de sécurité.",
    perDocumentMax: "Versions par document",
    limitHint:
      "Cette limite s’applique à chaque document ; tous les documents partagent le plafond de {accountMax} versions du compte. La réduire supprime immédiatement les plus anciennes versions.",
    mcpEnabled: "Conserver l’historique MCP complet",
    mcpEnabledHint:
      "Si cette option est désactivée, les écritures de l’Agent conservent quand même le dernier instantané de sécurité. Il compte dans les limites de versions.",
    loading: "Chargement des paramètres d’historique…",
    loadFailed: "Impossible de charger les paramètres d’historique",
    save: "Enregistrer",
    saved: "Paramètres enregistrés",
    saveFailed: "Impossible d’enregistrer. Réessayez.",
  },
  invitations: {
    title: "Récompenses d’invitation",
    headline: "Invitez un ami : chacun reçoit {reward}",
    description:
      "Lorsqu’un ami s’inscrit avec votre lien personnel, vos deux comptes gagnent définitivement {reward} de stockage cloud.",
    copyLink: "Copier le lien d’invitation",
    copied: "Copié",
    successful: "Invitations réussies",
    earned: "Gagné par invitation",
    totalBonus: "Stockage bonus total",
    note: "Les récompenses sont accordées à la création du nouveau compte, dans la limite de {limit} par compte. Un compte existant ne peut pas les réclamer ni les recevoir plusieurs fois.",
    loading: "Chargement des invitations…",
    loadFailed: "Impossible de charger les invitations",
  },
  dashboard: {
    greeting: "Bonjour, {name}",
    subtitle: "Voici votre tableau de bord d'écriture.",
    newDoc: "Nouveau document",
    account: "Compte",
    username: "Nom d'utilisateur",
    notSet: "Non défini",
    joinedAt: "Inscrit le",
    loading: "Chargement…",
    loginRequired: "Veuillez vous connecter",
    loginRequiredHint:
      "Vous devez vous connecter pour accéder aux pages de votre compte.",
    goLogin: "Aller à la connexion",
  },
  feishu: {
    coverSyncFailed: "Le contenu a été synchronisé, mais pas la couverture. Vérifiez l’image et relancez la synchronisation.",
    name: "Feishu",
    description: "Connectez Feishu pour créer ou mettre à jour des documents.",
    membersOnly: "La connexion à Feishu et la synchronisation des documents nécessitent un abonnement à vie.",
    accountHint: "Les documents sont enregistrés dans votre espace Feishu. Les jetons sont chiffrés sur le serveur.",
    openPlatform: "Plateforme ouverte Feishu",
    bind: "Connecter Feishu",
    unbind: "Déconnecter",
    unbindConfirm: "Déconnecter Feishu ? Les documents déjà créés seront conservés.",
    notBound: "Connectez votre compte Feishu dans les paramètres.",
    unavailable: "L’application Feishu n’est pas configurée sur le serveur. Contactez l’administrateur.",
    connected: "Compte Feishu connecté.",
    loading: "Chargement du compte Feishu…",
    retry: "Réessayer",
    failed: "Échec de l’opération Feishu. Vérifiez l’autorisation, les droits du document ou la connexion.",
    sync: "Synchroniser vers Feishu",
    syncing: "Synchronisation vers Feishu…",
    syncHint: "Crée un document la première fois, puis met à jour le même document. Chaque synchronisation remplace son titre et son contenu par ceux de Koinote, y compris les modifications faites dans Feishu.",
    formats: "Prend en charge le Markdown courant, les tableaux et les images. Les formules, modules et thèmes peuvent conserver leur source ou une mise en forme simplifiée.",
    created: "Document Feishu créé.",
    updated: "Document Feishu mis à jour.",
    open: "Ouvrir le document Feishu",
    close: "Fermer",
    saveFailed: "Terminez l’enregistrement et la synchronisation du document et des images avant de réessayer.",
    tokenInvalid: "L’autorisation Feishu a expiré. Reconnectez votre compte.",
    busy: "Une autre opération Feishu est en cours. Réessayez dans un instant.",
    serverBusy: "Le service Feishu est momentanément occupé. Réessayez dans un instant.",
    contentLimit: "Limite : 5 000 blocs, 20 images et 1 000 blocs par structure imbriquée.",
    imageFailed: "Une image est illisible ou son format n’est pas pris en charge. Vérifiez les images.",
    permissionDenied: "Feishu refuse l’accès. Vérifiez les autorisations de l’application et les droits de modification.",
  },
  settingsPage: {
    media: "Publication",
    mediaDescription: "Gérez les comptes connectés et les paramètres de publication pour WeChat, Zhihu et X.",
    title: "Paramètres",
    subtitle:
      "Gérez votre compte, votre adhésion, les connexions IA et les invitations au même endroit.",
    general: "Général",
    generalDescription:
      "Consultez votre profil, sécurisez votre compte et gérez les actions du compte.",
    membership: "Adhésion",
    membershipDescription:
      "Consultez votre offre, l’usage du cloud et les réglages d’historique.",
    ai: "Paramètres IA",
    aiDescription:
      "Configurez les modèles, l’accès MCP et l’activité des credits.",
    invitations: "Invitations",
    invitationsDescription:
      "Créez votre lien et consultez les personnes qui l’ont utilisé.",
    wechat: "WeChat",
    wechatDescription:
      "Associez un compte officiel et gérez l’envoi des brouillons.",
    zhihu: "Zhihu",
    zhihuDescription:
      "Associez les identifiants OpenAPI Zhihu et publiez directement vos articles.",
    x: "X",
    xDescription:
      "Connectez X avec OAuth 2.0 et publiez des Articles X longs avec images.",
    mediaPlatformsTitle: "Activation des plateformes",
    mediaPlatformsDescription:
      "Désactivez une plateforme pour la retirer des options de publication. Si toutes sont désactivées, l’entrée de publication disparaît du menu d’export.",
    mediaSettingsLoading: "Chargement des réglages de publication…",
    mediaSettingsLoadFailed: "Impossible de charger les réglages de publication.",
    mediaSettingsSaveFailed: "Impossible d’enregistrer l’activation de la plateforme.",
    mediaEnabled: "Activée",
    mediaDisabled: "Désactivée",
    customMediaTitle: "Plateformes API personnalisées",
    customMediaDescription:
      "Configurez une API HTTPS pour envoyer les articles vers votre système ou une autre plateforme avec un format stable.",
    customMediaAdd: "Ajouter une plateforme",
    customMediaEmpty: "Aucune plateforme personnalisée.",
    customMediaFormatTitle: "Format de la requête",
    customMediaFormatDescription:
      "Le endpoint reçoit un POST JSON. Toute réponse 2xx est considérée comme une réussite ; un champ url est facultatif. Le jeton est envoyé comme Authorization: Bearer.",
    customMediaName: "Nom de la plateforme",
    customMediaEndpoint: "Adresse API",
    customMediaEndpointHint:
      "Utilisez une URL HTTPS publique. Votre système définit le chemin et traite la requête.",
    customMediaAuthToken: "Jeton Bearer",
    customMediaAuthTokenHint:
      "Facultatif. Le jeton est chiffré et jamais affiché ; laissez-le vide en modification pour le conserver.",
    customMediaClearToken: "Supprimer le jeton enregistré",
    customMediaEdit: "Modifier la plateforme",
    customMediaDelete: "Supprimer la plateforme",
    customMediaDeleteConfirm:
      "Supprimer cette plateforme personnalisée ? Son jeton enregistré sera aussi supprimé.",
    customMediaEditTitle: "Modifier la plateforme personnalisée",
    customMediaAddTitle: "Ajouter une plateforme personnalisée",
    customMediaCancel: "Annuler",
    customMediaSaving: "Enregistrement…",
    customMediaSave: "Enregistrer la plateforme",
    customMediaSaveFailed: "Impossible d’enregistrer la plateforme personnalisée.",
    customMediaDeleteFailed: "Impossible de supprimer la plateforme personnalisée.",
    freePlan: "Gratuit",
    lifetimePlan: "Membre à vie",
    upgrade: "Mettre à niveau",
    aiLockedTitle: "Passez membre pour activer l’IA",
    aiLockedDescription:
      "L’assistant IA intégré, l’accès aux documents MCP et les credits nécessitent l’accès à vie.",
    invitedUsers: "Personnes invitées",
    invitedUsersEmpty:
      "Personne n’a encore rejoint Koinote avec votre invitation.",
    invitedAt: "Inscrit le {date}",
    invitationReward: "Récompense {reward}",
  },
  documentsPage: {
    title: "Mes documents",
    subtitle:
      "Consultez vos documents ou importez du Markdown, des dossiers et des archives ZIP.",
    emptyHint:
      "Aucun document cloud. Importez du contenu existant ou créez votre premier document.",
    emptyLinkText: "Créer votre premier document",
  },
  search: {
    button: "Rechercher",
    title: "Rechercher dans tous les documents",
    placeholder: "Titres et contenu…",
    hint: "Appuyez sur ⌘K / Ctrl+K",
    quickOpenTitle: "Ouvrir rapidement un document",
    quickOpenPlaceholder: "Saisissez un titre pour accéder au document…",
    quickOpenHint: "Appuyez sur ⌘P / Ctrl+P",
    quickOpenEmpty: "Aucun document à ouvrir.",
    quickOpenMore:
      "D’autres documents correspondent ; continuez à saisir pour affiner",
    startTyping:
      "Saisissez un mot-clé pour rechercher dans vos titres et votre contenu Markdown.",
    noResults: "Aucun document correspondant.",
    loadFailed: "La recherche a échoué. Réessayez.",
    titleMatch: "Titre",
    contentMatch: "Contenu",
  },
  keyboardShortcuts: {
    title: "Raccourcis clavier",
    description:
      "Recherchez, naviguez et modifiez vos documents depuis le clavier.",
    close: "Fermer les raccourcis clavier",
    or: "ou",
    searchAndNavigation: "Recherche et navigation",
    documents: "Documents",
    panels: "Panneaux",
    editing: "Édition",
    panelHint:
      "Les raccourcis des panneaux fonctionnent hors des champs de saisie. Dans l’éditeur, ⌘/Ctrl+B met toujours le texte en gras.",
    actions: {
      showKeyboardShortcuts: "Afficher les raccourcis clavier",
      searchDocuments: "Rechercher des documents",
      quickOpen: "Ouvrir rapidement un document",
      searchAllDocuments: "Rechercher dans tous les documents",
      findInDocument: "Rechercher dans le document actuel",
      replaceInDocument: "Remplacer dans le document actuel",
      previousDocument: "Onglet de document précédent",
      nextDocument: "Onglet de document suivant",
      selectTab: "Accéder à l’onglet 1–9",
      newDocument: "Nouveau document",
      saveDocument: "Enregistrer maintenant",
      closeDocument: "Fermer le document actuel",
      toggleDocumentsPanel: "Afficher ou masquer les documents",
      toggleOutlinePanel: "Afficher ou masquer le plan",
      undo: "Annuler",
      redo: "Rétablir",
      bold: "Gras",
      italic: "Italique",
    },
  },
  transfer: {
    importButton: "Importer des fichiers",
    importFolderButton: "Importer un dossier",
    exportButton: "Tout exporter",
    importing: "Importation des documents et images…",
    exporting: "Création de l’archive…",
    importSuccess: "{count} documents importés.",
    importGifFlattened:
      "{count} GIF de plus de 10 Mo ont été convertis en images WebP statiques ; l’animation n’a pas été conservée.",
    exportSuccess: "L’archive de migration est prête.",
    importPartial: "{count}/{total} documents importés avec confirmation. {reason} Vous pouvez poursuivre les éléments restants.",
    importUncertain: "{count}/{total} documents importés avec confirmation. {reason} Le fichier actuel est peut-être déjà enregistré. Vérifiez la liste avant de réimporter pour éviter les doublons.",
    importResume: "Poursuivre les éléments restants",
    importAcknowledge: "Compris",
    importFinish: "Terminer cet import",
    importSessionCheckFailed: "Impossible de vérifier votre session pour le moment. Vérifiez la connexion puis poursuivez.",
    importImageCheckFailed: "Impossible de vérifier les images téléversées. Vérifiez la connexion puis poursuivez.",
    importKeepSaved: "Les documents enregistrés sont conservés. Vous pouvez libérer de l’espace sur une autre page de l’application, puis revenir et poursuivre. Actualiser ou fermer la fenêtre termine cette session d’import.",
    importWaiting: "Trop de requêtes. L’import reprendra automatiquement après le délai demandé par le serveur. Ne lancez pas un autre import.",
    importFailed:
      "Échec de l’import. Vérifiez le format, la taille des images et le quota.",
    unsupportedImportFormat:
      "{filename} n’est pas pris en charge. Choisissez un fichier Markdown (.md) ou une archive ZIP de migration Koinote.",
    importTooManyFiles:
      "Vous pouvez importer jusqu’à 1 000 fichiers à la fois. Fractionnez l’importation et réessayez.",
    importTooLarge:
      "L’importation dépasse la limite de 250 Mo. Fractionnez-la et réessayez.",
    importDocumentTooLarge:
      "{filename} dépasse la limite de 1 Mo par document Markdown.",
    importImageTooLarge:
      "Les dimensions de {filename} sont trop grandes pour une compression sûre dans le navigateur.",
    exportFailed: "Échec de l’export. Réessayez.",
    importHint:
      "Prend en charge les fichiers .md, les dossiers et les archives ZIP ; les images référencées sont aussi migrées.",
    importDropHint: "Relâchez pour importer les fichiers Markdown",
  },
  trashPage: {
    title: "Corbeille",
    subtitle:
      "Les documents sont conservés 30 jours et continuent d’occuper l’espace cloud.",
    backToDocuments: "Retour aux documents",
    empty: "La corbeille est vide.",
    deletesOn: "Suppression définitive le {date}",
    restore: "Restaurer",
    deletePermanently: "Supprimer définitivement",
    permanentWarning:
      "La suppression définitive efface aussi l’historique et ne peut pas être annulée. Continuer ?",
    typeToConfirm:
      "Saisissez « {title} » pour confirmer la suppression définitive :",
    loadFailed: "Impossible de charger la corbeille. Réessayez.",
    actionFailed: "L’action a échoué. Veuillez réessayer.",
  },
  feedback: {
    menuLabel: "Commentaires",
    title: "Partagez votre avis",
    description:
      "Signalez un bug ou suggérez une amélioration d’expérience. Chaque message est consulté dans l’administration.",
    categoryLabel: "Type de commentaire",
    categoryBug: "Bug",
    categoryExperience: "Expérience",
    messageLabel: "Votre commentaire",
    messagePlaceholder: "Décrivez ce qui s’est passé et ce que vous attendiez…",
    privacyHint:
      "Le commentaire est lié à votre compte et inclut la page actuelle ainsi que les informations client. Après suppression du compte, ces données sont dissociées du compte et conservées pour le diagnostic et l’amélioration du produit.",
    discardConfirm:
      "Ce commentaire n’a pas été envoyé. Abandonner le texte saisi ?",
    cancel: "Annuler",
    close: "Fermer la fenêtre de commentaires",
    submit: "Envoyer",
    submitting: "Envoi…",
    submitFailed: "Impossible d’envoyer le commentaire. Réessayez.",
    successTitle: "Commentaire reçu",
    successDescription: "Merci. Nous allons examiner votre message.",
    done: "Terminer",
  },
  adminLLM: {
    title: "Canaux de modèles",
    description: "Gérez les canaux IA communs à tous les utilisateurs. Le modèle texte sert aux analyses, au classement intelligent et aux résumés GEO ; le modèle image génère les couvertures. Les modifications s’appliquent immédiatement aux nouvelles requêtes.",
    text: "Modèle texte",
    image: "Modèle image",
    textHint: "Commun à tous les utilisateurs, selon les règles de facturation en credits existantes.",
    imageHint: "Génération de couvertures et retouche avec image de référence. API OpenAI Images requise.",
    environment: "Configuration du serveur active. Enregistrer active la configuration administrateur.",
    managed: "Configuration administrateur active. La désactivation arrête ces requêtes IA.",
    enabled: "Activer le canal",
    protocol: "Protocole API",
    model: "Nom du modèle",
    keepKey: "Laissez vide pour conserver la clé, ou saisissez une nouvelle clé.",
    keyRecovery: "La clé enregistrée est illisible. Saisissez une nouvelle clé API et enregistrez.",
    keyHint: "La clé est chiffrée et n’est jamais affichée.",
    thinking: "Demander une réflexion approfondie",
    thinkingHint: "Pour les fournisseurs compatibles OpenAI acceptant enable_thinking. Augmente aussi le budget de sortie. Sinon, le réglage du fournisseur s’applique.",
    save: "Enregistrer",
    saving: "Enregistrement…",
    saved: "Enregistré. Les nouvelles requêtes utilisent ces réglages.",
    loadFailed: "Impossible de charger les réglages.",
    saveFailed: "Échec de l’enregistrement. Réessayez.",
    conflict: "La configuration a changé. Actualisez avant de la modifier.",
    invalid: "Vérifiez le protocole, l’adresse HTTPS, le modèle et la clé API.",
  },
  admin: {
    title: "Administration",
    subtitle:
      "Suivez la croissance, les membres, les revenus et l’activité du site.",
    refresh: "Actualiser",
    loading: "Chargement des indicateurs…",
    loginRequired: "Connectez-vous d’abord avec un compte administrateur.",
    goLogin: "Se connecter",
    forbidden: "Cette page est réservée aux administrateurs.",
    loadFailed: "Impossible de charger les indicateurs. Réessayez plus tard.",
    tabOverview: "Vue d’ensemble",
    tabGrowth: "Croissance et rétention",
    tabRevenue: "Revenus et commandes",
    tabUsers: "Utilisateurs",
    tabServer: "Serveur",
    tabAnnouncements: "Annonces",
    tabFeedback: "Commentaires",
    feedbackTitle: "Commentaires utilisateurs",
    feedbackSubtitle:
      "Signalements de bugs et suggestions d’expérience par ordre d’envoi.",
    feedbackLoading: "Chargement des commentaires…",
    feedbackLoadFailed: "Impossible de charger les commentaires. Réessayez.",
    feedbackEmpty: "Aucun commentaire n’a encore été envoyé.",
    feedbackLoadMore: "Charger plus",
    feedbackLoadingMore: "Chargement…",
    feedbackBug: "Bug",
    feedbackExperience: "Expérience",
    feedbackFrom: "Envoyé par",
    feedbackPage: "Page source",
    feedbackSubmittedAt: "Envoyé le",
    feedbackUserAgent: "Informations client",
    serverStatusLoading: "Chargement de l’état du serveur…",
    serverStatusLoadFailed:
      "Impossible de charger l’état du serveur. Réessayez plus tard.",
    serverStatusUnavailable:
      "Cet environnement n’expose pas les indicateurs de l’hôte Linux. Si ce message apparaît en production, vérifiez les montages de supervision en lecture seule.",
    serverStatusTitle: "État du serveur",
    serverStatusSubtitle:
      "Utilisation des ressources de l’ensemble du serveur Linux.",
    serverStatusAutoRefresh: "Actualisation toutes les 30 secondes",
    serverResources: "Vue d’ensemble des ressources",
    serverCPU: "CPU du serveur",
    serverMemoryUsage: "Utilisation mémoire",
    serverDiskUsage: "Utilisation disque",
    serverUptime: "Durée de fonctionnement",
    notAvailable: "Indisponible",
    notConfigured: "Non configuré",
    uptimeValue: "{days} j {hours} h {minutes} min",
    serverCPUHint:
      "Le CPU représente l’utilisation globale du serveur ; 100 % signifie que tous les cœurs logiques sont occupés.",
    serverLoad: "Charge système",
    logicalCPUs: "CPU logiques",
    load1: "Charge sur 1 minute",
    load5: "Charge sur 5 minutes",
    load15: "Charge sur 15 minutes",
    loadHint:
      "Comparez la charge moyenne au nombre de CPU logiques ; une valeur durablement supérieure indique généralement une file d’attente.",
    serverMemoryStorage: "Mémoire et stockage",
    memoryTotal: "Mémoire physique",
    memoryAvailable: "Mémoire disponible",
    swapUsage: "Utilisation du swap",
    diskAvailable: "Espace disque disponible",
    serverNetwork: "Trafic réseau principal",
    networkUnavailable:
      "Impossible d’identifier l’interface réseau principale du serveur.",
    downloadRate: "Réception actuelle",
    uploadRate: "Envoi actuel",
    receivedTotal: "Total reçu",
    sentTotal: "Total envoyé",
    networkInterface: "Interface : {interface}",
    serverGeneratedAt: "Indicateurs serveur actualisés à {time}",
    today: "Aujourd’hui",
    trafficUnavailable: "Les indicateurs Cloudflare sont indisponibles",
    trafficNotConfigured:
      "Aucun jeton Analytics en lecture seule n’est configuré. Les données métier restent disponibles.",
    trafficUpstreamError:
      "Cloudflare Analytics est inaccessible. Les données métier restent disponibles.",
    trafficNote:
      "Les UV et PV proviennent des requêtes en périphérie Cloudflare sans filtrage fiable des robots. Ils peuvent inclure des robots et des requêtes automatisées et ne représentent pas uniquement le trafic humain.",
    pageViews: "Pages vues",
    uniqueVisitors: "Visiteurs uniques",
    requests: "Requêtes HTTP",
    bandwidth: "Bande passante edge",
    newUsers: "Nouveaux utilisateurs",
    newMembers: "Nouveaux membres",
    orders: "Commandes",
    overview: "Indicateurs métier cumulés",
    totalUsers: "Utilisateurs",
    verifiedUsers: "Utilisateurs vérifiés",
    lifetimeMembers: "Membres à vie",
    conversionRate: "Conversion membres",
    documents: "Documents",
    images: "Objets image",
    storageUsed: "Stockage utilisé",
    totalOrders: "Commandes totales",
    revenue: "Revenus par devise",
    noRevenue: "Aucun paiement finalisé.",
    todayRevenue: "Revenus du jour",
    orderCount: "{count} commandes",
    trend: "30 derniers jours",
    trendHint:
      "Nouveaux utilisateurs, membres et commandes par jour dans le fuseau du site.",
    recentUsers: "Utilisateurs récents",
    recentPayments: "Paiements récents",
    paidTokenUsage: "Utilisation des tokens des membres payants",
    paidTokenUsageHint: "1 crédit couvre environ {tokens} tokens ; le solde indique les crédits actuellement disponibles.",
    paidUserCount: "Utilisateurs payants",
    totalTokensUsed: "Tokens utilisés",
    availableTokens: "Tokens disponibles",
    usedCredits: "Crédits utilisés",
    tokenUsage: "Utilisation des tokens",
    creditsBalance: "Solde de crédits",
    inputTokens: "entrée",
    outputTokens: "sortie",
    available: "disponibles",
    totalCredits: "total",
    reservedCredits: "réservés",
    updatedAt: "Actualisé",
    noPaidUsers: "Aucun utilisateur payant.",
    paidUsersLimited: "Seuls les 100 premiers utilisateurs payants sont affichés.",
    noUsers: "Aucun utilisateur.",
    noPayments: "Aucun paiement.",
    deletedAccount: "Compte supprimé",
    user: "Utilisateur",
    status: "Statut",
    client: "Dernier client",
    webClient: "Web",
    desktopClient: "Application de bureau",
    clientUnknown: "Aucune activité",
    joinedAt: "Inscription",
    verified: "E-mail vérifié",
    unverified: "E-mail non vérifié",
    free: "Gratuit",
    lifetime: "À vie",
    amount: "Montant",
    paidAt: "Paiement",
    generatedAt: "Mis à jour {time} · {timeZone}",
    funnel: "Utilisateurs par premier événement",
    funnelHint:
      "La période couvre les N derniers jours calendaires, aujourd’hui inclus, selon le fuseau du site et jusqu’à l’heure de génération de cette réponse. Elle s’applique uniquement aux événements initiaux ci-dessous. Les totaux, revenus et indicateurs de rétention suivent leurs propres définitions. Chaque nombre compte un événement distinct et une même personne peut apparaître dans plusieurs lignes. Les sources utilisent la première origine à l’inscription ; les absences sont regroupées sous unknown.",
    funnelWindow: "Période des premiers événements",
    funnelDays: "{days} derniers jours",
    funnelRange: "Période : du {from} au {to} ({timeZone})",
    funnelCumulative: "Totaux cumulés",
    funnelEmpty: "Aucun premier événement pendant cette période.",
    funnelNoSources: "Aucun décompte de source",
    funnelCollectionStarts: "Début de la collecte",
    funnelMilestonesStart: "Collecte des premiers événements",
    funnelAttributionStart: "Collecte des sources d’inscription",
    funnelShareSignupStart: "Collecte des inscriptions par partage",
    funnelActionMilestonesStart: "Collecte des actions de partage et publication",
    funnelNotStarted: "Pas encore démarrée",
    registered: "Inscription",
    shareSignup: "Inscription depuis un lien partagé",
    firstDocument: "Premier document créé",
    firstUpload: "Premier envoi",
    firstExport: "Premier export",
    mcpConnected: "MCP connecté",
    checkoutStarted: "Checkout démarré",
    checkoutCompleted: "Paiement terminé",
    firstShare: "Premier partage créé (lien ou mot de passe)",
    firstSyncWechatDraft: "Première synchronisation d’un brouillon WeChat officiel",
    firstPublishZhihu: "Première publication sur Zhihu",
    firstPublishX: "Première publication complète sur X",
    firstSyncXDraft: "Premier brouillon X enregistré",
    retention: "Rétention",
    retentionHint:
      "Taux D1 / D7 / D30 exacts selon la date UTC d’inscription, après le début du suivi.",
    day1Retention: "Rétention D1",
    day7Retention: "Rétention D7",
    day30Retention: "Rétention D30",
    retentionSample: "{returned} / {eligible} utilisateurs",
    announcementsTitle: "Annonces intégrées",
    announcementsSubtitle:
      "Informez tous les utilisateurs connectés ; Koinote génère automatiquement les versions française, anglaise, chinoise et japonaise.",
    announcementSourceLanguage: "Langue source",
    announcementTitleLabel: "Titre",
    announcementSummaryLabel: "Résumé",
    announcementHighlightsLabel: "Points clés",
    announcementHighlightsPlaceholder: "Un point par ligne, 8 au maximum",
    announcementTranslationNote:
      "Lors de la publication, le LLM côté serveur traduit les autres langues sans modifier le texte source.",
    announcementTranslationUnavailable:
      "Le service de traduction des annonces n’est pas configuré ; la publication manuelle est indisponible.",
    announcementTranslationFailed:
      "La traduction a échoué et aucune annonce n’a été publiée. Réessayez plus tard.",
    announcementPublish: "Traduire et publier",
    announcementPublishing: "Traduction…",
    announcementPublishSuccess:
      "Annonce publiée. Elle apparaîtra à la prochaine ouverture de Koinote.",
    announcementPublishFailed:
      "Impossible de publier l’annonce. Vérifiez le contenu et réessayez.",
    announcementContentInvalid:
      "Le titre, le résumé ou les points clés dépassent la longueur autorisée. Vérifiez le contenu et réessayez.",
    announcementHighlightTooLong:
      "Chaque point clé peut contenir au maximum 500 caractères.",
    announcementHistory: "Annonces récentes",
    announcementHistoryEmpty: "Aucune annonce publiée pour le moment.",
    announcementLoadFailed: "Impossible de charger les annonces.",
    announcementKindRelease: "Version",
    announcementKindManual: "Annonce manuelle",
    announcementWithdraw: "Retirer",
    announcementWithdrawConfirm:
      "Retirer cette annonce ? Les utilisateurs ne la verront plus, mais son historique sera conservé dans l’administration.",
    announcementWithdrawFailed:
      "Impossible de retirer l’annonce. Réessayez plus tard.",
    announcementWithdrawn: "Retirée",
  },
  announcements: {
    releaseBadge: "Nouveautés de Koinote {version}",
    manualBadge: "Annonce",
    viewChangelog: "Voir le journal complet",
    upgradeNow: "Mettre à jour",
    acknowledge: "Compris",
    close: "Fermer l’annonce",
    markReadFailed:
      "Koinote n’a pas pu enregistrer la lecture. Vous pouvez fermer cette annonce et réessayer plus tard.",
  },
  documentTemplates: {
    eyebrow: "Commencer par une structure",
    title: "Créer depuis un modèle",
    subtitle:
      "Choisissez une trame adaptée puis modifiez-la librement. Le modèle est copié dans un document Markdown normal.",
    close: "Fermer les modèles",
    blankTitle: "Document vierge",
    blankDescription:
      "Commencez par une page vide et construisez votre propre structure.",
    freeBadge: "Gratuit",
    memberBadge: "À vie",
    upgradeHint: "Passez membre à vie pour utiliser ce modèle",
    localModeLocked:
      "Connectez-vous avec un compte à vie pour utiliser ce modèle",
    sourceNote:
      "Inspiré de structures Markdown GitHub bien notées et sous licences claires, puis réécrit pour Koinote.",
    createFailed: "Le document n’a pas pu être créé. Réessayez.",
    categories: {
      everyday: "Travail quotidien",
      management: "Objectifs et pilotage",
      writing: "Écriture et recherche",
      product: "Produit et projets",
      technical: "Décisions techniques",
    },
    templates: {
      "meeting-notes": {
        name: "Compte rendu",
        description:
          "Transformez la discussion en décisions, responsables et actions suivies.",
      },
      "daily-note": {
        name: "Note quotidienne",
        description:
          "Réunissez priorités, observations, idées et bilan de la journée.",
      },
      "weekly-review": {
        name: "Plan et bilan hebdomadaire",
        description:
          "Planifiez trois résultats et terminez la semaine par un bilan concret.",
      },
      "todo-list": {
        name: "Liste de tâches",
        description:
          "Gérez trois priorités, la collecte, les contextes, les délégations et la clôture quotidienne.",
      },
      table: {
        name: "Tableau polyvalent",
        description:
          "Définissez les champs puis organisez données, vues, synthèses et historique des changements.",
      },
      "daily-report": {
        name: "Rapport quotidien",
        description:
          "Présentez résultats, indicateurs, blocages, collaborations et plan du lendemain.",
      },
      "weekly-report": {
        name: "Rapport hebdomadaire",
        description:
          "Résumez résultats, écarts, risques, apprentissages et objectifs de la semaine suivante.",
      },
      okr: {
        name: "Plan et bilan OKR",
        description:
          "Reliez la stratégie aux objectifs, KR mesurables, niveaux de confiance et scores de fin de cycle.",
      },
      kpi: {
        name: "Suivi des KPI",
        description:
          "Définissez formules, sources, cibles, garde-fous, seuils d’alerte et actions correctives.",
      },
      "article-outline": {
        name: "Plan d’article",
        description:
          "Structurez public, titres, accroche, preuves, contenu, appel à l’action et vérification.",
      },
      "project-readme": {
        name: "README de projet",
        description:
          "Présentez valeur, démarrage, usage, architecture, feuille de route et contribution.",
      },
      "product-requirements": {
        name: "Exigences produit",
        description:
          "Définissez problème, périmètre, récits, critères, indicateurs et lancement.",
      },
      "research-paper": {
        name: "Lecture scientifique",
        description:
          "Consignez méthode, preuves, limites, liens et travaux à poursuivre.",
      },
      "decision-record": {
        name: "Registre de décision",
        description:
          "Conservez contexte, options, compromis, conséquences et validation.",
      },
      "technical-design": {
        name: "Conception technique",
        description:
          "Couvrez interfaces, données, cohérence, sécurité, capacité, migration et tests.",
      },
    },
  },
  editor: {
    placeholder:
      "Commencez à écrire… tapez « # » pour un titre, « - » pour une liste, « ``` » pour un bloc de code",
    saving: "Enregistrement…",
    saved: "Enregistré",
    charCount: "{n} caractères",
    saveFailed: "Échec de l'enregistrement",
    saveFailedBackedUp: "Brouillon sauvegardé",
    saveBackupFailed: "Sauvegarde impossible ; copiez le texte immédiatement",
    retrySave: "Réessayer",
    remoteUpdated:
      "Les dernières modifications d’un autre appareil ont été appliquées",
    remoteUpdateAvailable:
      "Une version cloud plus récente est disponible. Votre brouillon local ne sera pas écrasé.",
    reviewRemoteUpdate: "Examiner les modifications",
    resolveConflict: "Résoudre le conflit",
    conflictTitle: "Ce document a été modifié ailleurs",
    conflictDescription:
      "Votre brouillon local est à gauche et la dernière version cloud à droite. Modifiez la fusion à gauche ou acceptez la version cloud.",
    localDraft: "Brouillon local (modifiable)",
    remoteVersion: "Dernière version cloud",
    useRemote: "Utiliser la version cloud",
    saveMerged: "Enregistrer la fusion",
    conflictLoadFailed:
      "Impossible de charger la version cloud. Votre brouillon local reste enregistré dans ce navigateur.",
    conflictSaveFailed:
      "Le document a encore changé pendant l'enregistrement. Rechargez et fusionnez à nouveau.",
    history: "Historique",
    historyTitle: "Historique des versions",
    historyDescription:
      "Consultez et restaurez les versions actuellement conservées pour ce document.",
    historyEmpty: "Aucune version à restaurer.",
    historyLoadFailed: "Impossible de charger l'historique",
    historyRestoreFailed: "Impossible de restaurer cette version",
    historyConflict:
      "Le document a encore changé. Fermez puis rouvrez l'historique.",
    restoreVersion: "Restaurer cette version",
    historyCompareWith: "Comparer avec",
    historyCurrent: "Version actuelle",
    historyLoadingDiff: "Création du diff…",
    historyNoChanges: "Ces versions sont identiques.",
    historyLinesOmitted: "{n} lignes inchangées ou trop longues masquées",
    historyTitleChanged: "Titre : {before} → {after}",
    historySource: {
      web: "Éditeur web",
      mcp: "Agent MCP",
      restore: "Restauration",
    },
    historySafetySnapshot: "Instantané de sécurité",
    untitled: "Sans titre",
    titlePlaceholder: "Titre du document",
    loginRequired: "Veuillez vous connecter",
    loginRequiredHint: "Connectez-vous pour créer et gérer vos documents",
    goLogin: "Se connecter",
    loading: "Chargement…",
    notFound: "Ce document n'existe pas ou a été supprimé",
    backToList: "Retour aux documents",
    documentsPanel: "Documents",
    outlinePanel: "Plan",
    newDocument: "Nouveau document",
    deleteDocument: "Mettre à la corbeille",
    selectedItems: "{count} éléments sélectionnés",
    moveSelected: "Déplacer les éléments sélectionnés",
    deleteSelected: "Supprimer les éléments sélectionnés",
    deleteSelectedConfirm: "Supprimer les {count} éléments sélectionnés ? Les dossiers sont supprimés avec leurs sous-dossiers et {documents} documents seront mis à la corbeille, d’où ils peuvent être restaurés.",
    deleteSelectedEmptyConfirm: "Supprimer les {count} éléments sélectionnés ? Les dossiers sont supprimés avec leurs sous-dossiers ; ils ne contiennent aucun document.",
    deleteSelectedDocumentsConfirm: "Supprimer les {count} documents sélectionnés ? Ils seront mis à la corbeille, d’où ils peuvent être restaurés.",
    deleteUnsyncedConfirm: "Certains contenus ne sont pas encore synchronisés avec le cloud (vous êtes peut-être hors ligne, ou la synchronisation échoue) :\n{details}\n\nSupprimer quand même ?",
    deleteUnsyncedModified: "{count} documents ont des modifications non synchronisées ; la suppression les perd, et la corbeille ne garde que la dernière version synchronisée",
    deleteUnsyncedCreated: "{count} nouveaux documents n’ont jamais été envoyés ; la suppression les efface définitivement, sans passer par la corbeille",
    clearSelection: "Effacer la sélection",
    rootFolder: "Dossier racine",
    deleteConfirm:
      "Mettre « {title} » à la corbeille ? Vous pourrez le restaurer pendant 30 jours.",
    deleteSaveFailed:
      "Les dernières modifications n’ont pas pu être enregistrées. Le document n’a pas été supprimé. Vérifiez votre connexion et réessayez.",
    emptyDocuments: "Aucun document — créez-en un ci-dessus",
    noOpenDocument: "Aucun document ouvert. Choisissez-en un dans la liste ou créez-en un.",
    emptyOutline: "Tapez « # » pour ajouter un titre ; le plan apparaîtra ici",
    collapsePanel: "Replier le panneau",
    expandPanel: "Déplier le panneau",
    resizeDocuments: "Redimensionner le panneau des documents",
    resizeOutline: "Redimensionner le panneau du plan",
    uploadFailed: "Échec du téléversement de l'image",
    uploadingImages: "Téléversement de {n}…",
    rehostFailed:
      "Certaines images n'ont pas pu être copiées dans votre stockage et pointent toujours vers le site d'origine",
    imageClickToEdit:
      "Cliquez pour modifier le Markdown de l'image (légende et URL)",
    imageMarkdownLabel: "Source Markdown de l'image",
    imageBroken: "Échec du chargement — cliquez pour modifier l'URL",
    imageRetrying: "Chargement de l'image, nouvelle tentative…",
    codeBlockCopy: "Copier le code",
    codeBlockCopied: "Copié",
    codeBlockCopyFailed: "Échec de la copie",
    share: "Partager",
    shareTitle: "Partager ce document",
    shareAccessLink: "Toute personne ayant le lien",
    shareAccessLinkHint:
      "Le lien permet de lire la première moitié ; connectez-vous pour voir le document entier",
    shareTokenRotated:
      "Un nouveau lien a été généré : la suppression du mot de passe a invalidé immédiatement l'ancien lien. Si vous l'avez déjà envoyé, partagez à nouveau.",
    shareAccessPassword: "Mot de passe requis",
    shareAccessPasswordHint:
      "Un mot de passe d’au moins 6 caractères est requis ; connectez-vous pour lire le document entier",
    sharePasswordPlaceholder: "Définir un mot de passe d'accès",
    shareEnable: "Activer le partage",
    shareUpdate: "Mettre à jour",
    shareSaving: "Traitement…",
    shareRevoke: "Arrêter le partage",
    shareRevokeConfirm:
      "Les liens existants cesseront immédiatement de fonctionner et une réactivation en créera un nouveau. Continuer ?",
    shareCopyLink: "Copier le lien",
    shareCopied: "Copié",
    shareCopyFailed: "Échec de la copie — sélectionnez le lien manuellement",
    shareNotShared: "Non partagé",
    shareActive: "Partagé",
    shareClose: "Fermer",
    sharedBy: "Partagé par {name}",
    sharedNotFound: "Ce lien est invalide ou a été révoqué",
    sharedPasswordPrompt: "Ce document nécessite un mot de passe",
    sharedPasswordSubmit: "Afficher",
    sharedOpenApp: "À propos de Koinote",
    sharedViews: "{count} lectures",
    sharedPreviewTitle: "Poursuivre la lecture",
    sharedPreviewPrompt: "Vous avez atteint la fin de l'aperçu. Créez un compte ou connectez-vous pour lire la suite.",
    sharedReadFull: "S'inscrire pour tout lire",
    sharedLoginToRead: "Se connecter pour tout lire",
    copyToMine: "Copier dans mon Koinote",
    copyingToMine: "Copie…",
    copiedToMine: "Copié. Ouverture du document…",
    copyToMineFailed: "Échec de la copie. Vérifiez le quota et les images.",
    loginToCopy: "Se connecter pour copier dans mon Koinote",
    sharedSignupPrompt: "Créez un compte Koinote pour commencer à écrire et gérer vos propres documents.",
    sharedSignup: "Créer un compte",
    exportLabel: "Exporter",
    exportMarkdown: "Markdown (.md)",
    exportHTML: "Page web (.html)",
    exportPDF: "PDF",
    exportDOCX: "Word (.docx)",
    exportPrintHint:
      "Enregistrement direct sur ordinateur, texte sélectionnable et recherchable",
    find: {
      button: "Rechercher",
      placeholder: "Rechercher dans ce document…",
      previous: "Résultat précédent",
      next: "Résultat suivant",
      close: "Fermer la recherche",
      noResults: "Aucun résultat",
      resultCount: "{current} / {total}",
      replaceToggle: "Rechercher et remplacer",
      replacePlaceholder: "Remplacer par…",
      replaceOne: "Remplacer",
      replaceAll: "Tout remplacer",
      replaceScope: "Remplacer dans le corps du document actuel.",
      replacedCount: "{count} occurrence(s) remplacée(s).",
    },
    mediaExport: "Exporter vers les médias",
    mediaExportHint: "Adapté à WeChat, Zhihu et X",
    mediaTitle: "Exporter vers une plateforme",
    mediaSubtitle:
      "Choisissez la destination ; nous copierons le format le mieux adapté.",
    mediaPlatformLabel: "Plateforme",
    mediaWechat: "WeChat",
    mediaWechatHint: "Texte enrichi stylé",
    mediaZhihu: "Zhihu",
    mediaZhihuHint:
      "Texte enrichi adapté ; la publication OpenAPI directe n’accepte pas les images",
    mediaX: "X",
    mediaXHint: "Publier un Article X avec ses images via l’API officielle",
    mediaCopy: "Copier",
    mediaCopied: "Copié — vous pouvez coller",
    mediaWorking: "Traitement…",
    mediaPublished: "Publication réussie",
    mediaPublishFailed: "Échec de la publication. Vérifiez la configuration et réessayez.",
    mediaCustomHint: "Publier selon le format API configuré",
    mediaCustomSync: "Publier vers cette plateforme",
    mediaRichTextNote:
      "La coloration, les légendes et les formules deviennent du texte enrichi. La plateforme peut nettoyer certains styles.",
    mediaMarkdownNote:
      "Copie le Markdown complet avec le titre, prêt à être collé dans toute plateforme ou tout système compatible Markdown.",
    mediaImagesUnreachable:
      "{n} image(s) pourraient être inaccessibles ({hosts}). Vérifiez l’aperçu après collage.",
    wechatThemeLabel: "Thème",
    wechatThemeNames: {
      minimal: "Minimal noir et blanc",
      medium: "Essai long format",
      wired: "Dossier tech",
      verge: "Briefing actualités",
      stripe: "Documentation produit",
      apple: "Apple Newsroom",
      ft: "Analyse business",
      linear: "Journal des versions",
      github: "README GitHub",
      notion: "Note Notion",
      magazine: "Dossier magazine",
      editorial: "Chronique éditoriale",
      newspaper: "Reportage presse",
      course: "Support de cours",
      event: "Annonce événement",
      paper: "Koinote Papier",
      signal: "Koinote Signal",
      notes: "Koinote Notes",
      pulse: "Koinote Pulse",
    },
    wechatThemeGroups: {
      推荐默认: "Recommandé",
      经典媒体: "Médias classiques",
      科技产品: "Tech et produits",
      内容出版: "Édition",
      中文公众号: "Contenu chinois",
    },
    wechatGeoExperiment: "Résumé GEO masqué généré par IA",
    wechatGeoExperimentHint:
      "Réservé aux membres. Le résumé est enregistré avec le document et l’export ajoute un séparateur sous le titre. WeChat peut supprimer le texte masqué ou considérer cette mise en page comme non conforme ; aucun effet sur le classement n’est garanti. Le modèle intégré consomme des credits.",
    wechatGeoGenerate: "Générer avec l’IA",
    wechatGeoRegenerate: "Régénérer",
    wechatGeoLoading: "Chargement du résumé enregistré…",
    wechatGeoGenerating: "Génération…",
    wechatGeoSaving: "Enregistrement…",
    wechatGeoLoadFailed:
      "Impossible de charger le résumé enregistré. Réessayez plus tard",
    wechatGeoGenerateFailed:
      "Impossible de générer le résumé. Réessayez plus tard",
    wechatGeoSaveFailed:
      "Impossible d’enregistrer le résumé. Réessayez plus tard",
    wechatGeoStale:
      "L’article a changé. Vous pouvez conserver le résumé enregistré ou le régénérer.",
    wechatGeoPlaceholder:
      "Vérifiez et modifiez le résumé masqué après sa génération par l’IA.",
    wechatOfficialTitle: "Brouillons WeChat",
    wechatOfficialHint:
      "Associez jusqu’à 5 comptes officiels vérifiés, choisissez un compte par défaut et enregistrez l’article dans les brouillons du compte sélectionné. Les AppSecrets sont chiffrés sur le serveur.",
    wechatOfficialMembersOnly:
      "L’association WeChat, les brouillons en un clic et la génération de couverture par IA sont réservés aux membres.",
    wechatAccountNotBound:
      "Aucun compte officiel WeChat n’est encore associé. Associez-en un dans les réglages.",
    wechatDraftPush: "Envoyer vers les brouillons WeChat",
    wechatDraftSync: "Synchroniser avec les brouillons du compte",
    wechatDraftPushHint:
      "Choisissez une couverture par défaut, une image de l’article ou une couverture générée par IA avant d’enregistrer l’article actuel comme brouillon WeChat. Il ne sera pas publié. Chaque synchronisation réussie coûte 20 credits ; une couverture IA coûte 20 credits supplémentaires.",
    wechatAccountLoading: "Chargement de l’association WeChat…",
    wechatAccountLoadFailed:
      "Impossible de charger l’association WeChat. Réessayez plus tard",
    wechatAccountRetry: "Réessayer",
    wechatTargetAccount: "Compte officiel cible",
    wechatAccountDefault: "Compte par défaut",
    wechatAccountSetDefault: "Définir par défaut",
    wechatAccountSaveFailed:
      "Impossible d’enregistrer les réglages du compte WeChat. Réessayez plus tard",
    wechatAccountAdd: "Ajouter un compte officiel",
    wechatAccountLimitReached:
      "Vous pouvez associer jusqu’à 5 comptes officiels.",
    wechatAccountLabel: "Libellé du compte",
    wechatAccountLabelPlaceholder:
      "Par exemple : Compte principal de la marque",
    wechatAccountBound: "Associé",
    wechatAccountRebind: "Modifier l’association",
    wechatAccountUnbind: "Dissocier",
    wechatAccountUnbindConfirm: "Dissocier ce compte officiel WeChat ?",
    wechatAccountUnbindFailed:
      "Impossible de dissocier le compte. Réessayez plus tard",
    wechatAccountBindFailed:
      "Impossible d’associer le compte. Vérifiez les réglages",
    wechatAccountCancel: "Annuler",
    wechatAccountSave: "Enregistrer",
    wechatAccountBind: "Associer le compte",
    wechatAppId: "AppID du compte officiel",
    wechatAppSecret: "AppSecret du compte officiel",
    wechatAppSecretPlaceholder:
      "Saisissez l’AppSecret (il ne sera plus affiché)",
    wechatAppSecretUpdatePlaceholder:
      "Laissez vide pour conserver l’AppSecret actuel ; requis si l’AppID change",
    wechatIPAllowlistHint:
      "Ajoutez l’IP de sortie du serveur Koinote à la liste blanche WeChat avant l’association.",
    zhihuAccountTitle: "Publication Zhihu",
    zhihuAccountHint:
      "Associez les identifiants OpenAPI Zhihu. Après confirmation, l’article est publié directement et n’est pas enregistré en brouillon.",
    zhihuAccountLoading: "Chargement de la connexion Zhihu…",
    zhihuAccountLoadFailed:
      "Impossible de charger la connexion Zhihu. Réessayez.",
    zhihuAccountRetry: "Réessayer",
    zhihuAccountNotBound: "Aucun compte Zhihu n’est encore associé.",
    zhihuAccountBind: "Associer Zhihu",
    zhihuAccountSave: "Enregistrer la connexion",
    zhihuAccountEdit: "Modifier la connexion",
    zhihuAccountUnbind: "Dissocier",
    zhihuAccountUnbindConfirm: "Dissocier ce compte Zhihu ?",
    zhihuAccountBindFailed:
      "Impossible d’associer Zhihu. Vérifiez les identifiants et réessayez.",
    zhihuAccountSaveFailed:
      "Impossible d’enregistrer les réglages Zhihu. Réessayez.",
    zhihuAccountUnbindFailed: "Impossible de dissocier Zhihu. Réessayez.",
    zhihuAccountCancel: "Annuler",
    zhihuAppKey: "App Key Zhihu",
    zhihuAppKeyPlaceholder:
      "Le token utilisateur de l’URL de votre profil Zhihu",
    zhihuAppSecret: "App Secret Zhihu",
    zhihuAppSecretPlaceholder:
      "Saisissez l’App Secret complet généré par Zhihu (il ne sera plus affiché)",
    zhihuAppSecretUpdatePlaceholder:
      "Laissez vide pour conserver l’App Secret actuel",
    zhihuOpenAPIHint: "Ouvrir Zhihu Playground pour demander les identifiants",
    zhihuPublish: "Publier sur Zhihu",
    zhihuPublishing: "Publication sur Zhihu…",
    zhihuPublished: "Publié sur Zhihu",
    zhihuPublishConfirm:
      "Cet article sera publié directement sur Zhihu. Continuer ?",
    zhihuPublishHint:
      "Après confirmation, l’article sera publié directement et pourra être ouvert sur Zhihu. La publication OpenAPI directe n’accepte pas les images ; utilisez plutôt la publication assistée ci-dessous.",
    zhihuPublishFailed:
      "Impossible de publier l’article Zhihu. Réessayez plus tard.",
    zhihuImagesUnsupported:
      "La publication Zhihu ne prend pas encore en charge les articles contenant des images <img>. Supprimez-les ou choisissez une autre plateforme.",
    zhihuAssistPublish: "Copier et ouvrir Zhihu",
    zhihuAssistPublishing: "Préparation et ouverture de Zhihu…",
    zhihuAssistDone: "Copié — la page d’écriture Zhihu est ouverte",
    zhihuAssistFailed: "Impossible de copier ou d’ouvrir Zhihu. Réessayez.",
    xAccountTitle: "Publication X",
    xAccountHint:
      "Connectez votre compte via OAuth 2.0 officiel pour publier vos textes longs et images Koinote sous forme d’Article X.",
    xDeveloperPortal: "Ouvrir X Developer Portal",
    xAccountLoading: "Chargement de la connexion X…",
    xAccountLoadFailed: "Impossible de charger la connexion X. Réessayez.",
    xAccountRetry: "Réessayer",
    xAccountNotBound:
      "Aucun compte X n’est connecté. Autorisez d’abord l’accès avec OAuth 2.0.",
    xAccountBind: "Associer X",
    xAccountSave: "Enregistrer",
    xAccountSaving: "Enregistrement…",
    xAccountEdit: "Modifier la connexion X",
    xAccountUnbind: "Dissocier",
    xAccountUnbindConfirm: "Dissocier ce compte X ?",
    xAccountBindFailed: "Impossible d’associer X. Vérifiez les identifiants.",
    xAccountSaveFailed: "Impossible d’enregistrer la connexion X.",
    xAccountUnbindFailed: "Impossible de dissocier X.",
    xAccountCancel: "Annuler",
    xOAuth2Title: "OAuth 2.0",
    xOAuth2Hint:
      "Recommandé : autorisez Koinote via X. Seuls les comptes X Premium ou Premium+ peuvent publier des Articles. Chaque publication réussie coûte 20 credits Koinote. Les jetons sont chiffrés et ne sont jamais envoyés au client.",
    xOAuth2Bind: "Connecter avec X",
    xOAuth2Binding: "Ouverture de X…",
    xOAuth2Connected: "Compte X connecté.",
    xOAuth2NotBound: "Non connecté",
    xOAuth2BindFailed: "Connexion à X impossible. Réessayez.",
    xOAuth2Unbind: "Déconnecter",
    xOAuth2UnbindConfirm: "Déconnecter ce compte X OAuth 2.0 ?",
    xOAuth2UnbindFailed: "Déconnexion de X impossible. Réessayez.",
    xApiKey: "API Key",
    xApiKeyPlaceholder: "Votre API Key X",
    xApiSecret: "API Secret",
    xApiSecretPlaceholder: "Votre API Secret X",
    xAccessToken: "Access Token",
    xAccessTokenPlaceholder: "Votre Access Token X",
    xAccessTokenSecret: "Access Token Secret",
    xAccessTokenSecretPlaceholder: "Votre Access Token Secret X",
    xCredentialUpdatePlaceholder:
      "Laisser vide pour conserver l’identifiant enregistré",
    xPublish: "Publier sur X",
    xPublishing: "Publication sur X…",
    xPublished: "Publié sur X",
    xPublishConfirm:
      "Publier le texte intégral et les images sous forme d’Article X ? Seuls les comptes X Premium ou Premium+ peuvent publier des Articles. Une publication réussie coûte 20 credits Koinote et devient immédiatement publique.",
    xPublishHint:
      "Seuls les comptes X Premium et Premium+ peuvent publier un Article X complet. Chaque publication réussie coûte 20 credits Koinote et devient immédiatement publique.",
    xCoverImage: "Image de couverture",
    xPublishOAuth2BillingHint:
      "La publication utilise OAuth 2.0 officiel et l’API Articles de X. Une publication réussie coûte 20 credits. La création du brouillon X coûte aussi 20 credits si la publication échoue ensuite.",
    xPublishFailed: "Impossible de publier sur X. Réessayez.",
    xPublishTooLong:
      "Cet article dépasse la limite de 25 publications d’un fil X. Raccourcissez-le puis réessayez.",
    xPublishTooManyImages:
      "Une publication X prend actuellement en charge jusqu’à 20 images. Supprimez-en puis réessayez.",
    xArticleInvalid:
      "Un Article X nécessite un titre et du texte ou une image.",
    xArticleTooLong:
      "L’Article X dépasse la limite officielle de 10 000 caractères. Raccourcissez-le puis réessayez.",
    wechatCoverTitle: "Choisir une couverture",
    wechatCoverModeLabel: "Source de couverture",
    wechatCoverDefault: "Couverture par défaut",
    wechatCoverDefaultHint: "Logo Koinote et titre de l’article",
    wechatCoverDefaultPreview: "Préparation de la couverture Koinote…",
    wechatCoverArticle: "Image de l’article",
    wechatCoverArticleHint: "Choisir parmi les images de l’article",
    wechatCoverArticleEmpty:
      "Cet article ne contient aucune image utilisable. Choisissez la couverture par défaut ou générez-en une avec l’IA.",
    wechatCoverAi: "Génération IA",
    wechatCoverAiHint: "Créer une couverture à partir d’un prompt",
    wechatCoverAiRequired:
      "Saisissez un prompt et générez une couverture, ou choisissez une autre source.",
    wechatCoverReferenceUpload: "Importer une image de référence",
    wechatCoverReferenceHint: "PNG, JPEG, GIF ou WebP facultatif, jusqu’à 5 MiB et 36 mégapixels. Envoyé au service d’images configuré uniquement lors de la génération, sans être enregistré dans le document.",
    wechatCoverReferenceReading: "Lecture de l’image…",
    wechatCoverReferencePreview: "Aperçu de l’image de référence",
    wechatCoverReferenceRemove: "Retirer l’image de référence",
    wechatCoverReferenceInvalid: "Choisissez une image PNG, JPEG, GIF ou WebP de 5 MiB maximum.",
    wechatCoverReferenceFailed: "Impossible de lire l’image de référence. Réessayez.",
    wechatCoverPromptPlaceholder:
      "Décrivez le sujet, la composition et le style de la couverture…",
    wechatCoverRatio: "Format de couverture",
    wechatCoverCreditCost: "20 credits par couverture",
    wechatCoverGenerate: "Générer",
    wechatCoverRegenerate: "Régénérer",
    wechatCoverSave: "Enregistrer la couverture",
    wechatCoverChange: "Modifier",
    wechatCoverSet: "Choisir une couverture",
    wechatCoverUnset: "Aucune couverture choisie. La première image de l’article ou la couverture par défaut sera utilisée.",
    wechatCoverLoading: "Chargement de la couverture…",
    wechatCoverLoadFailed: "Impossible de charger la couverture. Réessayez.",
    wechatCoverImageFailed: "Impossible de charger l’image de couverture. Vérifiez votre connexion ou choisissez une autre image.",
    wechatCoverSavedWithDocument: "La couverture est enregistrée avec l’article et réutilisée lors de la prochaine synchronisation.",
    wechatCoverSaveFailed: "Impossible d’enregistrer la couverture. Veuillez réessayer.",
    wechatCoverPreview: "Aperçu de la couverture WeChat",
    wechatCoverGenerateFailed:
      "Impossible de générer la couverture. Réessayez plus tard",
    wechatTitleLimit:
      "Le titre d’un brouillon WeChat doit contenir entre 1 et 64 caractères.",
    wechatDraftCreate: "Enregistrer dans les brouillons WeChat",
    wechatDraftCreating: "Transfert des images et création du brouillon…",
    wechatDraftCreated: "Enregistré dans les brouillons WeChat",
    wechatDraftCreateFailed:
      "Impossible de créer le brouillon WeChat. Réessayez plus tard",
    wechatPreflight: {
      title: "Vérification avant publication",
      ready: "Vérifications réussies",
      blocked: "Des points nécessitent votre attention",
      copyTarget: "Copie",
      draftTarget: "Brouillon",
      summary:
        "Vérification rapide des métadonnées, de la structure, des images et des modules facultatifs. Le document n’est jamais modifié.",
      metadata: "Métadonnées de l’article",
      structure: "Structure",
      images: "Images",
      online: "en ligne",
      local: "locales",
      errorCount: "erreur(s)",
      warningCount: "avertissement(s)",
      advice: "Améliorations facultatives",
      noAdvice: "Aucune amélioration évidente détectée.",
      frontmatter:
        "Un frontmatter Markdown a été détecté ; il est traité comme métadonnées et n’apparaît pas dans le corps exporté.",
      checkTitleTooLong:
        "Le titre dépasse la limite de 64 caractères d’un brouillon WeChat.",
      checkTitleMissing:
        "L’article n’a pas de titre. Définissez-en un avant de publier.",
      checkAuthorTooLong:
        "Le nom de l’auteur dépasse la limite conseillée de 16 caractères.",
      checkDigestTooLong:
        "Le résumé dépasse la limite conseillée de 128 caractères.",
      checkDuplicateTitle:
        "Le H1 du corps répète le titre du brouillon et peut créer deux titres visibles.",
      checkTitleMismatch:
        "Le titre du brouillon diffère du H1 ; confirmez que c’est intentionnel.",
      checkImageAlt:
        "{n} image(s) n’ont pas de texte alternatif ; ajoutez une légende ou un alt.",
      checkImageSync:
        "Les images sont vérifiées lors de la copie ou de la création du brouillon ; ce dernier transfère les images du corps.",
      checkModule:
        "Certains modules de mise en page nécessitent une vérification ; les modules inconnus restent du texte normal.",
      checkModuleError:
        "La syntaxe d’un module est invalide ; il reste du texte normal lors de l’export.",
      adviceToc:
        "Ajoutez éventuellement :::toc pour guider la lecture d’un article long.",
      adviceSteps:
        "Transformez les étapes consécutives en :::steps pour faciliter la lecture mobile.",
      adviceQuote:
        "Du contenu cité est présent ; :::quote ou :::quote-card peut mieux mettre en avant le point clé.",
      adviceMetrics:
        "Plusieurs chiffres ont été détectés ; :::metrics peut les transformer en carte lisible.",
      adviceCover:
        "L’article est long et sans image ; prévoyez une couverture ou une illustration.",
      adviceCta: "Aucun appel à l’action clair ; envisagez d’ajouter :::cta.",
    },
    themeNone: "Style par défaut",
    tabsLabel: "Documents ouverts",
    closeTab: "Fermer l'onglet",
    closeAllTabs: "Tout fermer",
    closingTabs: "Enregistrement…",
    tabsClosed: "{count} onglets fermés",
    tabsCloseFailed: "{count} onglets conservés : enregistrement impossible.",
    undoCloseTabs: "Annuler",
    noOpenTabs: "Ouvrez une note depuis la liste des documents",
    dismissTabsNotice: "Fermer la notification des onglets",
    tabActions: "Actions sur les onglets",
    closeOtherTabs: "Fermer les autres onglets",
    closeTabsToLeft: "Fermer les onglets à gauche",
    closeTabsToRight: "Fermer les onglets à droite",
    newFolder: "Nouveau dossier",
    renameFolder: "Renommer",
    renameDocument: "Renommer le document",
    renameDocumentFailed: "Impossible d’enregistrer le nouveau nom. Réessayez.",
    deleteFolder: "Supprimer le dossier",
    deleteFolderConfirm:
      "Supprimer le dossier « {name} » et tous ses sous-dossiers ? Les {documents} documents qu’ils contiennent seront mis à la corbeille, d’où ils peuvent être restaurés dans le dossier parent.",
    deleteEmptyFolderConfirm:
      "Supprimer le dossier « {name} » et tous ses sous-dossiers ? Ils ne contiennent aucun document.",
    untitledFolder: "Dossier sans titre",
    folderNamePlaceholder: "Nom du dossier",
    dropToRoot: "Déposer ici pour sortir du dossier",
    cannotDropIntoSelf:
      "Impossible de déplacer un dossier dans son sous-dossier",
    newSubfolder: "Nouveau sous-dossier",
    newDocumentHere: "Nouveau document ici",
    treeMenu: "Actions sur l'arborescence",
    aiOrganizer: {
      cleanupTimeFolders: "L’application supprimera {count} dossiers vides ou vidés par ce classement. L’annulation les restaurera.",
      finish: "Terminé",
      "treeHint": "Glissez un article sur un dossier pour le déplacer, ou au-dessus ou en dessous d’un autre pour modifier l’ordre. Les boutons haut/bas de chaque ligne permettent aussi de le réordonner. Cliquez sur un article pour modifier les tags, ou sur le bouton du dossier pour créer un sous-dossier. Les articles déplacés sont cochés automatiquement. Appliquez pour enregistrer.",
      "previewScope": "Seuls les articles de cette organisation sont affichés ; les autres restent inchangés. Les modifications prennent effet après application.",
      "searchTree": "Rechercher articles, dossiers ou tags",
      "expandAll": "Tout développer",
      "collapseAll": "Tout replier",
      "expand": "Développer",
      "collapse": "Replier",
      "noMatches": "Aucun article ou dossier correspondant.",
      "newDirectory": "Nouveau",
      "dragHint": "Glissez cette ligne pour déplacer ou réordonner ; cliquez pour modifier",
      "includeDocument": "Appliquer l’organisation à « {title} »",
      "keptInPlace": "Emplacement conservé",
      "notAnalyzedShort": "Non analysé",
      "reviewShort": "À vérifier",
      "moveUp": "Monter « {title} »",
      "moveDown": "Descendre « {title} »",
      "orderUpdated": "Ordre des articles modifié dans l’aperçu. Appliquez pour enregistrer.",
      "movedTo": "Déplacé vers « {name} » dans l’aperçu. Appliquez pour enregistrer.",
      "manageTags": "Gérer les tags",
      "tagScope": "Gérez les tags des {count} articles cochés dans cet aperçu. Les articles décochés ou hors de cette organisation restent inchangés. Les tags identiques sont fusionnés.",
      "bulkTag": "Ajouter un tag aux articles cochés",
      "renameTag": "Renommer / fusionner",
      "saveTag": "Enregistrer",
      "noTags": "Les articles cochés n’ont pas encore de tags.",
      "tagLimit": "Un article dépasserait cinq tags. Aucune modification groupée n’a été effectuée ; retirez d’abord certains tags.",
      "tagsUpdated": "Tags mis à jour dans l’aperçu. Appliquez pour enregistrer.",
      "originalFolder": "Dossier initial",
      "excludedHint": "Cet article est décoché. Modifiez ses tags, puis cochez-le pour les appliquer ; changer sa destination le coche automatiquement.",
      "folderDropHint": "Déposez des articles dans ce dossier ou sélectionnez un article pour choisir sa destination dans les détails.",
      "createFolderAt": "Créer un dossier dans « {name} »",
      "directoryName": "Nom du dossier ; / pour les sous-dossiers",
      "createDirectory": "Créer un dossier",
      "emptyFolderHint": "Les nouveaux dossiers ne sont enregistrés que s’ils contiennent des articles cochés.",
      "undoSkipped": "Documents ou dossiers modifiés depuis, ignorés lors de l’annulation ; les autres documents ont été restaurés : {titles}.",
      "folderSyncConflict": "Un dossier local présente un conflit de synchronisation. Vérifiez les dossiers et terminez la synchronisation avant de les organiser.",
      "unbilledBatches": "{count} lots n’ont produit aucune suggestion valide. Ces lots ne coûtent aucun credit ; la réserve inutilisée a été libérée.",
      "partialTimeout": "La limite de temps a été atteinte après le traitement de {done}/{total} documents. Les suggestions valides sont conservées. Appliquez-les, puis relancez l’organisation des documents restants ; les documents inachevés sont désélectionnés.",
      "partialFailureLimit": "Trois lots consécutifs n’ont produit aucune suggestion valide. Les appels ont été arrêtés après le traitement de {done}/{total} documents. Appliquez les suggestions valides, puis relancez l’organisation des documents restants ; les documents inachevés sont désélectionnés.",
      "partialFailureRatio": "La moitié des lots traités a échoué. L’analyse a été arrêtée pour éviter d’autres appels infructueux ({done}/{total} documents traités). Les suggestions valides sont conservées et les documents inachevés restent désélectionnés.",
      "providerRejected": "Le fournisseur du modèle a refusé certaines requêtes (HTTP {status}). Cela peut provenir de la configuration du modèle ou des paramètres, des limites d’entrée ou de la modération. Si vous utilisez votre propre clé, vérifiez le nom du modèle et la compatibilité de l’API.",
      "providerRateLimited": "Le fournisseur limite la fréquence des requêtes (HTTP {status}) ; certains documents n’ont reçu aucune suggestion. Réessayez plus tard ou vérifiez les quotas du fournisseur.",
      "providerUnavailable": "Le fournisseur n’a pas pu terminer certaines requêtes (HTTP {status}). Les autres résultats valides sont conservés ; réessayez plus tard.",
      "providerItem": "La requête au modèle pour ce lot a échoué (HTTP {status}). Le dossier et les étiquettes d’origine sont conservés, sans sélection. Modifiez et sélectionnez ce document manuellement, ou vérifiez le fournisseur avant de réessayer.",
      "notAnalyzed": "L’analyse n’a pas été terminée. Le dossier et les étiquettes d’origine sont conservés, sans sélection. Modifiez et sélectionnez ce document manuellement ou réessayez ultérieurement.",
      "invalidBatchesByok": "{count} lots n’ont produit aucune suggestion valide. Votre fournisseur peut facturer les appels avec votre clé ; Koinote ne peut pas rembourser ces frais.",
      "needsReview": "Suggestion IA invalide. Le dossier et les étiquettes d’origine sont conservés, sans sélection. Modifiez puis sélectionnez ce document pour appliquer.",
      "skippedTrash": "Documents déjà dans la corbeille ignorés : {titles}.",
      "excludedConflicts": "{count} documents en conflit ignorés, y compris comme références de classement.",
      "duplicateFolder": "{name} (même nom {index})",
      "syncConflict": "Résolvez les conflits de synchronisation des documents sélectionnés. Ceux des autres documents ne bloquent pas cette action.",
      "noActiveDocuments": "Tous les documents sélectionnés sont dans la corbeille. Aucun changement appliqué.",
      "ambiguousFolder": "Le nouveau chemin correspond à plusieurs dossiers de même nom. Choisissez le dossier existant précis et retirez son nom du nouveau chemin.",
      "busyRetry": "Le serveur est occupé. Réessayez cet aperçu, sans le régénérer ni payer à nouveau.",
      "title": "Organisation par IA",
      "menuDescription": "Ouvrir Koi pour classer les documents du projet par thème. La consigne est modifiable avant l’envoi.",
      "description": "Classez par contenu, rangez dans des dossiers et ajoutez quelques tags utiles. Ajustez l’aperçu avant de l’appliquer.",
      "pickerTitle": "Choisir les documents à organiser",
      "pickerHint": "L’IA reclasse chaque document coché selon son contenu, y compris ceux déjà organisés. Les documents non organisés et ceux des dossiers de dates automatiques sont cochés par défaut ; les dossiers automatiques ne servent plus de destination et sont supprimés une fois vides (l’annulation les restaure).",
      "pickerEmpty": "Aucun document pour l’instant.",
      "selectedCount": "{count} sélectionnés",
      "selectFolder": "Sélectionner tous les documents de « {name} »",
      "automaticFolder": "Automatique",
      "selectAll": "Tout sélectionner",
      "selectNone": "Tout désélectionner",
      "selectDefault": "Rétablir la sélection par défaut",
      "generate": "Générer l’aperçu",
      "preview": "Aperçu du résultat",
      "edit": "Ajuster les documents",
      "folder": "Dossier de destination",
      "newFolder": "Nouveau sous-dossier (facultatif)",
      "newFolderHint": "Séparez les niveaux par /",
      "tags": "Tags",
      "tagsHint": "5 tags maximum, un tag par champ",
      "addTag": "Ajouter un tag",
      "removeTag": "Supprimer le tag",
      "retry": "Recharger",
      "undoPrevious": "Annuler la dernière organisation",
      "root": "Racine",
      "empty": "Tout est organisé. Les nouveaux documents seront inclus la prochaine fois.",
      "estimate": "{count} documents à organiser",
      "credits": "Réserve maximale de {count} credits, facturée selon l’usage réel. Les lots sans suggestion valide, l’application et l’annulation sont gratuits.",
      "byok": "Utilise votre fournisseur IA configuré. Des frais peuvent s’appliquer même sans suggestion valide.",
      "progress": "Analyse de {done} / {total} documents… Vous pouvez fermer et revenir plus tard.",
      "apply": "Appliquer à {count} documents",
      "undo": "Annuler cette organisation",
      "applied": "Organisation appliquée. Vos choix guideront les prochaines suggestions.",
      "undone": "Dossiers, tags et état d’organisation précédents restaurés.",
      "failed": "Impossible de générer l’aperçu. Les credits réservés seront libérés. Réessayez.",
      "conflict": "Des documents ou dossiers ont changé. Générez un nouvel aperçu. L’annulation ne peut pas écraser des modifications ultérieures.",
      "invalid": "Vérifiez les dossiers (60 caractères, 8 niveaux) et les tags (5 maximum, 32 caractères chacun).",
      "saveFailed": "Enregistrez vos documents et terminez la synchronisation en attente, puis réessayez en ligne.",
      "refreshFailed": "Modifications appliquées au cloud, mais actualisation locale impossible. Synchronisez une fois connecté.",
      "close": "Fermer",
      "cancel": "Annuler",
      "selected": "{count} sélectionnés",
      "newRun": "Organiser à nouveau",
      "preparing": "Enregistrement et vérification…",
      "discard": "Abandonner vos ajustements ?",
      "discardDetail": "L’aperçu généré est conservé, mais vos ajustements non appliqués seront perdus.",
      "insufficient": "Credits insuffisants. Rechargez ou changez de fournisseur IA dans les paramètres.",
      "unavailable": "Configurez un fournisseur IA ou réessayez plus tard.",
      "error": "Échec de l’opération. Réessayez.",
      "member": "L’organisation par contenu nécessite un abonnement à vie et un compte cloud.",
      "charged": "{count} credits utilisés",
      "settings": "Paramètres IA",
      "changedEstimate": "Le nombre de documents ou les paramètres IA ont changé. Actualisez l’estimation."
},
    organizer: {
      button: "Organiser les documents",
      rootOnly:
        "Inclut les documents à la racine et ceux déjà classés automatiquement. Les dossiers créés ou importés manuellement, ainsi que leur contenu, restent intacts.",
      smartTitle: "Organisation intelligente",
      smartDescription:
        "Classement par mois de création, puis par semaine au-delà de 20 documents, et enfin par date si nécessaire.",
      activityTitle: "Organisation par activité",
      activityDescription:
        "Classement selon la dernière modification, avec subdivision des groupes chargés par mois, semaine ou date.",
      unknownDate: "Date inconnue",
      weekOfMonth: "Semaine {n}",
      activityRecent7: "7 derniers jours",
      activityRecent30: "8–30 jours",
      activityRecent90: "31–90 jours",
      activityInactive: "91–365 jours",
      activityArchive: "Plus d’un an",
      confirmSummary:
        "Déplacer {documents} documents en utilisant environ {folders} dossiers automatiques.",
      upToDate:
        "Les documents correspondent déjà à cette stratégie. Aucune réorganisation n’est nécessaire.",
      cancel: "Annuler",
      apply: "Organiser maintenant",
      organizing: "Organisation…",
      success: "{count} documents organisés",
      partial:
        "{moved} documents organisés ; {failed} n’ont pas pu être déplacés et pourront être réessayés.",
      failed:
        "Échec de l’organisation. Vérifiez le réseau ou le stockage local, puis réessayez.",
    },
    wechatMathConverted: "{n} formule(s) converties en images",
    wechatMathFailed: "{n} formule(s) en échec ; repli sur le source LaTeX",
    wechatMathTemporaryQuotaExceeded:
      "Le stockage temporaire des images de formules est plein. {n} formule(s) utilisent le source LaTeX ; réessayez après l'expiration d'anciennes images exportées.",
    exportFailed: "Échec de l'export",
    exporting: "Export en cours…",
    importedLocalDraft: "Brouillon local importé",
    toolbar: {
      bold: "Gras",
      italic: "Italique",
      strike: "Barré",
      code: "Code en ligne",
      heading1: "Titre 1",
      heading2: "Titre 2",
      heading3: "Titre 3",
      bulletList: "Liste à puces",
      orderedList: "Liste numérotée",
      taskList: "Liste de tâches",
      table: "Insérer un tableau",
      tableActions: "Actions du tableau",
      tableResize: "Redimensionner le tableau",
      tableResizeWarning:
        "Redimensionner le tableau en {rows} × {columns} ? Le contenu hors de la nouvelle zone sera supprimé.",
      tableAddRowBefore: "Ajouter une ligne au-dessus",
      tableAddRow: "Ajouter une ligne en dessous",
      tableAddColumnBefore: "Ajouter une colonne à gauche",
      tableAddColumn: "Ajouter une colonne à droite",
      tableClearRow: "Vider la ligne actuelle",
      tableClearColumn: "Vider la colonne actuelle",
      tableClearSelection: "Vider les cellules sélectionnées",
      tableSelectRow: "Sélectionner la ligne actuelle",
      tableSelectColumn: "Sélectionner la colonne actuelle",
      tableDeleteRow: "Supprimer la ligne actuelle",
      tableDeleteColumn: "Supprimer la colonne actuelle",
      tableDelete: "Supprimer le tableau",
      tableHeaderRow: "Définir la ligne d’en-tête",
      tableAlignLeft: "Aligner la colonne à gauche",
      tableAlignCenter: "Centrer la colonne",
      tableAlignRight: "Aligner la colonne à droite",
      blockquote: "Citation",
      codeBlock: "Bloc de code",
      link: "Lien",
      linkPrompt: "Saisissez l'URL",
      hint: "Barre de mise en forme",
    },
    sample: `# Bienvenue sur Koinote

Voici un éditeur Markdown WYSIWYG **façon Typora** — rendu en temps réel, sans séparation source/aperçu.

## Essayez ceci

- Tapez \`# \` pour créer un titre
- Tapez \`- \` pour créer une liste
- Tapez \`> \` pour créer une citation
- Tapez trois accents graves pour créer un bloc de code

> Tout est stocké en Markdown fidèle, prêt à exporter à tout moment.

\`\`\`js
function hello(name) {
  return \`Hello, \${name}!\`;
}
\`\`\`

| Fonctionnalité | Prise en charge |
|----------------|-----------------|
| Titre | ✅ |
| Tableau | ✅ |
| Coloration du code | ✅ |

- [x] Listes de tâches prises en charge
- [ ] Quelque chose encore à faire
`,
  },
  common: {
    retry: "Réessayer",
    theme: "Changer de thème",
    language: "Langue",
  },
  notFound: {
    title: "Page introuvable",
    description:
      "Ce lien est peut-être obsolète ou mal saisi. Revenez à l’accueil ou cherchez ce qu’il vous faut dans la documentation.",
    backHome: "Retour à l’accueil",
    openDocs: "Consulter la documentation",
  },
  changelog: {
    eyebrow: "En amélioration continue",
    title: "Journal des modifications",
    subtitle:
      "Découvrez les nouveautés, améliorations et corrections de chaque version de Koinote.",
    unreleased: "À venir",
    newLabel: "Nouveau",
    sourceLink: "Voir la source sur GitHub",
    sourceNote:
      "Cette page reste synchronisée avec le journal français du dépôt open source.",
    categories: {
      Added: "Ajouts",
      Changed: "Modifications",
      Fixed: "Corrections",
      Security: "Sécurité",
      Deprecated: "Obsolescence",
      Removed: "Suppressions",
    },
  },
  desktopAuth: {
    sessionUnavailable: "Impossible de vérifier votre connexion",
    credentialsUnavailable: "Koinote ne peut pas accéder à la connexion enregistrée dans le gestionnaire d’identifiants du système. Sur Mac, déverrouillez le trousseau de session et autorisez Koinote si macOS le demande, puis réessayez.",
    sessionRetryHint: "Le service ou le réseau est temporairement indisponible. Votre connexion enregistrée a été conservée. Réessayez.",
    accountMismatch: "Le compte vérifié diffère du compte enregistré. Votre connexion et vos documents locaux sont conservés. Autorisez à nouveau pour rétablir la synchronisation.",
    reauthorize: "Autoriser à nouveau",
    reauthorizeOpened: "Terminez l’autorisation dans votre navigateur, puis revenez dans l’application.",
    retrySession: "Réessayer",

    eyebrow: "Application de bureau",
    title: "Autoriser l’application Koinote",
    description:
      "L’application conserve des copies hors ligne des documents et images sur cet appareil, puis synchronise les modifications au retour du réseau.",
    permissionsTitle: "Après autorisation, l’application peut :",
    permissionDocuments:
      "Lire, créer, organiser, partager et placer vos documents et dossiers dans la corbeille",
    permissionOffline:
      "Conserver les documents, les images en attente et jusqu’à 512 Mo de cache d’images sur cet appareil",
    permissionIdentity:
      "Lire les informations de base du compte actuellement connecté",
    approve: "Autoriser et revenir à l’application",
    cancel: "Annuler",
    signIn: "Se connecter pour continuer",
    invalid:
      "Ce lien d’autorisation est invalide. Revenez dans l’application et réessayez.",
    failed: "L’autorisation n’a pas pu aboutir. Veuillez réessayer.",
    staleCallback: "Ce lien de connexion provient d’une tentative précédente. Terminez l’autorisation la plus récente dans votre navigateur.",
    timeout:
      "L’autorisation a expiré. Revenez dans l’application et reconnectez-vous.",
  },
  desktopLocalMode: {
    badge: "Mode local",
    title: "Écrire uniquement sur cet appareil",
    description:
      "Aucun compte requis. Les documents et images sont chiffrés sur cet appareil, jamais envoyés, et les fonctions distantes sont désactivées.",
    setupTitle: "Définir un mot de passe local",
    setupDescription:
      "Ce mot de passe chiffre et déverrouille les données locales. Il n’est jamais envoyé et ne peut pas être récupéré.",
    unlockTitle: "Déverrouiller le mode local",
    unlockDescription:
      "Saisissez le mot de passe local pour accéder aux documents de cet appareil.",
    password: "Mot de passe du mode local",
    confirmPassword: "Confirmer le mot de passe",
    passwordHint:
      "Au moins 8 caractères. Il sera redemandé après la fermeture de l’application.",
    create: "Créer et ouvrir le mode local",
    unlock: "Déverrouiller",
    creating: "Création…",
    unlocking: "Déverrouillage…",
    useAccount: "Utiliser un compte Koinote",
    enterLocalMode: "Passer en mode local",
    lock: "Verrouiller le mode local",
    encrypted:
      "Documents, noms de dossiers et images sont chiffrés en AES-GCM avant leur stockage dans SQLite.",
    networkDisabled:
      "Le mode local bloque synchronisation, mises à jour, partage, paiement, MCP et toute autre requête distante.",
    passwordMismatch: "Les mots de passe ne correspondent pas.",
    invalidPassword: "Le mot de passe est incorrect.",
    genericError:
      "Le mode local est indisponible. Redémarrez l’application et réessayez.",
    localSubtitle:
      "Vous êtes en mode local. Les modifications restent sur cet appareil et ne sont pas synchronisées.",
    localStorageTitle: "Stockage entièrement local",
    localStorageDescription:
      "Il n’existe aucune copie cloud ni récupération automatique. Exportez régulièrement une sauvegarde ZIP.",
    trashRetention:
      "Les documents de la corbeille locale ne sont jamais supprimés automatiquement.",
    importTitle: "Importer les données locales",
    importDescription:
      "Après vérification du mot de passe, copiez les documents, dossiers et images référencées vers ce compte. Cette copie reste indépendante.",
    importButton: "Vérifier et importer",
    importing: "Importation…",
    importSuccess:
      "{documents} documents, {folders} dossiers et {images} images importés. Ils suivent maintenant la synchronisation normale.",
    importEmpty: "Le mode local ne contient encore aucun document à importer.",
    importPassword: "Saisissez le mot de passe local",
    importWarning:
      "Une nouvelle importation crée une autre copie indépendante sans écraser la précédente.",
  },
  desktopBilling: {
    successTitle: "Paiement terminé",
    cancelledTitle: "Paiement annulé",
    description:
      "Retour à l’application Koinote. L’application va confirmer cet achat et actualiser automatiquement l’avantage correspondant.",
    openApp: "Ouvrir l’application Koinote",
    invalid:
      "Ce lien de retour de paiement est invalide. Revenez dans l’application et réessayez.",
    dismiss: "Fermer l’état du paiement",
  },
  desktopHome: {
    eyebrow: "Espace de travail",
    welcome: "Bon retour, {name}",
    subtitle:
      "Reprenez là où vous vous étiez arrêté. Les modifications sont d’abord enregistrées sur cet appareil, puis synchronisées en ligne.",
    newDocument: "Nouveau document",
    importDocuments: "Importer du Markdown",
    createFailed: "Impossible de créer le document. Réessayez.",
    loadFailed:
      "Impossible de lire les documents locaux. Redémarrez l’application et réessayez.",
    continueTitle: "Continuer à écrire",
    recentTitle: "Documents récents",
    allDocuments: "Tout afficher",
    updated: "Mis à jour le {date}",
    emptyTitle: "Commencez votre premier document",
    emptyDescription:
      "Créez un document vierge ou ouvrez Mes documents pour importer des fichiers Markdown et des archives ZIP.",
    syncTitle: "État de la synchronisation",
    syncDescription:
      "Les modifications locales sont synchronisées automatiquement en ligne. En cas de conflit, vous choisissez la version à conserver.",
    offlineTitle: "Prêt pour le mode hors ligne",
    offlineDescription:
      "Les documents et images sont conservés sur cet appareil. Vous pouvez coller des images et écrire hors ligne ; elles seront envoyées et remplacées par leurs URL au retour du réseau.",
    documentCount: "{count} documents disponibles localement",
    imageCacheUsage:
      "Images locales {total} ; cache hébergé {cached} / {limit}, originaux à synchroniser {pending}",
    clearImageCache: "Vider le cache d’images hébergées",
    clearingImageCache: "Nettoyage…",
    imageCacheCleared:
      "Le cache supprimable a été vidé ; les originaux en attente de synchronisation ont été conservés. Les images seront remises en cache à l’ouverture des documents.",
    imageMaintenanceDelayed:
      "La maintenance des images est retardée. Vos documents sont synchronisés et l’application réessaiera automatiquement.",
  },
  desktopUpdate: {
    check: "Rechercher des mises à jour",
    checking: "Recherche d’une mise à jour",
    checkingDescription:
      "Connexion à GitHub Releases pour obtenir la dernière version.",
    availableTitle: "Mise à jour disponible",
    availableDescription:
      "Koinote {next} est disponible. Vous utilisez la version {current}.",
    downloadAndRestart: "Télécharger et redémarrer",
    downloading: "Téléchargement et installation de la mise à jour",
    currentTitle: "Koinote est à jour",
    currentDescription: "Ce client utilise déjà la dernière version.",
    failedTitle: "Échec de la mise à jour",
    failedDescription:
      "Le service de mise à jour est indisponible. Vérifiez votre connexion et réessayez.",
    saveFailedDescription:
      "Les modifications actuelles n’ont pas pu être enregistrées en toute sécurité. Copiez le contenu avant de réessayer.",
    retry: "Réessayer",
    later: "Plus tard",
    close: "Fermer",
  },
  desktopSync: {
    partial: "Certaines modifications restent à synchroniser",
    synced: "Synchronisé",
    syncing: "Synchronisation",
    offline: "Modification hors ligne",
    pending: "modifications en attente",
    error: "Échec de la synchronisation ; cliquez pour réessayer",
    conflicts: "conflits à résoudre",
    conflictsTitle: "Résoudre les conflits",
    conflictsDescription:
      "Ces documents ont changé localement et dans le cloud. Choisissez la copie à conserver ; aucune ne sera écrasée silencieusement.",
    keepLocal: "Garder la copie locale",
    useCloud: "Utiliser la copie cloud",
    close: "Résoudre plus tard",
    logoutWarning:
      "Cet appareil contient {pending} modifications non synchronisées, dont {conflicts} conflits. Continuer supprimera définitivement ce contenu local. Se déconnecter quand même ?",
    logoutSaveFailed:
      "Les modifications actuelles n’ont pas pu être enregistrées localement ; la déconnexion a été annulée. Réessayez ou copiez le contenu avant de vous déconnecter.",
  },
  footer: {
    brandCn: "锦鲤笔记",
    product: "Produit",
    docs: "Docs et intégrations",
    editor: "Éditeur",
    download: "Télécharger l’application",
    pricing: "Tarifs",
    docsCenter: "Documentation",
    aiGuide: "Guide de l’assistant IA intégré",
    mcpGuide: "Guide MCP",
    agentDocs: "Fichiers pour agents",
    versionHistoryGuide: "Guide du versionnage",
    home: "Accueil",
    built: "Nous avons aussi créé",
    company: "Société",
    companyName: "Fomalhaut Labs",
    legal: "Mentions légales",
    privacy: "Politique de confidentialité",
    terms: "Conditions d’utilisation",
    cookies: "Politique de cookies",
    copyright: "Koinote",
    allRightsReserved: "Tous droits réservés",
    contact: "Contact",
    changelog: "Journal des modifications",
  },
  legal: {
    updatedLabel: "Mis à jour le",
    effectiveLabel: "En vigueur le",
    backHome: "Retour à l’accueil",
    relatedTitle: "Textes associés",
    terms: {
      title: "Conditions d’utilisation",
      summary:
        "Ces conditions encadrent votre utilisation de Koinote. En continuant à utiliser le service, vous les acceptez.",
      sections: [
        {
          title: "Acceptation des conditions",
          body: [
            "En accédant à Koinote ou en l’utilisant, vous acceptez d’être lié par ces conditions. Si vous n’en acceptez pas une partie, veuillez cesser d’utiliser le service.",
          ],
        },
        {
          title: "Description du service",
          body: [
            "Koinote fournit l’écriture, le stockage, l’export et le partage de Markdown en ligne.",
          ],
          items: [
            "Édition Markdown WYSIWYG avec sauvegarde automatique",
            "Gestion des documents et des dossiers",
            "Envoi et hébergement d’images",
            "Export en Markdown, HTML, PDF, DOCX et formats adaptés à WeChat, Zhihu et X",
            "Liens de partage en lecture seule, protégés par mot de passe si vous le souhaitez",
          ],
        },
        {
          title: "Votre compte",
          body: [
            "Vous êtes responsable de toute activité sur votre compte, y compris de la protection de votre mot de passe et de vos sessions. Si vous pensez que votre compte est compromis, contactez-nous rapidement.",
          ],
          items: [
            "Ne pas s’inscrire sous l’identité d’autrui",
            "Ne pas partager vos identifiants",
            "Signaler les problèmes de sécurité de manière responsable plutôt que de les exploiter publiquement",
          ],
        },
        {
          title: "Vos contenus",
          body: [
            "Les documents que vous écrivez et les images que vous envoyez restent les vôtres. Nous n’en revendiquons aucune propriété et ne les utilisons pas à des fins étrangères au fonctionnement du service.",
            "Pour faire fonctionner le service, nous devons stocker, transmettre et afficher ces contenus dans la mesure nécessaire : écrire les documents en base, placer les images dans le stockage objet, et les montrer aux visiteurs lorsque vous activez le partage.",
          ],
        },
        {
          title: "Usage acceptable",
          body: [
            "Les comportements suivants peuvent entraîner une suspension ou une résiliation.",
          ],
          items: [
            "Envoyer ou partager des contenus illicites, y compris contrefaisants",
            "Utiliser l’hébergement d’images comme service général de distribution de fichiers ou de hotlinking",
            "Contourner les quotas par automatisation, ou effectuer des tests de charge sur le service",
            "Tenter d’accéder sans autorisation aux documents ou liens de partage d’autrui",
          ],
        },
        {
          title: "Liens de partage",
          body: [
            "Une fois le partage activé, toute personne disposant du lien peut consulter la première moitié du document sans se connecter. La lecture intégrale nécessite un compte et une connexion. Un mot de passe ajoute une protection ; choisissez avec soin ce que vous partagez.",
            "Vous pouvez révoquer le partage ou régénérer le lien à tout moment ; les anciens liens cessent immédiatement de fonctionner.",
          ],
        },
        {
          title: "Disponibilité",
          body: [
            "Nous visons la stabilité mais ne garantissons pas un accès ininterrompu. Maintenances, mises à niveau et pannes de tiers peuvent provoquer des indisponibilités temporaires. Conservez une sauvegarde exportée de ce qui compte.",
          ],
        },
        {
          title: "Accès à vie",
          body: [
            "« À vie » désigne un statut membre payé une seule fois, sans renouvellement et non transférable, tant que votre compte et le service Koinote existent. Ce n’est pas une promesse d’exploitation perpétuelle du service.",
            "L’offre inclut actuellement 10 Go fixes de stockage cloud partagés entre documents et images ; les bonus d’invitation sont distincts. Aucune augmentation automatique future de ce quota de base n’est promise.",
            "Les avantages IA futurs signifient une éligibilité membre si et quand les fonctions concernées sont lancées. Aucune date, fonction, modèle ou fournisseur n’est garanti, et cela ne signifie pas une inférence gratuite illimitée. Des limites raisonnables d’usage, de coût, de région, de modèle ou de fournisseur peuvent s’appliquer et seront précisées au lancement.",
            "La suppression du compte met immédiatement fin au statut membre. Elle ne déclenche pas automatiquement de remboursement, sans limiter les droits légaux au remboursement ou ceux du consommateur.",
          ],
        },
        {
          title: "Résiliation",
          body: [
            "Nous pouvons suspendre ou résilier l’accès en cas d’abus, de fraude, de risque de sécurité ou de violation de ces conditions. Vous pouvez cesser d’utiliser le service à tout moment.",
            "Les documents passent d’abord par une corbeille de 30 jours. Les images associées ne sont supprimées en arrière-plan qu’après suppression définitive ou expiration, si aucun autre document ne les référence.",
          ],
        },
        {
          title: "Avertissement et limitation de responsabilité",
          body: [
            "Le service est fourni « en l’état ». Dans la limite maximale permise par la loi applicable, nous ne sommes pas responsables des pertes indirectes, pertes de données ou pertes de profits résultant de l’utilisation ou de l’impossibilité d’utiliser le service.",
          ],
        },
        {
          title: "Modification des conditions",
          body: [
            "Nous pouvons mettre à jour ces conditions. Les changements substantiels seront reflétés par la date de mise à jour de cette page ; l’usage continu vaut acceptation.",
          ],
        },
        {
          title: "Contact",
          body: [
            "Les questions sur ces conditions peuvent être envoyées à cfjwlchangji@gmail.com.",
          ],
        },
      ],
    },
    privacy: {
      title: "Politique de confidentialité",
      summary:
        "Cette politique explique quelles informations Koinote collecte, pourquoi, comment elles sont utilisées et protégées, et comment vous pouvez les contrôler.",
      sections: [
        {
          title: "Informations collectées",
          body: [
            "Nous ne collectons que ce qui est nécessaire pour fournir le service.",
          ],
          items: [
            "Données de compte : e-mail, nom d’utilisateur, nom affiché et mot de passe haché",
            "En cas de connexion sociale, le profil de base renvoyé par Google ou GitHub (e-mail, nom d’utilisateur, avatar)",
            "Vos contenus : titres et corps des documents, arborescence des dossiers, images envoyées",
            "Association au compte officiel WeChat : AppID, AppSecret chiffré et date d’association",
            "Paramètres de partage : jetons de partage et mots de passe d’accès hachés",
            "Commentaires des utilisateurs : texte du commentaire, page source et informations client",
            "Journaux d’exploitation : horodatage, IP et User-Agent, nécessaires au débogage et à la lutte contre les abus",
            "Mesures produit internes : date du premier accomplissement pour l’inscription, le premier document, l’envoi d’image, l’export, l’appel MCP et le paiement ; au plus une date d’activité par compte et par jour ; les pages partagées maintiennent aussi un compteur agrégé de lectures",
          ],
        },
        {
          title: "Ce que nous ne collectons pas",
          body: [
            "Aucun SDK publicitaire ni d’analyse comportementale tierce. Nous n’établissons pas de profil publicitaire et n’utilisons pas le contenu de vos documents pour entraîner des modèles. Les mesures produit ne stockent jamais les titres, le corps des documents, les recherches, les noms de fichiers importés ni l’identité des lecteurs d’un partage.",
          ],
        },
        {
          title: "Utilisation des informations",
          body: [
            "Les informations collectées servent uniquement aux finalités suivantes.",
          ],
          items: [
            "Fournir les fonctions essentielles : sauvegarde et synchronisation des documents, hébergement des images, liens de partage et création de brouillons WeChat à votre demande",
            "Vous authentifier et maintenir votre session",
            "Diagnostiquer les pannes et prévenir les abus ou attaques",
            "Comprendre de façon agrégée l’inscription, la première création, l’envoi d’image, l’export, MCP, la conversion de paiement et la rétention J1/J7/J30",
            "Répondre lorsque vous nous contactez",
          ],
        },
        {
          title: "Lieu de stockage",
          body: [
            "Le corps des documents et les données de compte résident dans notre base PostgreSQL auto-hébergée. Les images résident dans Cloudflare R2 et sont servies via notre Worker, ce qui signifie que les identifiants de stockage ne sont jamais transmis au navigateur.",
          ],
        },
        {
          title: "Tiers",
          body: [
            "Le fonctionnement de Koinote repose sur un petit nombre de fournisseurs d’infrastructure, chacun ne traitant les données que dans son propre rôle.",
          ],
          items: [
            "Cloudflare : CDN, Workers et stockage objet R2",
            "Google et GitHub : vérification d’identité, uniquement si vous choisissez de vous connecter avec eux",
            "Stripe : traitement du paiement de l’abonnement, avec l’adresse e-mail, le montant, la devise et les identifiants de paiement nécessaires au règlement",
            "Feishu : canal facultatif de notification interne des paiements ; seuls l’identifiant utilisateur Koinote, le montant, la devise et les identifiants de commande sont transmis, jamais l’e-mail ni le contenu des documents",
            "Fournisseur du modèle de couverture IA : reçoit le prompt saisi uniquement lorsque vous générez une couverture WeChat, jamais l’AppSecret ni le corps de l’article",
          ],
        },
        {
          title: "Conservation et suppression",
          body: [
            "Les documents passent d’abord par une corbeille de 30 jours ; contenu, versions, images et utilisation du stockage restent conservés. Après suppression définitive ou expiration, les images non référencées ailleurs sont mises en file d’attente de suppression.",
            "Vous pouvez supprimer immédiatement tout le compte depuis le tableau de bord en saisissant l’adresse actuelle puis en confirmant. Le compte, les documents, versions, partages, jetons MCP, l’association WeChat et le registre d’images sont supprimés ; les images associées sont retirées du stockage objet en arrière-plan. Cette action est irréversible.",
            "Les données de paiement Stripe minimales nécessaires à la fiscalité, aux litiges et à la lutte contre la fraude sont dissociées du compte et conservées conformément à la loi. Les données supprimées présentes dans les sauvegardes expirent avec leur cycle de conservation et ne servent pas à restaurer un compte supprimé.",
            "Le texte des commentaires, la page source et les informations client que vous avez envoyés sont dissociés du compte puis conservés pour le diagnostic et l’amélioration du produit ; ils peuvent toujours contenir les données personnelles que vous avez saisies.",
            "Si vous ne pouvez pas vous connecter ou souhaitez exercer un autre droit légal, contactez-nous à l’adresse ci-dessous.",
          ],
        },
        {
          title: "Sécurité",
          body: [
            "Nous utilisons HTTPS en transit, le stockage haché des mots de passe et l’isolation des permissions en base. Aucun système ne peut être garanti parfaitement sûr : évitez de conserver dans vos notes des éléments très sensibles comme des numéros de carte ou des pièces d’identité.",
          ],
        },
        {
          title: "Vos droits",
          body: [
            "Vous pouvez consulter et modifier les informations du compte, exporter tous les documents, et supprimer des documents ou le compte directement depuis le tableau de bord. Si votre droit local accorde d’autres droits d’accès, de rectification, de portabilité ou d’effacement, vous pouvez les exercer via l’adresse ci-dessous.",
          ],
        },
        {
          title: "Enfants",
          body: [
            "Le service ne s’adresse pas aux enfants de moins de 14 ans. Si nous découvrons un tel compte, nous le supprimons.",
          ],
        },
        {
          title: "Contact",
          body: [
            "Les demandes relatives à la confidentialité peuvent être envoyées à cfjwlchangji@gmail.com.",
          ],
        },
        {
          title: "Mesure du trafic web",
          body: ["Les statistiques internes enregistrent l’heure de consultation, le type de page anonymisé, ainsi que le premier domaine référent et le type de page d’arrivée de l’onglet. Un identifiant aléatoire du navigateur est envoyé à notre point de collecte de même origine. Le serveur conserve une empreinte calculée pour chaque date Asia/Shanghai (UTC+8). Les consultations sont conservées 30 jours et les données expirées sont supprimées chaque heure. Les agrégats décrivent les pages vues, les navigateurs identifiables et les sources, dont les services d’IA.", "Nous comptons aussi les actions comme commencer un modèle, choisir un installateur ou copier un document partagé. Le type d’action, l’heure et un identifiant aléatoire sont conservés 30 jours. Ces événements ne contiennent ni identifiant de compte ou de navigateur ni contenu de document."],
        },
      ],
    },
    cookies: {
      title: "Politique de cookies",
      summary:
        "Cette politique explique quels cookies et quel stockage navigateur Koinote utilise, et à quoi chacun sert.",
      sections: [
        {
          title: "Cookies essentiels",
          body: [
            "Nous utilisons un unique cookie de session pour mémoriser votre connexion. Il est HttpOnly et SameSite, donc illisible par les scripts de la page. Le bloquer rend la connexion impossible.",
          ],
        },
        {
          title: "Stockage local du navigateur",
          body: [
            "Les préférences suivantes sont conservées dans le localStorage de votre navigateur et ne sont jamais envoyées au serveur. Effacer les données du navigateur les réinitialise.",
          ],
          items: [
            "koinote-theme : choix du thème clair ou sombre",
            "koinote-locale : langue de l’interface",
            "Brouillons locaux écrits hors connexion, importés dans votre compte après connexion",
          ],
        },
        {
          title: "Ce que nous n’utilisons pas",
          body: [
            "Pas de cookies publicitaires, pas de pixels de suivi intersites, pas de scripts d’analyse comportementale tiers.",
          ],
        },
        {
          title: "Cookies tiers",
          body: [
            "Choisir de se connecter avec Google ou GitHub vous redirige vers leur site, qui peut déposer ses propres cookies. Cela relève de leurs politiques de confidentialité respectives.",
          ],
        },
        {
          title: "Gérer les cookies",
          body: [
            "La plupart des navigateurs permettent d’inspecter, bloquer ou supprimer les cookies. Notez que bloquer le cookie de session vous empêchera de rester connecté.",
          ],
        },
        {
          title: "Contact",
          body: [
            "Les questions sur les cookies peuvent être envoyées à cfjwlchangji@gmail.com.",
          ],
        },
        {
          title: "Stockage des statistiques web",
          body: ["La base IndexedDB koinote_browser_analytics conserve un identifiant aléatoire pour dédupliquer les visites du même jour entre pages et onglets. L’entrée sessionStorage koinote_browser_first_touch_v1 conserve le premier domaine référent, le chemin d’arrivée anonymisé et l’heure de l’onglet, y compris après rechargement et restauration de session. Effacer les données du site réinitialise ces informations. Si le stockage est limité, des consultations peuvent être comptées avec une indication de l’identification manquante."],
        },
        {
          title: "Brouillons des modèles publics",
          body: ["Les brouillons restent dans le sessionStorage de cet onglet et peuvent être restaurés pendant deux heures. Leur contenu est envoyé lorsque vous confirmez la création du document après connexion."],
        },
      ],
    },
  },
  errors: {
    human_verification_required: "Effectuez le contrôle de sécurité avant de demander un code par e-mail.",
    human_verification_failed: "Le contrôle a expiré ou a échoué. Veuillez le refaire.",
    human_verification_unavailable: "La vérification humaine est temporairement indisponible. Réessayez plus tard.",
    bad_request: "Requête invalide",
    feedback_category_invalid: "Choisissez Bug ou Expérience.",
    feedback_message_required: "Saisissez votre commentaire.",
    feedback_message_invalid:
      "Le commentaire contient des caractères non pris en charge. Supprimez-les puis réessayez.",
    feedback_message_too_long:
      "Le commentaire ne peut pas dépasser 4 000 caractères.",
    feedback_page_invalid:
      "La page actuelle est invalide. Actualisez puis réessayez.",
    missing_fields:
      "Le nom d'utilisateur, l'e-mail et le mot de passe sont tous requis",
    invalid_email: "Format d’e-mail invalide",
    invalid_invitation_code:
      "Ce code d’invitation est invalide. Vérifiez-le puis réessayez",
    email_already_registered: "Cette adresse e-mail est déjà inscrite",
    verification_code_required:
      "Saisissez le code de vérification reçu par e-mail",
    invalid_verification_code: "Le code de vérification est incorrect",
    verification_code_expired: "Le code a expiré. Demandez-en un nouveau",
    verification_attempts_exceeded:
      "Trop de tentatives incorrectes. Demandez un nouveau code",
    verification_rate_limited: "Trop de demandes de code. Réessayez plus tard",
    email_send_failed:
      "Impossible d’envoyer l’e-mail de vérification. Réessayez",
    email_not_verified: "Cette adresse e-mail n’a pas été vérifiée",
    email_already_verified:
      "Cette adresse e-mail est déjà vérifiée. Revenez à la connexion normale",
    password_too_short: "Le mot de passe doit comporter au moins 6 caractères",
    conflict: "L'e-mail ou le nom d'utilisateur est déjà pris",
    invalid_credentials: "Compte ou mot de passe incorrect",
    current_password_incorrect: "Le mot de passe actuel est incorrect",
    password_not_available: "Ce compte ne possède pas de mot de passe Koinote",
    unauthorized: "Non connecté",
    session_expired: "Session expirée",
    server_error: "Erreur serveur, veuillez réessayer plus tard",
    invalid_custom_media_name: "Le nom de la plateforme est requis et ne peut pas dépasser 80 caractères",
    invalid_custom_media_endpoint: "L’endpoint API doit être une URL HTTPS publique sans paramètres de requête",
    invalid_custom_media_token: "Le jeton Bearer est invalide ou trop volumineux. Vérifiez-le puis réessayez",
    custom_media_platform_name_exists: "Une plateforme personnalisée portant ce nom existe déjà",
    custom_media_platform_limit_reached: "Vous pouvez créer jusqu’à 20 plateformes personnalisées",
    custom_media_platform_disabled: "Cette plateforme personnalisée est désactivée",
    custom_media_publish_failed: "La plateforme personnalisée n’a pas pu recevoir l’article",
    custom_media_credential_unavailable: "Le jeton de la plateforme personnalisée est indisponible. Configurez-le à nouveau",
    custom_media_article_invalid: "Le contenu de l’article est invalide ou trop volumineux",
    media_platform_disabled: "Cette plateforme de publication est désactivée dans vos réglages",
    wechat_credentials_invalid: "L’AppID ou l’AppSecret WeChat est incorrect",
    wechat_ip_not_allowed:
      "L’IP de sortie du serveur n’est pas dans la liste blanche WeChat",
    wechat_api_unauthorized:
      "Ce compte officiel n’a pas accès aux API de brouillons ou de médias",
    wechat_api_limit_reached: "Le quota quotidien de l’API WeChat est atteint",
    wechat_provider_error:
      "WeChat a refusé la requête. Vérifiez les réglages du compte",
    wechat_provider_unavailable: "WeChat est temporairement indisponible",
    wechat_account_not_bound: "Associez d’abord un compte officiel WeChat",
    wechat_account_already_bound:
      "Ce compte officiel est déjà associé à un autre compte Koinote",
    wechat_account_limit_reached:
      "Chaque compte Koinote peut associer jusqu’à 5 comptes officiels WeChat",
    wechat_account_label_invalid:
      "Le libellé du compte officiel ne peut pas dépasser 40 caractères",
    wechat_credentials_unavailable:
      "Le chiffrement des identifiants WeChat n’est pas configuré",
    wechat_cover_input_invalid:
      "Le prompt, le format ou l’image de couverture est invalide",
    wechat_cover_model_unavailable:
      "Le modèle de génération de couverture n’est pas configuré",
    wechat_cover_generation_failed:
      "Le service de génération de couverture a échoué",
    wechat_title_invalid:
      "Le titre du brouillon WeChat doit contenir entre 1 et 64 caractères",
    wechat_draft_input_invalid:
      "Le contenu du brouillon WeChat est invalide ou trop volumineux",
    wechat_cover_upload_failed:
      "La couverture n’a pas pu être envoyée aux médias WeChat",
    wechat_image_unreachable:
      "Une image de l’article n’est pas accessible publiquement",
    wechat_content_image_failed:
      "Une image n’a pas pu être transférée vers WeChat",
    wechat_draft_create_failed:
      "WeChat n’a pas pu créer le brouillon. Vérifiez les autorisations",
    zhihu_account_invalid:
      "Le format de l’App Key ou de l’App Secret Zhihu est invalide",
    zhihu_app_secret_required:
      "Un App Secret est requis pour associer ou modifier l’App Key Zhihu",
    zhihu_app_key_already_bound:
      "Cette App Key Zhihu est déjà associée à un autre compte Koinote",
    zhihu_credential_unavailable:
      "Le chiffrement des identifiants Zhihu n’est pas configuré",
    zhihu_account_not_bound: "Associez d’abord un compte Zhihu",
    zhihu_publish_input_invalid:
      "Le titre ou le contenu de l’article Zhihu est invalide",
    zhihu_provider_unavailable:
      "Zhihu est temporairement indisponible. Réessayez plus tard",
    zhihu_publish_failed:
      "Zhihu a refusé l’article. Vérifiez son contenu puis réessayez",
    zhihu_images_unsupported:
      "La publication Zhihu ne prend pas encore en charge les articles contenant des images. Supprimez-les ou choisissez une autre plateforme.",
    x_partial_publish:
      "Seule une partie du fil X a été publiée. Vérifiez X avant de réessayer.",
    x_oauth2_account_not_bound: "Connectez d’abord un compte X avec OAuth 2.0",
    x_oauth2_not_configured:
      "OAuth 2.0 de X n’est pas configuré sur ce serveur",
    x_oauth2_token_invalid:
      "L’autorisation X a expiré. Reconnectez votre compte",
    x_article_too_long:
      "L’Article X dépasse la limite officielle de 10 000 caractères. Raccourcissez-le puis réessayez",
    x_article_unavailable:
      "Ce compte X ou cette application développeur n’a pas accès à l’API Articles. Vérifiez X Premium et les autorisations développeur",
    x_article_draft_only:
      "X a enregistré le brouillon de l’Article et déduit 20 credits sans pouvoir le publier. Vérifiez vos brouillons X avant de réessayer afin d’éviter les doublons",
    x_image_source_unavailable:
      "Une image de cet article n’est plus disponible. Téléversez-la à nouveau avant de publier",
    x_image_upload_failed:
      "X n’a pas pu téléverser l’image de l’article. Vérifiez l’image puis réessayez",
    x_provider_unavailable:
      "X est temporairement indisponible. Réessayez plus tard",
    x_publish_failed:
      "X a refusé l’article. Vérifiez son contenu puis réessayez",
    oauth_unsupported: "Fournisseur de connexion non pris en charge",
    oauth_not_configured:
      "Cette méthode de connexion n'est pas encore configurée",
    oauth_denied: "Autorisation annulée",
    oauth_missing_params: "Paramètres de rappel OAuth manquants",
    oauth_invalid_state: "Session de connexion expirée, veuillez réessayer",
    oauth_exchange_failed: "Échec de la connexion, veuillez réessayer",
    oauth_profile_failed:
      "Impossible de lire votre profil auprès du fournisseur",
    oauth_sync_failed:
      "Échec de la synchronisation du compte, veuillez réessayer",
    title_too_long: "Le titre est trop long",
    content_too_large: "Document trop volumineux pour être enregistré",
    pdf_path_must_be_absolute: "Choisissez un emplacement valide pour le PDF",
    pdf_path_must_end_with_pdf:
      "Le nom du fichier PDF doit se terminer par .pdf",
    pdf_parent_directory_missing:
      "Le dossier sélectionné n’existe plus. Choisissez un autre emplacement",
    pdf_path_invalid_unicode:
      "Le chemin contient des caractères non pris en charge. Modifiez le nom ou l’emplacement",
    pdf_output_too_large:
      "Le PDF exporté dépasse 512 Mo. Retirez les grandes images puis réessayez",
    pdf_output_invalid: "Le PDF généré est incomplet. Veuillez réessayer",
    pdf_export_timed_out:
      "L’export PDF a expiré. Réduisez le document ou les images puis réessayez",
    pdf_export_window_missing:
      "La fenêtre du document est indisponible. Rouvrez le document puis réessayez",
    pdf_export_channel_closed:
      "L’export PDF s’est interrompu de façon inattendue. Réessayez",
    pdf_export_unsupported_platform:
      "L’export PDF en un clic n’est pas pris en charge sur ce système",
    image_fetch_rejected: "Cette adresse d'image n'est pas autorisée",
    image_fetch_failed:
      "Impossible de récupérer cette image depuis son site d'origine",
    too_deep:
      "Les dossiers sont trop imbriqués pour en créer un autre à l'intérieur",
    too_many_items: "Sélectionnez au maximum 1 000 éléments à la fois",
    name_too_long: "Nom de dossier trop long",
    invalid_move: "Impossible de déplacer ce dossier ici",
    delete_sync_pending: "Certains documents à supprimer contiennent des modifications non synchronisées ; rien n’a été supprimé. Réessayez et confirmez, ou attendez la fin de la synchronisation.",
    folder_delete_sync_conflict: "Ce dossier contient des documents en conflit de synchronisation. Résolvez les conflits avant de supprimer le dossier.",
    document_revision_conflict:
      "Ce document a été modifié ailleurs. Actualisez puis réessayez",
    publication_sending: "Un article est en cours d’envoi. Attendez la fin avant de supprimer cette conversation.",
    not_found: "Cet élément n'existe pas ou a été supprimé",
    image_type_unsupported: "Seuls PNG, JPEG, GIF et WebP sont pris en charge",
    image_type_mismatch: "Le contenu du fichier ne correspond pas à son format",
    image_svg_rejected:
      "Les images SVG ne sont pas prises en charge, pour raisons de sécurité",
    image_too_large: "L'image dépasse la limite de 10 Mo",
    image_quota_exceeded:
      "Stockage d'images plein — supprimez définitivement les documents inutiles depuis la corbeille",
    image_upload_failed:
      "Impossible de synchroniser l’image locale. Vérifiez la connexion puis réessayez.",
    document_save_pending:
      "Le brouillon n’est pas encore dans le stockage des documents. Réessayez d’abord de l’enregistrer.",
    image_cache_full:
      "Le cache d’images local est plein. Videz-le depuis l’accueil de l’application.",
    image_unavailable: "Une image a expiré ou est en cours de suppression. Importez-la à nouveau avant d’enregistrer.",
    local_image_missing:
      "Une image locale est introuvable. Retirez-la du document puis insérez-la de nouveau.",
    import_account_changed: "Le compte connecté a changé. L’import a été arrêté. Vérifiez les documents déjà enregistrés dans le compte initial.",
    session_changed: "Le compte connecté a changé. Réessayez avec le compte actuel.",
    image_record_failed: "L’image n’a pas été téléversée. Vérifiez la connexion et réessayez.",
    image_rate_limited: "Trop d’images téléversées. Réessayez plus tard.",
    image_upload_unavailable: "Le téléversement d’images est temporairement indisponible. Réessayez plus tard.",
    folder_sync_pending: "Le dossier de destination n’est pas encore synchronisé. Réessayez plus tard.",
    folder_count_limit_reached: "La limite de dossiers est atteinte. Supprimez les dossiers inutiles puis réessayez.",
    document_count_limit_reached: "Le nombre maximal de documents cloud est atteint, corbeille comprise. Supprimez définitivement les documents inutiles, puis réessayez.",
    share_unavailable: "Ce partage est temporairement occupé. Veuillez réessayer dans un instant.",
    storage_quota_exceeded:
      "Stockage cloud plein — supprimez définitivement les documents inutiles depuis la corbeille",
    image_empty: "L'image est vide",
    share_not_found: "Ce lien est invalide ou a été révoqué",
    share_access_invalid: "Niveau de partage invalide",
    share_password_too_short:
      "Le mot de passe doit comporter au moins 6 caractères",
    desktop_share_sync_required:
      "Le document doit finir sa synchronisation avant le partage. Vérifiez l’état de synchronisation puis réessayez",
    desktop_wechat_sync_required:
      "Le document doit finir sa synchronisation avant son envoi vers WeChat. Vérifiez l’état de synchronisation puis réessayez",
    desktop_share_cache_failed:
      "Le partage est actif en ligne, mais son état local n’a pas pu être enregistré. Réappliquez les réglages de partage plus tard",
    share_password_invalid: "Mot de passe incorrect",
    too_many_requests: "Trop de tentatives — veuillez réessayer plus tard",
    insufficient_credits:
      "Credits insuffisants. Achetez-en puis réessayez",
    agent_llm_not_configured: "Le modèle IA intégré n’est pas configuré",
    agent_provider_confirmation_required: "L’IA utilise désormais le modèle de la plateforme et des credits. Actualisez la page ou mettez le client à jour avant de réessayer.",
    agent_invalid_response:
      "Le modèle a renvoyé une analyse invalide. Relancez-la",
    agent_response_truncated:
      "Le modèle a atteint sa limite de sortie avant de terminer l’analyse. Essayez un article plus court ou un autre modèle",
    agent_response_empty:
      "Le modèle n’a renvoyé aucune réponse exploitable. Réessayez ou utilisez un autre modèle",
    agent_provider_error:
      "Le fournisseur a refusé la requête. Vérifiez le modèle et la clé API",
    agent_provider_unavailable:
      "Le fournisseur est temporairement indisponible. Réessayez plus tard",
    // Compatibilité avec les anciennes instances du backend pendant un déploiement progressif.
    agent_review_stale:
      "Certaines suggestions ne correspondent plus à l’article actuel. Vérifiez-les une par une avant de continuer",
    agent_suggestion_conflict:
      "Certaines suggestions ne correspondent plus à l’article actuel. Vérifiez-les une par une avant de continuer",
    agent_review_closed: "Cette analyse est déjà fermée",
    agent_review_in_progress: "Une autre analyse est en cours. Patientez",
    invalid_agent_review_source:
      "Cette analyse source n’est pas disponible pour une analyse approfondie",
    invalid_agent_provider: "Fournisseur de modèle IA invalide",
    invalid_llm_channel_name: "Nom de canal invalide",
    invalid_llm_channel_url: "L’URL de base du canal est invalide ou non sûre",
    invalid_llm_channel_model: "Nom de modèle invalide",
    invalid_llm_channel_api_key: "Clé API invalide",
    llm_channel_not_found: "Canal LLM introuvable",
    llm_channel_limit_reached:
      "Nombre maximal de canaux LLM atteint. Supprimez-en un",
    llm_channel_name_exists: "Un canal porte déjà ce nom",
    credit_billing_not_configured:
      "L’achat de credits n’est pas configuré sur ce déploiement",
  },
};
