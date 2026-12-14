# Journal des modifications

Ce fichier présente les changements de Koinote les plus utiles aux utilisateurs.

## [Unreleased]

### Added

- La nouvelle page /questions/mcp-ai-notes répond directement à la question de la prise en charge de MCP par Koinote pour les notes IA, avec la connexion, les clients compatibles et les différences avec Notion et Obsidian. (2026-12-13)
- Retrouvez les clients MCP compatibles et, lorsque les chiffres sont disponibles, les totaux des comptes vérifiés et des documents hors corbeille en haut de l’accueil. (2026-12-12)
- Retrouvez toutes les questions fréquentes sur la nouvelle page /faq, qui réunit les réponses de l’accueil et de la page des tarifs et reste accessible depuis ces deux pages. (2026-12-12)
- La rubrique des fichiers pour agents du pied de page propose désormais /llms.txt et /llms-full.txt, pour lire la documentation publique en texte brut. (2026-12-12)
- Comparez Koinote à Notion, Obsidian et Logseq sur les tarifs, l’accès MCP et Agent, l’usage local ou dans le cloud et les formats d’export. Les pages de comparaison sont accessibles depuis l’accueil et la page des tarifs. (2026-12-12)
- Consultez toute la documentation publique dans un seul fichier texte à /llms-full.txt, pour les agents et les outils qui préfèrent une source unique. (2026-12-12)
- Configurez Koinote avec Codex, Claude Code, OpenCode ou OpenClaw grâce au nouveau guide /agents.md, et installez le Skill Koinote depuis /SKILL.md ; les deux sont liés depuis l’accueil et le pied de page. (2026-12-12)
- Trouvez des réponses courtes sur la configuration MCP, l’abonnement, les modèles, l’export, l’historique, l’application de bureau et les brouillons WeChat dans le nouvel index /questions et ses onze pages. (2026-12-11)
- Partez de cinq modèles Markdown gratuits — compte rendu de réunion, note quotidienne, bilan hebdomadaire, liste de tâches et tableau — avec des exemples complets, l’édition dans le navigateur, l’aperçu de la mise en page, la copie du Markdown et un démarrage en un clic dans Koinote. (2026-12-11)
- Choisissez l’installateur macOS (Apple Silicon ou Intel) ou Windows x64 adapté, vérifiez sa somme SHA-256, ou continuez dans le navigateur depuis la nouvelle page /download. (2026-12-10)
- Suivez le nouveau guide de mise en forme pour WeChat, avec des captures de l’éditeur et un flux HTML prêt à copier pour publier sur WeChat. (2026-12-10)
- Explorez le centre de connaissances MCP enrichi, avec des guides de configuration pour Codex, Claude Code, OpenCode et OpenClaw, le détail des outils et des permissions, et un index public /llms.txt. (2026-11-29)
- La page d’accueil présente désormais les cinq modèles Markdown gratuits avec un court résumé et un accès direct à chaque modèle, ainsi qu’un lien vers tous les modèles. (2026-12-12)

### Changed

- Les questions fréquentes s’affichent désormais sous forme de listes repliables identiques sur l’accueil, le guide MCP, le guide de l’assistant IA, la page des tarifs et /faq. La première réponse reste ouverte et les autres se déplient au clic ou au clavier. (2026-12-12)
- Le pied de page est réorganisé en quatre colonnes équilibrées : la documentation et les fichiers pour agents ont leur propre colonne, et les titres de rubrique sont harmonisés. (2026-12-12)
- La page des tarifs affiche désormais les offres gratuite et à vie sous forme de cartes de même hauteur, avec les listes d’avantages déployées, l’offre à vie marquée comme recommandée tant qu’elle n’est pas active et un seul sélecteur de devise. Les boutons principaux sont en cinabre, avec un fond plus sombre en mode sombre pour rendre le texte blanc du bouton de connexion plus lisible. (2026-12-14)
- La page d’accueil met désormais l’inscription gratuite en avant comme seul bouton principal ; la connexion, l’essai d’écriture et le téléchargement passent en style secondaire, et les petits textes explicatifs sont plus lisibles. (2026-12-12)
- Accédez directement à la page des tarifs depuis la navigation sur ordinateur et sur mobile. (2026-12-12)
- Les auteurs peuvent désormais autoriser ou interdire la copie d’un document partagé dans le Koinote du lecteur. Les lecteurs connectés ayant accès au texte intégral ne peuvent copier que si l’auteur l’autorise, et les partages protégés par mot de passe conservent celui-ci. (2026-12-10)
- La recherche apparaît désormais en premier sur le Hub mobile, qui ajoute aussi des collections de Skills par tâche : révision, notes de recherche et décisions produit. (2026-12-10)
- Les pages publiques ne chargent que le dictionnaire de la langue sélectionnée et mettent en cache les scripts et styles versionnés, ce qui réduit le code téléchargé à la première visite. (2026-12-10)
- L’accueil et le guide MCP répondent maintenant aux questions courantes sur le produit, l’accès gratuit ou à vie, la configuration et les permissions, avec des données questions-réponses correspondantes pour les moteurs de recherche. (2026-12-08)
- Les détails d’un Skill du Hub peuvent afficher les notes d’utilisation du dépôt, et seules les entrées qui passent le contrôle de qualité sont ouvertes à l’indexation. (2026-12-05)
- L’assistant IA de l’application est désormais présenté comme l’assistant IA intégré sur les pages publiques et dans les guides — il s’appelle toujours Koi AI dans l’application — et son guide se trouve à /docs/ai-assistant. (2026-12-04)
- L’accueil présente désormais Koinote comme une bibliothèque personnelle de documents et de connaissances pour l’IA, dédiée à l’écriture et à l’organisation en Markdown, avec un accès MCP qui permet aux agents de rechercher, lire et modifier les documents ; la mention obsolète d’un hébergement d’images personnel a été supprimée. (2026-11-30)
- La page des tarifs affiche désormais directement les prix localisés et les avantages des offres gratuite et à vie dans le HTML initial, avec des limites et des règles de crédits plus claires ; la FAQ obsolète sur les canaux LLM personnels a été corrigée. (2026-11-29)
- Le répertoire du Hub explique désormais en quatre langues ses sources, ses catégories, les notions de Clone/Fork et les conditions d’installation, et distingue les tâches par usage. (2026-11-29)

### Fixed

- L’ouverture d’une nouvelle page interne depuis le pied de page ou l’en-tête repart désormais du haut au lieu de conserver la position de la page précédente ; les liens internes mènent toujours à leur section et le changement de langue ne remonte plus en haut. (2026-12-12)
- La page des tarifs ne saute plus pendant le chargement des prix sur une connexion lente : l’espace est réservé avant l’arrivée de la réponse. (2026-12-10)
- Les liens avec langue, comme /?lang=en, pointent désormais les moteurs de recherche et les liens partagés vers la page localisée correspondante au lieu de la page par défaut. (2026-12-01)

## [1.1.29] - 2026-11-23

### Added

