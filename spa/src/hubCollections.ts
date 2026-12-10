import type { Locale } from "./i18n/types";

export const HUB_COLLECTIONS = [
  { id: "writing", workspaceId: 48, repository: "Adkid-Zephyr/anti-defensive-writing-Skill" },
  { id: "research", workspaceId: 6, repository: "obsidianmd/obsidian-skills" },
  { id: "product", workspaceId: 10, repository: "phuryn/pm-skills" },
] as const;

type CollectionId = typeof HUB_COLLECTIONS[number]["id"];
type Collection = { title: string; description: string; task: string; requirements: string };
type CollectionsCopy = {
  link: string;
  hubSummary: string;
  title: string;
  description: string;
  testLabel: string;
  requirementsLabel: string;
  collections: Record<CollectionId, Collection>;
};

export const hubCollections: Record<Locale, CollectionsCopy> = {
  zh: {
    link: "按用途找 Skills",
    hubSummary: "查看公开 Skills、README 和使用要求。",
    title: "Hub Skills 合集：文章改稿、研究笔记与产品决策",
    description: "从手头的任务出发，查看适合的仓库、可直接试做的例子和运行要求。选择前请核对 README 与安装预览里的权限。",
    testLabel: "试做",
    requirementsLabel: "使用要求",
    collections: {
      writing: {
        title: "改稿与学术写作",
        description: "学术改稿先区分可核对的事实、作者的解释和仍有限制的结论。这个项目提供中英文写作规则，也可从上游 README 取用其中的提示词。",
        task: "用一段公开摘要做练习。请助手标记重复的自我辩护，保留可核对的结果、引用和真实限定词。交付逐句修改理由和一版可审阅的改稿。",
        requirements: "先用公开或自拟文本。复制提示词即可试做，安装前核对客户端支持与权限。作者仍需逐条确认引用和学术表述。",
      },
      research: {
        title: "研究笔记与 Obsidian",
        description: "读完资料后，把一条结论、一段原文证据和一个待核对的问题分别保存。Obsidian Skills 提供 Obsidian Markdown、Bases 和 JSON Canvas 等格式说明。",
        task: "用两篇公开资料各建一条笔记，保留来源 URL 和访问日期，再用 Markdown 双链回到同一主题。最后列出两篇资料说法不同的地方。",
        requirements: "普通 Markdown 草稿可以先在 Koinote 中整理。读取本机笔记库、处理 Bases 或 Canvas 时，使用可访问对应文件与格式的客户端，先在测试库确认权限。",
      },
      product: {
        title: "会议纪要与产品决策",
        description: "将讨论里的意见、已确认决定和下一次检查分开，方便团队回看原因。PM Skills 按产品发现、策略、执行和增长等阶段组织资源。",
        task: "从一篇脱敏会议纪要提取两项待验证假设，为每项指定负责人、检查日期及成功标准。Koinote 的会议纪要模板可用来存原文和行动项。",
        requirements: "使用脱敏材料，先指定希望得到的决策格式。命令和插件的可用性依客户端及权限设置而定，以仓库说明和安装预览为准。",
      },
    },
  },
  en: {
    link: "Browse Skills by task",
    hubSummary: "Explore public Skills and their requirements.",
    title: "Hub Skills collections for editing, research notes and product decisions",
    description: "Start with a task, then see a repository, a sample workflow and the requirements. Check the README and installation preview before granting access.",
    testLabel: "Try this",
    requirementsLabel: "Requirements",
    collections: {
      writing: {
        title: "Revision and academic writing",
        description: "Separate verifiable results, the author's interpretation and genuine limitations. This project supplies academic writing rules and a reusable prompt in Chinese and English.",
        task: "Start with a public abstract. Ask the assistant to flag repeated self-justification while retaining evidence, citations and meaningful qualifications. Request sentence-level reasons and a revision to review.",
        requirements: "Start with public or sample text. Try the prompt before installing a Skill, check your client, and review every citation and substantive claim.",
      },
      research: {
        title: "Research notes and Obsidian",
        description: "Capture a finding, its source passage and an open question separately. Obsidian Skills documents formats such as Obsidian Markdown, Bases and JSON Canvas.",
        task: "Create a note from each of two public sources. Keep the source URL and access date, link the notes to a shared topic, and record where the two sources disagree.",
        requirements: "Draft ordinary Markdown in Koinote. For access to a local vault, Bases or Canvas files, use a client that supports the required formats and grant access to a test vault first.",
      },
      product: {
        title: "Meeting notes and product decisions",
        description: "Separate opinions, decisions and follow-up checks so the team can trace the reasoning. PM Skills groups resources by product discovery, strategy, execution and growth.",
        task: "Take anonymized meeting notes and extract two assumptions to validate. Assign an owner, a review date and a success criterion to each. Save the evidence and action items in the Koinote meeting notes template.",
        requirements: "Remove personal or confidential information first. Decide what the output should contain, then check which commands and plugins your client supports.",
      },
    },
  },
  fr: {
    link: "Trouver des Skills par usage",
    hubSummary: "Explorez les Skills publics et leurs prérequis.",
    title: "Collections de Skills Hub pour la rédaction, la recherche et les décisions produit",
    description: "Partez d’une tâche, puis consultez un dépôt, un exemple et ses prérequis. Vérifiez le README et l’aperçu d’installation avant d’accorder des accès.",
    testLabel: "À essayer",
    requirementsLabel: "Prérequis",
    collections: {
      writing: {
        title: "Révision et rédaction académique",
        description: "Distinguez les résultats vérifiables, leur interprétation et les limites méthodologiques. Ce projet propose des règles et des consignes réutilisables en chinois et en anglais.",
        task: "Prenez un résumé public. Repérez les justifications répétées et préservez les preuves, citations et réserves utiles. Demandez une justification par phrase et une version révisée.",
        requirements: "Testez avec un texte public ou fictif. Vérifiez les capacités de votre client avant d’installer le Skill. Relisez les citations et les affirmations.",
      },
      research: {
        title: "Notes de recherche et Obsidian",
        description: "Séparez la conclusion, le passage qui l’étaye et la question à vérifier. Obsidian Skills documente les formats Markdown Obsidian, Bases et JSON Canvas.",
        task: "Créez deux notes à partir de sources publiques. Conservez les URL et dates de consultation, reliez les notes à un sujet commun et relevez les divergences.",
        requirements: "Rédigez en Markdown dans Koinote. Pour un coffre local, Bases ou Canvas, vérifiez les formats et les accès dans un coffre de test.",
      },
      product: {
        title: "Comptes rendus et décisions produit",
        description: "Séparez les avis, les décisions et les suivis pour retrouver le raisonnement de l’équipe. PM Skills couvre la découverte, la stratégie, l’exécution et la croissance.",
        task: "À partir d’un compte rendu anonymisé, formulez deux hypothèses à tester. Attribuez un responsable, une date et un critère de réussite à chacune. Gardez les preuves dans le modèle de réunion Koinote.",
        requirements: "Retirez les informations personnelles ou confidentielles. Précisez le format attendu et vérifiez les commandes et extensions compatibles avec votre client.",
      },
    },
  },
  ja: {
    link: "用途別に Skills を探す",
    hubSummary: "公開 Skills と利用条件を確認できます。",
    title: "Hub Skills コレクション：推敲・調査ノート・製品判断",
    description: "目的に合うリポジトリ、試せる例と利用条件を確認できます。アクセスを許可する前に README とインストールのプレビューをご確認ください。",
    testLabel: "試す内容",
    requirementsLabel: "利用条件",
    collections: {
      writing: {
        title: "推敲と論文執筆",
        description: "確認できる結果、著者の解釈、研究の限界を分けます。このプロジェクトは中国語と英語の執筆ルールや再利用できる指示文を提供します。",
        task: "公開済みの要旨から始めます。根拠、引用、必要な限定を残しながら、繰り返される弁明を指摘させます。文ごとの理由と、確認用の修正案を求めます。",
        requirements: "公開文書やサンプルで指示文を試し、クライアントの対応状況を確認します。引用と主張は著者が確認します。",
      },
      research: {
        title: "調査ノートと Obsidian",
        description: "結論、その根拠となる箇所、未確認の質問を分けます。Obsidian Skills は Obsidian Markdown、Bases、JSON Canvas などの形式を扱います。",
        task: "公開資料を二つ選んで、それぞれの URL と閲覧日をノートに保存します。共通のテーマからリンクし、資料間で異なる主張を整理します。",
        requirements: "通常の Markdown は Koinote で下書きできます。ローカルの保管庫や Bases、Canvas を使う場合は、対応クライアントでテスト用保管庫への権限を確認します。",
      },
      product: {
        title: "議事録と製品判断",
        description: "意見、採用した判断、次回確認する項目を分けて記録します。PM Skills は製品探索、戦略、実行、成長などの作業をまとめています。",
        task: "匿名化した議事録から検証すべき仮説を二つ抽出します。担当者、確認日、成功条件を決め、Koinote の議事録テンプレートで根拠と行動項目を保管します。",
        requirements: "個人情報や機密情報を削除し、希望する出力形式を決めます。コマンドやプラグインは利用するクライアントの対応状況をご確認ください。",
      },
    },
  },
};
