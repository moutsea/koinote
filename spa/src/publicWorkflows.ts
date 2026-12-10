import type { Locale } from "./i18n/types";
import { MCP_CLIENTS, type MCPClientId } from "./mcpKnowledge";

export type MCPGuideOrigin = "overview" | MCPClientId;

export function parseMCPGuideOrigin(value: unknown): MCPGuideOrigin | undefined {
  if (value === "overview") return value;
  return MCP_CLIENTS.find((client) => client.id === value)?.id;
}

export function mcpGuidePath(origin: MCPGuideOrigin) {
  return MCP_CLIENTS.find((client) => client.id === origin)?.path ?? "/docs/mcp";
}

export function mcpTokenSetupPath(locale: Locale, origin: MCPGuideOrigin) {
  return `/settings?${new URLSearchParams({ section: "ai", lang: locale, mcpGuide: origin })}#mcp`;
}

export type WorkflowCase = {
  title: string;
  setup: string;
  prompt: string;
  result: string;
  recover: string;
};

export const WECHAT_WORKFLOW_IMAGES = [
  { key: "before", src: "/docs/wechat-markdown-editor.webp", width: 656, height: 875 },
  { key: "after", src: "/docs/wechat-markdown-clipboard.webp", width: 448, height: 726 },
] as const;

type WorkflowCopy = {
  quickTitle: string;
  quickSteps: readonly string[];
  returnToGuide: string;
  chooseClient: string;
  codex: WorkflowCase;
  claude: WorkflowCase;
  assistant: WorkflowCase;
  wechat: {
    title: string;
    description: string;
    steps: readonly { title: string; description: string }[];
    before: string;
    after: string;
    evidence: string;
  };
};