- Les imports continuent lorsque vous changez de page et peuvent reprendre après une interruption sans recréer les documents déjà importés. Un import s’arrête automatiquement si le compte connecté change, afin de ne rien écrire dans un autre compte.

### Changed

- Les images supprimées pendant la modification sont conservées 30 minutes : annuler ou les coller à nouveau suffit à les restaurer. Si l’enregistrement échoue de façon répétée, l’éditeur en affiche la raison.
- Chaque compte dispose d’une limite de documents (10 000 par défaut, corbeille incluse) et de dossiers (1 000 par défaut) dans le cloud, avec des conseils de nettoyage lorsqu’elle est atteinte. L’application de bureau ne met en attente que les éléments concernés et continue de synchroniser les autres modifications.
- Une page partagée très sollicitée affiche désormais une invitation à réessayer au lieu d’indiquer que le contenu n’existe pas.

### Fixed

- Sur l’application de bureau, vider le cache d’images ne supprime plus les originaux que le cloud n’a pas encore confirmés, et les images dont le délai d’envoi a expiré sont renvoyées depuis l’original local.
- La synchronisation de bureau ne considère plus les images envoyées anciennement comme manquantes et ne les renvoie plus.
- Les sauvegardes locales des brouillons non enregistrés sont séparées par compte : la déconnexion n’efface que celles du compte concerné, et changer de compte n’affiche plus le contenu en cache du compte précédent.
- Un envoi d’image interrompu libère l’espace réservé, et les images déjà envoyées restent visibles pendant la maintenance du serveur.

## [1.1.28] - 2026-11-17

### Added

- Utilisez une image générée par Koi AI comme couverture d’article, avec validation selon les permissions de la conversation et possibilité d’annulation. Réutiliser une image ne la génère pas à nouveau et ne consomme pas de nouveaux Credits de génération d’image ; l’usage du modèle de conversation reste facturé séparément.

### Changed

- Les informations sur les images générées sont incluses dans le contexte des messages suivants pour aider Koi AI à identifier la couverture à utiliser.

### Fixed

- Le rapport largeur/hauteur de l’image est conservé lors de l’application de la couverture et de la préparation d’un brouillon WeChat.
- Les aperçus d’envoi restent compatibles avec les reçus existants ; une confirmation répétée réutilise le même résultat d’envoi et la même facturation.

## [1.1.27] - 2026-11-16

### Added

- Koi AI peut générer, modifier, activer et désactiver les résumés GEO masqués des articles, avec validation selon les permissions de la conversation et possibilité d’annulation. La génération d’un brouillon utilise des Credits selon l’usage ; un refus ou une annulation ne rembourse pas ce coût.
- Préparez dans la conversation un aperçu d’envoi vers les brouillons WeChat, X Articles ou un canal personnalisé. Vérifiez le contenu enregistré, la destination et le coût avant de confirmer. WeChat enregistre uniquement des brouillons.

### Changed

- Amélioration de la découverte des Skills installés et de leur sélection pour les tâches de rédaction, comme les suggestions de titres, ainsi que de la stabilité avec des bibliothèques plus grandes.

## [1.1.26] - 2026-11-14

### Added

- Koi AI peut expliquer les fonctions de Koinote et leurs accès, et recommander des Skills selon les descriptions publiques du Hub et leur compatibilité actuelle, avec des liens vers l’aperçu d’installation et la gestion des Skills.

### Changed

- L’historique apparaît au-dessus des réponses, avec une carte repliable, des étiquettes de Skills et une chronologie affinées. Les actions consécutives de même type et de même état sont regroupées avec un compteur ; les échecs et nouvelles tentatives restent distincts.
- Les liens de recommandation s’ouvrent dans l’application. Si l’utilisation automatique des Skills est désactivée, l’installation indique comment l’activer pour les nouvelles tâches.

## [1.1.25] - 2026-11-14

### Added

- Chaque tour de Koi AI conserve un historique repliable après son exécution : étapes, échecs, nouvelles tentatives et Skills chargés. Les historiques longs permettent de consulter les étapes précédentes.
- Les indications précisent qu’un Skill chargé ne garantit pas l’application de chaque règle et restent visibles à côté des propositions de modification d’article.

### Fixed

- Amélioration de l’analyse interne des contraintes existantes dans les conversations de suivi pour réduire les échecs de format, avec des messages d’erreur plus clairs.

## [1.1.24] - 2026-11-14

### Changed

- Koi AI permet d’installer neuf Skills de rédaction indépendants de dbskill après vérification, en conservant leurs instructions et références d’origine. Les Skills nécessitant des scripts locaux, un accès aux fichiers de l’ordinateur ou des identifiants externes restent limités.
- L’aperçu explique les indisponibilités et empêche de sélectionner les Skills incompatibles. Les badges, filtres et compteurs du Hub suivent désormais les mêmes règles de compatibilité.

### Fixed

- L’ajout d’un README ou d’autres pièces jointes ne supprime plus les restrictions de dépendances vérifiées. Elles s’appliquent aux imports locaux, aux confirmations en cache, aux installations existantes et aux nouvelles tâches ; les tâches en cours conservent leur version.
- Les fichiers sensibles sont isolés par Skill afin qu’un paquet inadapté ne bloque plus les Skills indépendants d’une même collection.

## [1.1.23] - 2026-11-13

### Changed

- Le Hub ajoute un filtre « Installable dans Koi AI », combinable avec la recherche, la source et les catégories, et continue de privilégier les Skills de rédaction, de gestion des connaissances et de recherche.
- Les copies identiques d’un Skill provenant du même dépôt sont regroupées dans l’aperçu et à l’installation. Le statut d’installation, les modes d’utilisation compatibles et les raisons d’indisponibilité sont plus clairs.
- La disponibilité des Skills suit les changements de règles de compatibilité, tandis que les tâches en cours conservent leur version. Les Skills temporairement indisponibles peuvent également être désactivés.

### Fixed

- Correction du décompte multiple du quota de stockage pour les anciennes installations de copies identiques d’un Skill.
- Les échecs temporaires de vérification GitHub préservent les résultats existants. Les dépôts en attente affichent un statut clair et peuvent être vérifiés après le rétablissement du service.

## [1.1.22] - 2026-11-13

### Changed

- Koi AI peut générer des couvertures d’articles, avec aperçu et téléchargement dans la conversation. Chaque image générée coûte 20 Credits supplémentaires, hors texte, sans remplacer automatiquement la couverture de l’article.
- Les demandes combinant image et conseils conservent les deux résultats. Les messages de génération lente, de nouvelle tentative et de facturation sont plus clairs.
- Les anciens clients affichent un guide d’installation pour les liens GitHub. La découverte réévalue les sources précédemment ignorées selon les règles de référencement par lien.

## [1.1.21] - 2026-11-13

### Changed

- Le Hub prend en charge les liens GitHub. L’installation récupère les Skills depuis GitHub, affiche un aperçu, puis les enregistre dans votre bibliothèque privée dans le cloud.
- Les miroirs système dont la source est publique deviennent des liens. Les Skills installés sont conservés et peuvent rechercher des mises à jour sur GitHub.

## [1.1.20] - 2026-11-12

### Changed

- Le Hub affiche en priorité les dépôts vérifiés contenant au moins un Skill installable et les identifie comme installables dans Koi AI. Les entrées non installées indiquent clairement « Installer dans Koi AI ».
- La découverte automatique privilégie les Skills de rédaction, de gestion des connaissances et de recherche, et classe les dépôts par usage. Si une mise à jour en amont n’est plus installable, la version enregistrée est conservée avec une explication.

### Fixed

- Correction des dépôts manquants ou répétés pendant la pagination lorsque les résultats de compatibilité changent. L’analyse des collections de Skills est plus rapide et réduit l’attente et les dépassements de délai.

## [1.1.19] - 2026-11-12

### Changed

- L’aperçu d’installation des Skills présente une mise en page améliorée, des licences repliées et un bouton de confirmation toujours visible. Les dépôts Hub regroupent les actions Clone, Fork et synchronisation dans un menu et affichent leur progression.
- Les entrées Skills du Hub indiquent l’état installé et le nombre d’installations partielles. Les erreurs de lecture des réglages et de l’état peuvent être réessayées ; après connexion, l’aperçu d’installation reprend.

### Fixed

- Les installations désactivées sont désormais comptées dans l’état installé. Une lecture lente ou échouée de l’état ne bloque plus l’aperçu, et les Skills ne sont analysés qu’après confirmation du droit d’installation.

## [1.1.18] - 2026-11-12

### Changed

- La confirmation de migration relit uniquement les Skills sélectionnés et signale les délais d’analyse des dépôts. En cas de réponse tardive, le résultat peut être vérifié ou la même demande relancée sans risque ; fermer la fenêtre n’interrompt pas une installation en cours.

### Fixed

- Les grands anciens dépôts ne ralentissent plus inutilement l’installation d’un Skill sélectionné, et une réponse incertaine du serveur ne laisse plus la fenêtre en attente indéfiniment.

## [1.1.17] - 2026-11-12

### Added

- Les comptes inclus dans le déploiement progressif peuvent prévisualiser et installer des Skills Koi depuis un dossier, GitHub ou Hub, les gérer et les mettre à jour dans Mon espace → Koi AI, ou choisir de migrer leur ancienne bibliothèque. L’installation, la mise à jour et l’activation nécessitent un abonnement à vie.
- La bibliothèque peut être filtrée par source et état. L’aperçu d’installation présente la licence, la compatibilité et les erreurs de validation précises, avec des liens directs vers les réglages et l’installation.

### Changed

- Le chat du panneau inférieur et la barre latérale des articles peuvent charger les Skills activés et compatibles selon les besoins. Chaque tâche conserve une version fixe ; les modifications d’articles restent soumises à validation.
- Après connexion depuis Hub, le fichier sélectionné, les filtres et l’ancre sont conservés avant l’ouverture de l’aperçu d’installation. Les dépôts sans entrée Skill indiquent pourquoi l’installation est indisponible.

### Fixed

- L’amélioration d’un article se poursuit jusqu’à la modification et à la validation, au lieu de s’arrêter après un plan d’exécution.
- Annuler la sélection d’un dossier conserve la sélection précédente sans signaler un dossier vide.

## [1.1.16] - 2026-11-11

### Changed

- Après connexion sur le Web ou l’application de bureau, Koinote revient à la page demandée en conservant les paramètres et les ancres.

### Fixed

- L’autorisation de l’application de bureau n’ouvre plus systématiquement l’éditeur ; une destination invalide revient à la page par défaut.

## [1.1.15] - 2026-11-11

### Changed

- Koi AI dans Mon espace utilise désormais le logo de l’application, adapté aux thèmes clair et sombre.
- Le solde total, les crédits réservés et disponibles, l’activité récente et les recharges s’affichent directement sur la même page.

### Fixed

- Lors d’un changement de compte, la carte de solde n’affiche plus brièvement les crédits du compte précédent.

## [1.1.14] - 2026-11-11

### Changed

- Les réglages Koi AI proposent un aperçu compact du service et des cartes d’autorisation expliquées, avec une présentation améliorée sur mobile et en mode sombre.
- Les autorisations par défaut affichent la progression de l’enregistrement et permettent de réessayer en cas d’échec. L’éditeur de jeton GitHub s’ouvre à la demande et l’annulation efface le brouillon.

## [1.1.13] - 2026-11-10

### Added

- Mon espace propose les paramètres Koi AI : consulter la configuration du service, choisir les autorisations par défaut des nouvelles sessions, gérer les identifiants GitHub et accéder aux Credits.

### Fixed

- Les identifiants GitHub indiquent les conditions d’abonnement et distinguent les erreurs de chargement, d’enregistrement et de suppression. Le chargement peut être relancé et un changement de compte efface l’état des identifiants du compte précédent.

## [1.1.12] - 2026-11-10

### Added

- Les dépôts GitHub du Skills/Agent Hub peuvent être actualisés en un clic et avant Fork/Clone. Les sources archivées, désactivées ou indisponibles sont signalées tout en conservant le dernier instantané utilisable, sans écraser les forks personnels ni les modifications.

### Changed

- Koi AI vide immédiatement le champ après Entrée ou Envoyer. Un échec restaure le texte d’origine ; une réponse tardive conserve le nouveau brouillon saisi pendant l’envoi.

### Fixed

- Les forks revérifient la synchronisation cloud avant de créer une copie. La désactiver pendant la préparation empêche la création et affiche comment la réactiver.
- Les archives publiques sont lues anonymement à un SHA fixe sans consommer le quota REST anonyme partagé. Un téléchargement refusé ne met plus en cause le jeton enregistré et ne répète plus les vérifications GitHub. Les indications de licence et d’identifiant restent visibles après un Fork et peuvent être fermées.
- Les dépôts publics téléchargent les nouvelles archives anonymement à un SHA fixe, sans publier de contenu devenu privé pendant l’actualisation. Un identifiant illisible permet un repli vers l’accès public pour la synchronisation, Fork et Clone, avec une invitation à l’enregistrer à nouveau. Une licence de publication différente est distinguée d’un changement de licence en amont.
- Fork/Clone restent possibles sur la version publique enregistrée si une mise à jour est refusée pour sa licence ou son identité. Les opérations et téléchargements détectent une republication à révision identique pour éviter des licences incohérentes. Les indications de source privée conviennent aussi aux copies personnelles non publiées.
- Fork/Clone prépare les instantanés selon l’état actuel de la source sur le serveur, évitant les mises à jour manquées et les copies enregistrées bloquées par un ancien état de page. Les copies indépendantes expliquent pourquoi la synchronisation est indisponible ; les erreurs de licence et d’identité, les confirmations de Fork et les sources privées sont mieux décrites.
- Fork/Clone réutilisent l’instantané préparé sans vérifier GitHub deux fois ; la synchronisation manuelle conserve les identifiants des demandes sans réponse confirmée. Une source introuvable avec authentification est vérifiée anonymement avant d’être marquée indisponible. Les indications de mise à jour et de fork personnel ont été corrigées.
- Les réponses tardives de synchronisation, Fork et Clone n’affectent plus un autre dépôt ou compte après navigation, n’ouvrent plus un ancien dialogue de téléchargement et ne redirigent plus vers le résultat d’une opération précédente.
- Les actualisations GitHub limitent les traitements simultanés et regroupent les demandes concurrentes d’un même dépôt. Un token enregistré refusé peut être remplacé par un accès anonyme aux dépôts publics, sans bloquer la synchronisation, Fork ou Clone.
- Les copies personnelles sans mise à jour nécessaire ignorent la synchronisation avant les contrôles d’identifiants et d’anciens ID GitHub. Les reprises de Clone refusent un instantané remplacé sans augmenter le compteur.
- Après un conflit Clone, l’instantané actuel est rechargé pour réessayer, y compris les sources archivées et les dépôts partagés ordinaires. La synchronisation personnelle est revérifiée avant validation ; les reprises simultanées de Fork renvoient la copie déjà créée malgré un changement ou une panne de la source.