export const publicWorkflows: Record<Locale, WorkflowCopy> = {
  zh: {
    quickTitle: "先让 Agent 读到一篇笔记",
    quickSteps: [
      "准备一篇测试笔记。文档 MCP 需要终身会员，首次连接选只读令牌。",
      "创建令牌后回到对应客户端指南，复制配置，在同一终端设置环境变量并重启客户端。",
      "让 Agent 调用 list_documents，再打开已知标题的测试笔记。看到该笔记和正文后再尝试写入。",
    ],
    returnToGuide: "返回接入指南",
    chooseClient: "选择你的 MCP 客户端",
    codex: {
      title: "Codex 实例：把会议待办写回原笔记",
      setup: "在 Koinote 建一篇名为「上线会议纪要」的测试笔记，写入「周四验收导出，周五起草公告」。先用只读令牌验证章节可读，确认目标后再换读写令牌。",
      prompt: "在 Koinote 搜索「上线会议纪要」，读完核对标题，读到最新 revision 后，在原文末尾追加「待办」和原文明确写出的两项。不要替换其他段落。",
      result: "预期只在目标文档末尾增加两项待办。刷新后仍能看到原正文，在 MCP 活动里看到读取和追加记录。",
      recover: "如果出现版本冲突，重新读取最新 revision，检查是否已经追加过，再决定是否重试。",
    },
    claude: {
      title: "Claude Code 实例：只读整理项目笔记",
      setup: "准备两篇含有「灯塔项目」的测试笔记，用只读令牌连接。全文搜索使用子串匹配。",
      prompt: "在 Koinote 搜索「灯塔项目」，读取匹配的两篇测试笔记，在会话中按「已决定 / 待确认」整理，逐条标注来源文档。不要修改笔记。",
      result: "预期在对话里得到两组项和来源标题，Koinote 中的正文保持原样。",
      recover: "如果没有结果，先调用 list_documents 核对账号与令牌，再用笔记里实际出现的连续字词搜索。",
    },
    assistant: {
      title: "当前版本实例：改稿、审阅并撤销",
      setup: "复制一份测试文档，写入「本周新增 3 个模板，发布日为周五」。终身会员在文章侧栏打开 Koi AI；使用平台模型会消耗 credits。",
      prompt: "把开头缩成一句话，保留数字 3 和周五这个日期，不改其他段落。",
      result: "在差异视图核对只改了开头，并且数字和日期仍在。批准后看正文变化，再撤销并核对原文。",
      recover: "如果文章在生成建议后有新修改，依据提示重新查看原文与差异，再对当前版本提出改稿要求。",
    },
    wechat: {
      title: "Markdown 转微信公众号排版实战",
      description: "从一篇带图片、引用和表格的文章开始，用 Koinote 复制公众号富文本，预览后再选择是否保存为草稿。",
      steps: [
        { title: "准备带图和表格的 Markdown", description: "录入标题、二级标题、引用和表格。粘贴图片上传后确认正文中已有可访问的图片链接；本地路径无法直接供公众号抓取。" },
        { title: "复制公众号富文本", description: "打开编辑器的「导出 → 导出到自媒体 → 微信公众号」，核对当前排版主题，点「复制到剪贴板」。基础复制可直接使用，不需要绑定公众号。" },
        { title: "预览并选择草稿路径", description: "将富文本粘贴到公众号编辑器，预览标题、引用、表格和图片。终身会员可绑定公众号并从 Koinote 保存到草稿箱，草稿和可选 AI 封面按实际规则消耗 credits。发布仍在公众号后台确认。" },
      ],
      before: "Koinote 编辑器中的原文",
      after: "复制出的公众号富文本预览",
      evidence: "示例使用同一篇测试文章。右图是浏览器渲染的 Koinote 剪贴板 HTML，公众号编辑器可能会清理一部分样式。",
    },
  },
  en: {
    quickTitle: "Read your first note through MCP",
    quickSteps: [
      "Create a test note. Document MCP requires lifetime membership. Start with a read-only token.",
      "Return to your client guide, copy its configuration, set the environment variable in the same terminal, and restart the client.",
      "Ask the agent to call list_documents, then open the test note by title. Confirm its content before enabling writes.",
    ],
    returnToGuide: "Return to the setup guide",
    chooseClient: "Choose your MCP client",
    codex: {
      title: "Codex example: write action items back to a note",
      setup: "Create a test note titled Release meeting notes with two actions: verify exports on Thursday and draft the announcement on Friday. Verify with a read token first, then switch to a write token for the edit.",
      prompt: "Find Release meeting notes in Koinote. Verify the title and read the latest revision. Append an Action items heading and the two stated actions. Leave the rest of the note intact.",
      result: "The note should keep its original text, followed by two new items. Refresh it and check MCP activity for the read and append calls.",
      recover: "On a revision conflict, read the latest version and check whether the items already exist before retrying.",
    },
    claude: {
      title: "Claude Code example: summarize notes with read-only access",
      setup: "Create two test notes mentioning Lighthouse project. Connect with a read token. Search matches text by substring.",
      prompt: "Search Koinote for Lighthouse project and read the two test notes. Summarize decisions and open questions in this chat, with the source note title for each item. Leave the notes unchanged.",
      result: "You should see two groups in chat with their source titles, while the notes retain their original text.",
      recover: "If there are no matches, run list_documents to verify the account and token, then search for an exact phrase from a note.",
    },
    assistant: {
      title: "Current example: revise, review, and undo",
      setup: "Use a test note that says you added three templates this week and will publish on Friday. Open Koi AI in the article sidebar with lifetime membership. The platform model consumes credits.",
      prompt: "Shorten the opening to one sentence. Keep the number three and the Friday date, and leave the other paragraphs intact.",
      result: "Check that the diff changes the opening only and preserves both facts. Approve, inspect the text, then undo and compare it with the original.",
      recover: "If the article changed while the suggestion was being prepared, check the current text and ask for a new revision.",
    },
    wechat: {
      title: "Format Markdown for WeChat Official Accounts",
      description: "Start with an article containing an image, a quotation, and a table. Copy formatted rich text from Koinote and preview it before choosing how to save a draft.",
      steps: [
        { title: "Prepare the Markdown", description: "Add headings, a quotation, and a table. Upload any pasted images and check that the article uses reachable image URLs." },
        { title: "Copy WeChat rich text", description: "In the editor, choose Export → Export to social media → WeChat Official Account. Check the active theme and copy to the clipboard. Basic copy works without binding an account." },
        { title: "Preview, then choose a draft path", description: "Paste into the WeChat editor and check headings, tables, and images. Lifetime members can bind an account and send a draft from Koinote, with credits charged for eligible operations and optional AI covers. Confirm final publishing in WeChat." },
      ],
      before: "Original text in the Koinote editor",
      after: "Preview of the copied WeChat rich text",
      evidence: "Both views use the same test article. The output is Koinote’s clipboard HTML rendered in a browser. WeChat can strip some styling.",
    },
  },
  fr: {
    quickTitle: "Lire une première note avec MCP",
    quickSteps: [
      "Créez une note de test. Le MCP des documents exige l’adhésion à vie. Commencez avec un jeton en lecture seule.",
      "Revenez au guide du client, copiez la configuration, définissez la variable dans le même terminal et redémarrez le client.",
      "Demandez à l’agent d’appeler list_documents puis de lire la note de test. Vérifiez son contenu avant d’autoriser l’écriture.",
    ],
    returnToGuide: "Revenir au guide de connexion",
    chooseClient: "Choisir un client MCP",
    codex: {
      title: "Exemple Codex : ajouter les actions au compte rendu",
      setup: "Créez une note de test intitulée « Réunion de lancement » avec deux actions : vérifier les exports jeudi, préparer l’annonce vendredi. Vérifiez en lecture seule avant de passer à un jeton d’écriture.",
      prompt: "Recherche « Réunion de lancement » dans Koinote, vérifie le titre et lis la dernière révision. Ajoute une section « Actions » contenant les deux actions existantes, sans modifier le reste.",
      result: "Le texte original doit rester intact. Les deux actions apparaissent à la fin et les opérations de lecture et d’ajout sont visibles dans l’activité MCP.",
      recover: "En cas de conflit, lis la dernière révision et vérifie si les actions ont déjà été ajoutées avant de réessayer.",
    },
    claude: {
      title: "Exemple Claude Code : résumer des notes en lecture seule",
      setup: "Préparez deux notes de test contenant « Projet Phare » et connectez un jeton en lecture seule. La recherche fonctionne sur des fragments de texte.",
      prompt: "Cherche « Projet Phare » dans Koinote, lis les deux notes et résume dans cette conversation les décisions et les questions ouvertes. Indique les titres sources et laisse les notes intactes.",
      result: "Les deux groupes et les titres sources apparaissent dans la conversation. Les notes restent intactes dans Koinote.",
      recover: "Si la recherche ne trouve rien, vérifie le compte avec list_documents et utilise une expression exacte d’une note.",
    },
    assistant: {
      title: "Exemple actuel : réviser, contrôler et annuler",
      setup: "Préparez une note de test indiquant que trois modèles ont été ajoutés et seront publiés vendredi. Ouvrez Koi AI dans la barre latérale avec une adhésion à vie. Le modèle de la plateforme consomme des crédits.",
      prompt: "Raccourcis l’introduction à une seule phrase. Conserve le nombre trois et le vendredi. Laisse les autres paragraphes intacts.",
      result: "Vérifie la différence, puis approuve le changement, contrôle le texte et annule pour retrouver l’original.",
      recover: "Si l’article a changé entre-temps, relis son contenu actuel et demande une nouvelle proposition.",
    },
    wechat: {
      title: "Mettre en forme du Markdown pour WeChat Official Accounts",
      description: "Copiez le texte mis en forme d’un article contenant une image, une citation et un tableau avant de choisir comment enregistrer le brouillon.",
      steps: [
        { title: "Préparer le Markdown", description: "Ajoutez des titres, une citation et un tableau. Téléversez les images collées et vérifiez que leurs URL sont accessibles." },
        { title: "Copier le texte mis en forme", description: "Dans l’éditeur, ouvrez Exporter → Exporter vers les réseaux sociaux → WeChat Official Account. Vérifiez le thème, puis copiez. La copie est accessible sans compte WeChat associé." },
        { title: "Prévisualiser le brouillon", description: "Collez dans WeChat et contrôlez les titres, le tableau et les images. Avec l’adhésion à vie, vous pouvez associer un compte et y envoyer un brouillon. Les opérations éligibles consomment des crédits. Confirmez la publication dans WeChat." },
      ],
      before: "Texte source dans l’éditeur Koinote",
      after: "Aperçu du texte mis en forme pour WeChat",
      evidence: "Les deux vues utilisent le même article de test. L’aperçu affiche le HTML copié par Koinote. WeChat peut supprimer certains styles.",
    },
  },
  ja: {
    quickTitle: "MCP で最初のノートを読む",
    quickSteps: [
      "テスト用ノートを作ります。文書 MCP には終身会員が必要です。まず読み取り専用トークンを使います。",
      "クライアントのガイドに戻り、設定をコピーします。同じターミナルで環境変数を設定し、クライアントを再起動します。",
      "list_documents で一覧を取得し、タイトルでテストノートを開きます。本文を確認してから書き込みを試します。",
    ],
    returnToGuide: "接続ガイドに戻る",
    chooseClient: "MCP クライアントを選ぶ",
    codex: {
      title: "Codex の例：議事録に対応事項を追記する",
      setup: "「リリース会議の議事録」に、木曜のエクスポート確認と金曜の告知準備を書きます。読み取り専用で確認してから、書き込み用トークンに切り替えます。",
      prompt: "Koinote で「リリース会議の議事録」を検索し、タイトルと最新の revision を確認してください。末尾に「対応事項」の見出しと原文の二項目を追加し、他の箇所は変更しないでください。",
      result: "元の本文を残したまま、末尾に二項目が追加されます。MCP アクティビティで読み取りと追記を確認できます。",
      recover: "バージョンが競合したら、最新版を読み直し、すでに追記されていないか確認してから再試行します。",
    },
    claude: {
      title: "Claude Code の例：読み取り専用でノートを整理する",
      setup: "「灯台プロジェクト」を含むテストノートを二つ作成し、読み取り専用トークンで接続します。検索は部分一致です。",
      prompt: "Koinote で「灯台プロジェクト」を検索し、二つのテストノートを読んでください。決定事項と未確認事項をこの会話にまとめ、各項目に出典のタイトルを付けてください。文書は変更しないでください。",
      result: "会話に二つの分類と出典が表示されます。Koinote のノート本文はそのままです。",
      recover: "結果が見つからない場合は、list_documents でアカウントを確認し、本文に実際に含まれる語句を検索します。",
    },
    assistant: {
      title: "現行版の例：推敲、差分確認、取り消し",
      setup: "「今週はテンプレートを三つ追加し、金曜に公開予定」と書いたテストノートを用意します。終身会員は記事のサイドバーで Koi AI を開けます。プラットフォームモデルはクレジットを消費します。",
      prompt: "冒頭を一文に短くしてください。三つと金曜日は残し、他の段落は変更しないでください。",
      result: "冒頭だけ変わり、数字と曜日が残ることを差分で確認します。承認して本文を確かめた後、取り消して原文と比較します。",
      recover: "提案の後に本文が変わった場合は、現在の本文を確認して提案をやり直します。",
    },
    wechat: {
      title: "Markdown を WeChat 公式アカウント用に整形する",
      description: "画像・引用・表のある記事からリッチテキストをコピーし、下書きを保存する前に表示を確認します。",
      steps: [
        { title: "Markdown を準備する", description: "見出し、引用と表を用意します。貼り付けた画像をアップロードし、画像 URL がアクセスできることを確認します。" },
        { title: "WeChat 用のリッチテキストをコピー", description: "エディターで「エクスポート → SNS 向けエクスポート → WeChat 公式アカウント」を選びます。テーマを確認してコピーします。基本のコピーはアカウント連携なしで使えます。" },
        { title: "プレビューして下書きの保存方法を選ぶ", description: "WeChat のエディターへ貼り付け、見出し、表と画像を確認します。終身会員はアカウントを連携し、Koinote から下書きを保存できます。対象の操作ではクレジットを消費します。公開は WeChat 側で確認します。" },
      ],
      before: "Koinote エディターの原文",
      after: "コピーした WeChat 用リッチテキストのプレビュー",
      evidence: "同じテスト記事で比較しています。出力は Koinote がコピーした HTML をブラウザーで表示したものです。WeChat が一部のスタイルを取り除く場合があります。",
    },
  },
};