## [1.1.11] - 2026-11-07

### Changed

- Koi démarre et reprend les tâches plus rapidement. Les messages restent visibles pendant leur envoi, même si le panneau de l’article s’actualise.
- Une réponse reçue dans un onglet en arrière-plan préserve la position de défilement de la conversation que vous consultez.
- L’import GitHub distingue les pannes temporaires des dépôts indisponibles et indique quand réessayer. La découverte automatique réessaie après une brève panne de recherche, et une mise à jour terminée reste réussie si le nettoyage dépasse son délai.

### Security

- Les dépôts partagés du système doivent être explicitement déclarés publics par GitHub avant l’importation ou l’actualisation de leur contenu.

## [1.1.10] - 2026-11-04

### Changed

- Le panneau de l’article regroupe chaque révision, son aperçu et son annulation. Des raccourcis permettent d’affiner le style, de corriger les fautes ou de raccourcir l’introduction.
- Koi propose une seule révision par demande et termine dès son approbation. Un changement de thème ne bloque plus l’application ou l’annulation. Les modifications ultérieures du titre et du texte sont préservées.
- Les tâches longues peuvent poursuivre la lecture des documents. Si une limite est atteinte, Koi indique les changements appliqués et signale le travail restant à vérifier.

## [1.1.9] - 2026-11-03

### Added

- Koi AI permet de modifier l’article ouvert en consultant d’autres documents. Prévisualisez les modifications et annulez-les si nécessaire.
- Ouvrez Koi depuis le menu de classement, adaptez la consigne puis envoyez-la. Consultez les déplacements proposés, approuvez-les et annulez-les si nécessaire.

## [1.1.8] - 2026-10-26

### Changed

- L’optimisation IA, le classement et les résumés GEO utilisent désormais les canaux de la plateforme gérés par les administrateurs, selon les règles de crédits existantes. Les réglages de canaux LLM personnels ont été retirés du client.
- Les requêtes d’optimisation et de résumé GEO confirment explicitement l’utilisation des crédits de la plateforme, pour éviter une facturation après un basculement silencieux depuis un canal personnel. Mettez le client à jour pour continuer à utiliser ces fonctions.

### Added

- La console d’administration web permet de configurer les canaux de texte et d’image : modèles, adresses d’API et clés chiffrées. Les réglages enregistrés s’appliquent immédiatement aux nouvelles requêtes.

### Fixed

- Les réglages d’administration n’affichent plus de valeurs obsolètes lorsqu’un enregistrement coïncide avec une actualisation. Si une clé ne peut pas être déchiffrée, le canal peut toujours être désactivé ou rétabli en remplaçant la clé.

## [1.1.7] - 2026-10-25

### Added

- Rechercher et remplacer dans le corps du document avec Cmd+R sur macOS ou Ctrl+R sur Windows. Remplacez une occurrence ou toutes les occurrences, y compris par un texte vide ; le titre du document reste inchangé.
- Le remplacement préserve la mise en forme environnante et prend en charge l’annulation et le rétablissement. L’occurrence active suit le même texte lorsque des occurrences précédentes sont ajoutées ou supprimées, y compris avec des occurrences qui se chevauchent et dans les grands documents.

### Fixed

- La synchronisation des brouillons WeChat ne limite plus le nombre d’images dans un article. Les images sont traitées par lots, sans rejet au-delà de l’ancienne limite de 20 images de Koinote.

## [1.1.6] - 2026-10-15

### Changed

- Supprimer un dossier supprime aussi ses sous-dossiers et met les documents qu’ils contiennent à la corbeille ; une fois restaurés, ils reviennent dans le dossier parent. La confirmation indique le nombre de documents concernés.
- Le classement IA supprime les dossiers qu’il vide, ainsi que les dossiers parents devenus vides, et les restaure à l’annulation. Les dossiers vides sans rapport sont conservés.

### Fixed

- Après l’application ou l’annulation du classement IA, la fenêtre affiche le résultat avec « Terminé » et « Nouveau classement » au lieu de revenir à « Générer l’aperçu ».
- Sur le bureau, supprimer des documents dont des modifications ne sont pas encore synchronisées les synchronise d’abord ; si c’est impossible (hors ligne ou échec de synchronisation), l’application explique ce qui serait perdu et demande confirmation, au lieu de perdre silencieusement de nouveaux documents ou des modifications.
- La synchronisation du bureau ne reste plus bloquée lorsqu’un document supprimé a été modifié sur un autre appareil ; la dernière version est mise à la corbeille.

## [1.1.5] - 2026-10-14

### Added

- Le classement IA s’ouvre sur une arborescence permettant de choisir précisément les documents à organiser. Cocher un dossier sélectionne tout son contenu ; les documents non organisés et ceux des dossiers automatiques de dates ou d’activité sont cochés par défaut, y compris ceux déjà organisés.

### Fixed

- Le classement IA ne conserve plus les dossiers automatiques de dates ou d’activité. Ils ne sont plus proposés comme destination : les nouveaux thèmes que le modèle y créerait sont créés à l’extérieur, et les suggestions qui se contentent d’y laisser un document doivent être vérifiées manuellement. Les dossiers vidés sont supprimés à l’application et restaurés à l’annulation.

## [1.1.4] - 2026-10-14

### Changed

- L’aperçu du classement IA montre le nettoyage des dossiers de date automatiques vides et explique leur suppression à l’application et leur restauration à l’annulation.

### Fixed

- L’aperçu et l’application du classement IA suppriment les dossiers de date automatiques vides, restaurés en cas d’annulation. Les dossiers manuels, réutilisés par thème ou contenant des articles exclus ou dans la corbeille sont conservés. Les aperçus existants en bénéficient sans nouvelle génération.

## [1.1.3] - 2026-10-14

### Added

- Les annonces de version proposent un bouton « Mettre à jour » donnant directement accès à la mise à jour du client. Il apparaît uniquement pour une version plus récente sur les clients compatibles ; les clics pendant le chargement ou une vérification en arrière-plan sont conservés.

### Fixed

- L’organisation IA distingue désormais les dossiers automatiques par date ou activité des classements thématiques, afin de ne plus traiter un ancien rangement automatique comme un exemple de classification confirmé.

## [1.1.2] - 2026-10-14

### Changed

- L’organisation IA affiche l’arborescence prévue, avec recherche, dossiers repliables, déplacement des articles par glisser-déposer, réorganisation et création de sous-dossiers. Des boutons haut/bas permettent aussi l’utilisation au clavier et au toucher.
- Développez un article pour modifier ses tags et sa destination ou consulter les suggestions. La gestion des tags permet les ajouts, retraits, renommages et fusions en lot pour les articles cochés. Les changements sont enregistrés lors de l’application de l’aperçu.

### Fixed

- La réorganisation dans la barre latérale ne bloque plus l’annulation des dossiers et des tags. La restauration des positions compare l’ordre relatif et préserve les modifications manuelles ultérieures.
- L’application vérifie uniquement l’ordre relatif des articles de référence décochés et signale un conflit si cet ordre change. Un simple réordonnancement ne modifie plus la date d’activité des articles.
- Les modifications de l’aperçu utilisent des mises à jour fonctionnelles, et les boutons de réorganisation conservent le focus clavier.

## [1.1.1] - 2026-10-14

### Changed

- L’organisation IA est limitée à deux requêtes par lot, avec une limite de sortie augmentée en cas de troncature. Un délai dépassé, trois lots consécutifs sans suggestion valide ou au moins la moitié de lots en échec après six lots conservent un aperçu partiel ; les documents inachevés restent désélectionnés et seules les suggestions valides sont facturées.
- L’organisation par IA rejoint les options existantes du menu d’organisation des documents, avec un seul bouton dans la barre latérale.

### Fixed

- Les aperçus d’organisation IA distinguent les requêtes refusées, les limites de fréquence et l’indisponibilité du fournisseur, avec des indications de dépannage. Seuls les codes d’état sont affichés, jamais le contenu brut des erreurs du fournisseur.
- L’organisation IA conserve les autres résultats lorsqu’un lot est refusé par la modération ou une limite de requête (400/413/422), sans facturer de credits pour ce lot. Les nouvelles tentatives après une réponse OpenAI vide sont limitées à l’organisation, sans augmenter les appels des autres fonctions IA.
- L’organisation des documents accepte désormais un résultat JSON complet entouré de texte explicatif, de références ou de liens Markdown, et réessaie les lots au format incorrect. Si la nouvelle tentative échoue, les autres aperçus sont conservés ; les documents concernés gardent leurs dossiers et tags d’origine et restent décochés pour vérification. Les appels échoués ne consomment aucun credit de la plateforme. L’état de suppression est aussi vérifié avant les tentatives automatiques internes.

## [1.1.0] - 2026-10-14

### Added

- L’organisation par contenu propose des dossiers et des tags dans un aperçu modifiable, ignore par défaut les documents déjà organisés et permet de les inclure explicitement. Le contenu et les couvertures sont préservés. L’annulation ignore les modifications ultérieures et affiche les titres concernés ; les lots sans suggestion valide ne coûtent aucun credit de la plateforme. Les clients synchronisent avant analyse et conservent les tags hors ligne.

### Changed

- Les suggestions de titres IA exploitent le corps de l’article, comparent plusieurs angles au titre original et présentent des citations vérifiées ainsi que les compromis concrets. Une note élevée ne bloque plus les alternatives ; les longs articles sont échantillonnés sur toute leur longueur dans une limite définie, dans le panneau de révision existant.

### Fixed

- Les titres IA invalides ou dupliqués sont désormais écartés individuellement, sans perdre les alternatives valides ni interrompre la révision du texte et de sa structure, même si tous les titres sont rejetés.
- L'application des suggestions d'optimisation IA conserve désormais l'image de couverture actuelle, son mode, son ratio et sa consigne, y compris lors d'une application individuelle, globale ou répétée. Les modifications suivantes n'enregistrent plus une couverture effacée.
- La découverte du Skills/Agent Hub dispose désormais de cinq créneaux quotidiens pour reprendre les exécutions manquées ou interrompues. Les imports continuent au-delà des 100 premiers candidats jusqu'à la limite de 20 ajouts par jour, à partir des résultats enregistrés et avec les mêmes contrôles de sécurité et de licence. L'aperçu reste limité à 100 candidats.

## [1.0.0] - 2026-10-12

Koinote 1.0.0 est la première version stable du site et des clients macOS / Windows.

### Added

- Skills/Agent Hub propose Clone public, Fork privé pour les membres, étoiles et import GitHub avec attribution et licences. Les dépôts système sont stockés dans R2 privé, actualisés chaque jour et enrichis de 20 nouveaux dépôts Skills populaires au maximum. Les contrôles d’identité, de licence et de données sensibles préservent la version précédente en cas d’échec et permettent une reprise.
- La synchronisation des configurations de développement/IA prend en charge DeepSeek Harness dans les agents de codage, avec les paramètres et profils `.dsh` ; les identifiants sont restaurés avec un accès réservé au propriétaire sur macOS/Linux, et les skills et AGENTS.md rejoignent le dépôt séparé.
- Les menus de synchronisation Skills/Agent et des configurations proposent de copier le point MCP, un accès en lecture seule et les instructions de fusion pour un agent IA ; les configurations utilisent un accès temporaire à une seule révision, sans partager le mot de passe de migration.
- La restauration locale des Skills/Agent et configurations de développement adapte les dossiers reconnus entre Windows, macOS et Linux, affiche les destinations et bloque les conflits avant écriture ; les anciennes sauvegardes restent utilisables.
- Le MCP des dépôts Skills/Agent permet de consulter et restaurer l’historique, de vérifier le stockage et d’envoyer des fichiers jusqu’à 5 MiB et de les lire par blocs, avec une connexion distincte du MCP des documents.
- Mon espace sépare désormais les dépôts Skills/Agent des instantanés chiffrés de configuration de développement/IA, avec envoi local en un clic, sélection et aperçu des fichiers, filtrage des données sensibles et confirmation avant la restauration locale.
- Les réglages de Mon espace permettent d’allouer directement du stockage personnel aux dépôts Agent, avec effet immédiat, et de récupérer la capacité inutilisée. Le détail du stockage du compte affiche cette allocation, tout en protégeant les fichiers existants et leur historique.
- L’export permet désormais d’activer ou désactiver WeChat, Zhihu et X séparément, ainsi que de configurer des plateformes HTTPS personnalisées avec un contrat JSON documenté ; la destination Juejin a été retirée.
- Les documents peuvent conserver une couverture par défaut, issue de l’article ou générée par IA, avec un ratio personnalisé, et la réutiliser sur X, Feishu et WeChat. Le changement de document restaure la position de lecture précédente. La génération IA accepte aussi une image de référence avec aperçu, remplacement et retrait, sans l’enregistrer dans l’article.
- Ajout de la sélection multiple avec Shift/Ctrl, de la navigation au clavier et du déplacement ou de la suppression groupés dans l’arborescence. Ajout d’actions de fermeture des onglets associés et de création d’un nouveau document.

### Changed

- L’optimisation IA enrichit l’évaluation du titre, les corrections des paragraphes et l’analyse de structure avec le lectorat visé, l’envie de cliquer, l’accroche et la promesse tenue. L’analyse globale guide des modifications concrètes des passages peu pertinents, des ruptures logiques et des formules creuses. La révision partage ses appels avec la correction, préserve la voix de l’auteur et présente la note du titre comme un jugement éditorial.
- Une configuration déverrouillée peut être resynchronisée sur la même page sans ressaisir le mot de passe ; une actualisation ou une nouvelle révision exige un nouveau déverrouillage. Le répertoire des dépôts publics porte désormais le nom Skills/Agent Hub. Skills/Agent Hub propose une navigation par thème, des filtres système/communauté, une recherche globale et 12 dépôts par page. Les cartes privilégient l’usage et l’auteur ; les thèmes défilent horizontalement sur mobile et les détails restent centrés sur le README. Les aperçus Markdown adoptent le style GitHub : titres, tableaux, tâches et code coloré, avec HTML filtré, liens et images relatifs à la version publiée, et vue du code source. Les filtres du Hub sont conservés au retour des détails et après rechargement ; le retrait puis la republication préservent la catégorie enregistrée. La recherche du Hub traite les paramètres URL invalides sans erreur ; après un échec d’actualisation, une nouvelle tentative recharge la liste actuelle au lieu de charger la page suivante. Dans Mon espace, le bouton Skills/Agent Hub se trouve près des paramètres ; le menu Nouveau dépôt propose Créer directement et Importer depuis GitHub, même lorsque la liste est vide.
- L’activation des dépôts Skills/Agent ne nécessite plus de jeton. Les jetons de dépôt se gèrent dans Mon espace, séparément des jetons MCP des documents ; Copier pour l’Agent IA y redirige uniquement lorsqu’un jeton en lecture-écriture utilisable manque. Les fichiers Skills/Agent, leur historique, les instantanés publics et les imports GitHub utilisent désormais un stockage privé Cloudflare R2. Les contenus existants migrent après vérification ; PostgreSQL conserve les métadonnées et les droits, et les Forks gardent leurs propres références. Les dépôts GitHub Skills sélectionnés appartiennent désormais au catalogue système, sans utiliser les quotas personnels des administrateurs. Les auteurs, sources et liens publics sont conservés ; le panneau d’administration permet de les consulter, retirer et republier.
- Le client de bureau vérifie les mises à jour cloud au démarrage, à la reconnexion, au retour à la fenêtre et toutes les 30 secondes lorsque celle-ci est visible. Seules les modifications locales déclenchent des envois ; les vérifications sans changement ou en échec restent discrètes, et les fenêtres masquées ne lancent pas de vérifications périodiques.
- La mise à jour d’un ancien instantané de configuration de développement/IA retire de cet instantané les fichiers Agent tels que `CLAUDE.md` et `.claude/skills/*`. Exportez ces fichiers ou envoyez-les vers un dépôt Agent avant la mise à jour ; les fichiers locaux restent inchangés.
- La synchronisation des brouillons WeChat réutilise les images déjà envoyées selon le compte et leur contenu, réduisant l’attente lors des synchronisations répétées et des nouvelles tentatives, sans modifier la qualité ni les couvertures. Aucune mise à jour du client n’est nécessaire.

### Fixed

- Correction de la restauration pour les alias HOME, la casse Windows et les dossiers de configuration externes ; les noms Unix valides sont préservés, tous les fichiers sont privés dès leur écriture temporaire et les chemins sont vérifiés avant création des dossiers.
- La synchronisation IA ne copie plus les jetons de dépôt de longue durée ; les autorisations temporaires sont révocables et liées aux sessions, la copie manuelle est disponible et les grandes archives utilisent le téléchargement complet.
- Correction de la synchronisation DeepSeek Harness : exclusion du répertoire de données d’exécution `storages` et conservation des permissions Unix `0600` des identifiants dans les ZIP téléchargés et chiffrés.
- Fiabilisation de la synchronisation : détection des cookies concaténés sur plusieurs lignes, rejet des chemins Unicode équivalents, nouvelle tentative de copie sans recréer les identifiants, actualisation de la version après déverrouillage et lots de transfert limités avec prise en charge des noms ZIP spéciaux.
- Correction du déplacement des boutons et de l’état d’envoi peu clair lors de la synchronisation Skills/Agent, ainsi que des fausses alertes de contenu sensible pour les exemples de suppression de cookies des skills Cloudflare.
- La restauration web demande une confirmation pour les contenus sensibles et affiche les erreurs, y compris les conflits de révision. Les mises à jour MCP consignent le dépôt et les révisions ; OpenClaw enregistre les références d’environnement avant de tester la connexion.
- La restauration refuse les contenus sensibles avec un jeton Agent ; le remplacement MCP complet exige `replaceAll`, les requêtes trop volumineuses renvoient 413 et les configurations Claude Code/OpenClaw conservent les références aux variables d’environnement.
- Lorsque la limite de jetons est atteinte, précisez que les documents MCP et les dépôts Agent partagent 20 jetons actifs et proposez un lien vers la gestion de l’autre type de jeton.
- La synchronisation sur ordinateur conserve les déplacements de documents effectués pendant une actualisation cloud, relance les synchronisations initiales échouées à la reconnexion et exécute les demandes manuelles reçues pendant une synchronisation automatique. La connexion peut reprendre un renouvellement interrompu ; les mises à jour du profil et les requêtes retardées ne remplacent plus les identifiants récents. Une aide avec nouvelle tentative apparaît si le gestionnaire d’identifiants est indisponible. Les utilisateurs déconnectés peuvent toujours accéder à la connexion et au mode local hors ligne ou pendant une panne du serveur. Les anciens jetons d’accès expirent au plus tard 60 secondes après le renouvellement ; une réautorisation est proposée en cas de compte incohérent, sans supprimer les documents locaux.
- La synchronisation vers les plateformes personnalisées omet désormais le champ de couverture facultatif lorsqu’aucune couverture n’est définie, évitant les erreurs de validation d’URL vide. La synchronisation API envoie le titre séparément, sans l’ajouter au corps Markdown ou HTML, pour éviter les titres en double.
- Les couvertures choisies dans les réglages des brouillons WeChat sont désormais enregistrées avec l’article. Les nouvelles tentatives réutilisent les images déjà envoyées, et le nettoyage du client conserve les images encore référencées par une couverture, le corps ou une version en conflit après synchronisation.
- Correction des délais d’expiration des brouillons WeChat riches en images grâce aux envois parallèles limités, aux signaux de maintien de la passerelle et aux connexions relais qui expirent uniquement lorsqu’elles sont inactives. Les clients existants restent compatibles.
- Correction des titres masqués lors d’un échec de chargement de couverture, des titres obsolètes sur les couvertures par défaut, des couvertures dupliquées dans le corps sur X, des anciennes couvertures dans les brouillons WeChat et du blocage de la synchronisation du corps sur Feishu. Les métadonnées de couverture respectent désormais des limites de taille et de stockage.
- Les opérations groupées sur l’arborescence réutilisent désormais le contrôle de révision et préservent la récupération des images lors de la suppression définitive.

## [0.7.0] - 2026-09-01

### Added

- Les membres à vie peuvent désormais lier jusqu’à cinq comptes officiels WeChat vérifiés, choisir un compte par défaut et enregistrer les articles mis en forme dans sa boîte de brouillons. La couverture peut être l’image Koinote par défaut, une image de l’article ou une image générée par IA ; chaque génération réussie coûte 20 credits.
- Ajout de l’optimisation IA réservée aux membres : diffs Git pour le titre et le corps, application ou rejet individuel et global, score du titre sur 100 et 2 à 3 alternatives sous 60. L’analyse sépare désormais le contenu de la structure, avec des modifications Markdown validées par AST et six scores pour la hiérarchie, la lisibilité, la mise en valeur, le rythme, les modules et le mobile.
- L’adhésion à vie accorde 1 000 credits. Le modèle intégré consomme 1 credit par tranche de 2 000 tokens réellement utilisés, avec des packs Stripe de 3 000, 10 000 et 30 000 credits.
- Ajout de canaux BYOK chiffrés pour les API compatibles OpenAI et Anthropic Messages ; les revues BYOK ne consomment aucun credit.
- Ajout du rangement intelligent par date et par activité pour les documents hors dossiers gérés manuellement, avec regroupement adaptatif par mois ou semaine et confirmation avant les déplacements en masse.
- Ajout d’un tableau de bord administrateur pour le CPU, la mémoire, la charge, le disque, la durée de fonctionnement et le débit réseau de l’hôte, à partir de métriques montées en lecture seule en production.
- Ajout d’une galerie multilingue de 15 modèles : cinq modèles hors ligne sont gratuits, dont la liste de tâches et le tableau polyvalent, tandis que les membres à vie disposent de dix modèles avancés avec rapports quotidien et hebdomadaire, OKR, KPI, écriture, produit, recherche et technique.
- Ajout de la recherche dans le document avec `Cmd+F` sur macOS et `Ctrl+F` sur Windows/Linux, mise en évidence des résultats, compteur et navigation précédente/suivante en boucle.
- Ajout de menus natifs localisés et d’un aide-mémoire des raccourcis sur ordinateur, avec ouverture rapide, recherche globale, navigation entre onglets, sélection numérotée, création/fermeture de documents, enregistrement manuel et bascule des panneaux.
- Ajout d’un résumé GEO masqué généré par IA, réservé aux membres, pour les exports WeChat. Il est enregistré par document, reste modifiable et réutilisable, signale les changements de l’article et présente clairement le risque lié aux règles de la plateforme avant activation.

### Changed

- Après son lancement, l’optimisation IA ferme le panneau et continue comme tâche d’arrière-plan persistante. Le titre et l’introduction, les sections du corps et la mise en page deviennent des sous-tâches à concurrence limitée ; chaque étape conserve sa progression et ses résultats partiels, et seule la sous-tâche invalide est relancée.
- Les résultats de l’optimisation IA restent disponibles si l’article change pendant l’analyse, avec un avertissement indiquant qu’ils peuvent ne plus refléter la dernière version. Les suggestions dont le texte source correspond encore peuvent être appliquées séparément, sans qu’un conflit invalide toute l’analyse.
- L’export WeChat ajuste désormais les marges, le rythme des paragraphes, l’interligne, l’approche et la taille des titres et du corps pour la lecture mobile, tout en conservant la police par défaut et l’identité de chaque thème.

### Fixed

- Les webhooks Stripe provenant d’autres applications sur le compte partagé sont désormais acquittés et ignorés, y compris avec une autre version d’API Stripe, tout en conservant la validation stricte des paiements Koinote.
- Amélioration de l’export Word avec une mise en page A4 explicite, une hiérarchie de titres, des listes imbriquées, de vrais hyperliens et des styles cohérents pour citations, code, légendes d’images, tableaux et numéros de page.
- Les titres placés juste après une image de bloc restent séparés après plusieurs sauvegardes Markdown, et les anciens titres échappés sont réparés à l’ouverture.
- L’export PDF utilise désormais une seule action claire et enregistre directement un PDF paginé et consultable. Un instantané d’impression dédié empêche les longs documents d’être limités à la zone visible de l’éditeur et isole la mise en page des barres latérales et d’outils.
- Correction du périmètre d’autorisation du client qui refusait les paramètres IA, les canaux de modèles, les credits, les analyses et l’achat de credits.
- Le paiement des credits utilise désormais un Product Stripe en mode production, avec une validation au déploiement contre les mélanges test/production.
- L’achat de credits prend désormais en charge les mêmes devises USD, CNY, EUR et JPY que l’adhésion, afin que Stripe puisse proposer les moyens locaux éligibles comme WeChat Pay en CNY.
- Après application d’une optimisation IA, le client aligne désormais sa révision et son instantané distant, évitant un faux échec de synchronisation alors que le contenu a bien été envoyé.
- Le remplacement d’une image locale par son URL après téléversement conserve désormais la position de défilement de l’éditeur.
- Le partage sur ordinateur synchronise d’abord le brouillon courant puis conserve immédiatement son état localement, afin que l’activation ou la révocation ne semble plus sans effet.
- Les raccourcis et accélérateurs des menus natifs n’agissent plus sur le document derrière une fenêtre modale ; un conflit pendant l’optimisation IA remplace désormais le panneau par le résolveur de conflit visible.
- Les modifications effectuées pendant une synchronisation d’images déclenchent désormais de façon fiable une synchronisation suivante, évitant les faux retards d’enregistrement ou de synchronisation après un téléversement réussi.
- Les échecs d’enregistrement distinguent désormais les conflits de révision des erreurs hors ligne ou réseau, conservent un brouillon réessayable sans restaurer silencieusement une ancienne sauvegarde et affichent un état plus clair et accessible.
- Les synchronisations, téléversements d’images et changements d’onglet conservent désormais le curseur et le défilement, même après le remontage d’un éditeur évincé du cache.
- Les actions d’export du menu natif exécutent directement le format choisi, et `Cmd/Ctrl+/` referme désormais correctement l’aide-mémoire des raccourcis.
- Le glisser-déposer des documents et dossiers fonctionne désormais dans WKWebView et WebView2 : le gestionnaire natif de fichiers de Tauri, qui interceptait les événements HTML5 des cibles, est désactivé, ce qui rétablit aussi le téléversement d’images par glisser-déposer. Les charges de l’arborescence ne s’insèrent plus en JSON dans l’éditeur, les fichiers externes déposés hors de l’éditeur ne peuvent plus faire naviguer l’application, les charges inconnues sont refusées, les cibles interfenêtres sont surlignées et les annulations ne laissent plus d’état résiduel.
- `Cmd/Ctrl+W` et le raccourci de création fonctionnent lorsque le corps de l’éditeur est actif, tout en restant bloqués dans les champs de formulaire et derrière les fenêtres modales.

## [0.6.0] - 2026-08-17

### Added

- Ajout d’annonces multilingues intégrées : chaque version met automatiquement en avant les améliorations visibles, et l’administration peut publier des annonces manuelles traduites côté serveur en français, anglais, chinois et japonais.
- Ajout d’un mode bureau entièrement local, sans compte : documents, dossiers et images sont chiffrés avec une clé dérivée du mot de passe et toute connexion réseau est bloquée. Après connexion, une nouvelle vérification permet d’en copier un instantané indépendant vers le compte.
- Ajout d’une version alpha macOS / Windows avec Tauri 2 : connexion PKCE dans le navigateur système,
  jetons dans le trousseau, documents et images local-first, envoi différé, cache d’images limité et résolution des conflits.
- Ajout d’un lien de téléchargement vers les GitHub Releases pour macOS Apple Silicon, macOS Intel
  et Windows x64.
- Le client vérifie les mises à jour toutes les six heures, réessaie après 30 minutes en cas d’échec temporaire et se remet à jour au retour au premier plan ou après reconnexion.
- Détection des modifications distantes dans l’éditeur web et le client : mise à jour automatique
  des documents propres et demande explicite en cas de brouillon local concurrent.
- Sauvegardes PostgreSQL chiffrées toutes les six heures vers un R2 privé, avec rétention, contrôle de santé, alertes et procédure de restauration.
- Suppression autonome du compte avec confirmation de l’e-mail, nettoyage asynchrone des images et conservation dissociée des données financières requises, toujours visibles par l’administration comme compte supprimé.
- Journal d’activité MCP paginé indiquant outil, jeton, document, résultat et durée, sans enregistrer le contenu des documents ni des jetons.
- Diff ligne par ligne avec la version actuelle ou une autre version, avec calcul borné et repli des zones inchangées pour les grands documents.

### Changed

- Clarification dans les conditions de l’accès à vie, des 10 Go fixes, de l’éligibilité IA future, des limites d’usage raisonnables, de la suppression du compte et des remboursements.
- L’import Markdown vérifie les gros lots, décompresse les ZIP en arrière-plan, limite les envois,
  compresse en WebP les images de plus de 10 Mo (avec avertissement GIF statique) et libère les envois orphelins après un échec.
- macOS 26 utilise une ressource Icon Composer native ; les anciennes versions de macOS et Windows conservent leurs icônes de secours.

### Fixed

- Une annonce intégrée invalide ne bloque plus le démarrage du serveur ; elle peut être fermée localement si l’enregistrement de lecture échoue, et l’administration peut la retirer sans effacer l’historique. La traduction optionnelle ne bloque plus les déploiements sans rapport.
- Dans le titre, Entrée confirme désormais un candidat IME chinois, japonais ou coréen sans déplacer le curseur vers le corps ; hors composition, le raccourci vers le corps reste inchangé.
- La suppression de compte et le nettoyage Checkout revérifient désormais auprès de Stripe les sessions expirées localement et conservent les paiements terminés jusqu’à leur webhook. L’import du mode local passe par des lots temporaires bornés avec validation atomique, et les textes utilisateur contenant `$` ne sont plus altérés dans les messages de compte ou d’historique.
- Correction du CORS des exports Word/PDF.
- Stripe Checkout ne conserve qu’une session payable par utilisateur et le retour sécurisé `koinote://` permet au client de confirmer le paiement et d’actualiser l’abonnement.
- Correction du refus des statistiques d’administration et des jetons MCP par la liste d’autorisation
  Bearer du client, retour des entrées Documentation et Tarifs, et ouverture dans le navigateur système
  des opérations de sécurité du compte réservées au Web au lieu d’un échec 403.
  Les liens d’invitation et de partage copiés utilisent aussi l’URL publique plutôt qu’une adresse Tauri locale.
- La corbeille du client permet désormais une suppression définitive après une seule confirmation native ;
  le Web conserve la saisie du titre, et les brouillons locaux ainsi que les images hors ligne inutilisées sont nettoyés.
- L’échec d’une image ne bloque plus toute la synchronisation : l’erreur est affichée, les sources du cache sont vérifiées et les images locales sont incluses dans l’export.

## [0.5.0] - 2026-08-15

### Added

- Recherche globale dans les titres et le contenu avec `⌘K` / `Ctrl+K`, surlignage et extraits MCP.
- Import Markdown, dossier ou ZIP et export réimportable des documents, dossiers et images.
- Pages partagées enrichies avec OpenGraph, compteur de lectures et « Copier dans mon Koinote ».
- Récupération et modification du mot de passe, révocation des sessions et tiroir mobile des documents.
- Pages publiques MCP, historique des versions, Tarifs et Journal des modifications.

### Changed

- Les jetons MCP peuvent être permanents ou modifiés ; le guide couvre Codex, Claude Code, OpenCode, OpenClaw et WorkBuddy.
- L’export prend en charge WeChat, Zhihu et Juejin, avec historique, corbeille et instantanés de sécurité Agent pour les membres.
- L’administration affiche désormais les entonnoirs et la rétention D1/D7/D30 sans collecter le contenu des documents.

### Fixed

- Les caractères `$` des titres et résumés partagés ne peuvent plus endommager les métadonnées OpenGraph.

## [0.4.0] - 2026-08-13

### Added

- Les membres à vie peuvent lire et modifier leurs documents via MCP avec permissions et contrôle de revision.
- Ajout de l’historique, des instantanés de récupération, de la corbeille et de la restauration.
- Les paiements Stripe peuvent produire des notifications Feishu durables et respectueuses de la vie privée.
- Mes documents et Inviter des amis disposent de pages séparées.

### Fixed

- Correction du titre Juejin, des légendes et décorations WeChat, de la protection des images et de Cloudflare Analytics.

## [0.3.0] - 2026-08-12

### Added

- Paiement Stripe multidevise pour un abonnement à vie avec 10 Go de stockage.
- Les deux participants d’une invitation reçoivent 500 Mo, dans la limite de 5 Go par compte.
- Ajout du stockage, de la mise à niveau, des statistiques administrateur et de Cloudflare Analytics.

### Security

- Renforcement de la validation des paiements, OAuth, invitations, jetons internes et créations Checkout.

## [0.2.0] - 2026-08-11

### Added

- Inscription par code e-mail, Cloudflare Email Sending, déploiement automatique et quotas d’images.

### Fixed

- Correction du nettoyage et des quotas d’images, de la reprise de chargement et de la consommation des codes d’inscription.

### Security

- Les codes utilisent un HMAC, une consommation transactionnelle et des limites de débit.

## [0.1.0] - 2026-08-10

### Added

- Première version open source basée sur React, TipTap, Go, PostgreSQL et Cloudflare Worker.
- Éditeur Markdown WYSIWYG, images R2, partage, exports multiples, interface en quatre langues et connexion par mot de passe ou OAuth.
