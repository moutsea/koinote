import type { Locale } from "./i18n/types";

export const PUBLIC_TEMPLATE_IDS = ["meeting-notes", "weekly-review", "todo-list"] as const;
export type PublicTemplateId = (typeof PUBLIC_TEMPLATE_IDS)[number];

export function isPublicTemplateId(value: unknown): value is PublicTemplateId {
  return PUBLIC_TEMPLATE_IDS.some((id) => id === value);
}

export const PUBLIC_TEMPLATE_PATHS = {
  meetingTemplate: "/templates/meeting-notes",
  weeklyTemplate: "/templates/weekly-review",
  todoTemplate: "/templates/todo-list",
} as const;

export const TEMPLATE_PAGE_IDS = {
  meetingTemplate: "meeting-notes",
  weeklyTemplate: "weekly-review",
  todoTemplate: "todo-list",
} as const satisfies Record<keyof typeof PUBLIC_TEMPLATE_PATHS, PublicTemplateId>;

export function publicTemplatePath(id: PublicTemplateId) {
  return `/templates/${id}` as const;
}

type TemplateExample = { heading: string; description: string; example: string };
type GalleryCopy = {
  title: string;
  description: string;
  browse: string;
  trySample: string;
  edit: string;
  preview: string;
  copy: string;
  copied: string;
  copyFailed: string;
  reset: string;
  continue: string;
  localOnly: string;
  storageFailed: string;
  create: string;
  resume: string;
  resumeFallback: string;
  examples: Record<PublicTemplateId, TemplateExample>;
};

export const templateGallery: Record<Locale, GalleryCopy> = {
  zh: {
    title: "免费 Markdown 模板",
    description: "从会议纪要、周复盘和任务清单的完整示例开始。在线试写、预览排版、复制 Markdown，或保存为你的 Koinote 文档。",
    browse: "查看全部模板",
    trySample: "试写示例",
    edit: "编辑 Markdown",
    preview: "排版预览",
    copy: "复制 Markdown",
    copied: "已复制 Markdown",
    copyFailed: "剪贴板不可用。可在编辑框中全选并复制。",
    reset: "恢复示例",
    continue: "用这份内容开始写作",
    localOnly: "试写内容保留在当前标签页。登录后由你确认是否保存为文档。",
    storageFailed: "当前浏览器无法保留试写内容。请先复制，再打开编辑器粘贴。",
    create: "创建文档",
    resume: "将以下试写内容保存为新文档？",
    resumeFallback: "此标签页没有可恢复的试写内容。可以用原模板创建文档。",
    examples: {
      "meeting-notes": {
        heading: "Markdown 会议纪要模板",
        description: "把会议背景、决定和待办写在同一篇纪要里。示例包含负责人、截止日期和下次核对时间。",
        example: "# 新版上线会议纪要\n\n**目标**：确认周五能否发布新版。\n\n## 已确认\n\n- 周四完成移动端验收，周五上午发布。\n- 若导出测试失败，延后发布。\n\n## 待办\n\n- [ ] 林：周四 16:00 前核对导出用例。\n- [ ] 陈：周五 10:00 前准备更新说明。\n\n## 下次核对\n\n周四 17:00，逐项确认发布条件。\n",
      },
      "weekly-review": {
        heading: "Markdown 周复盘模板",
        description: "对照周初目标记录结果、阻碍与下周的可验证行动。适合个人工作或学习复盘。",
        example: "# 本周复盘\n\n## 目标与结果\n\n- 原计划完成两篇指南，已发布一篇，另一篇待校对。\n\n## 学到什么\n\n- 先录制一次操作，再写步骤，能减少遗漏。\n\n## 下周行动\n\n- [ ] 周二完成第二篇校对。\n- [ ] 请一位新用户照指南操作，记录卡点。\n",
      },
      "todo-list": {
        heading: "Markdown 任务清单模板",
        description: "把待办按今天、本周和等待他人分组。示例用 Markdown 复选框记录进度与下一步。",
        example: "# 产品上线任务清单\n\n## 今天\n\n- [x] 更新发布说明。\n- [ ] 在手机上核对定价页。\n\n## 本周\n\n- [ ] 发布入门指南。\n- [ ] 汇总首批用户反馈。\n\n## 等待他人\n\n- [ ] 等设计同事确认封面，周四跟进。\n",
      },
    },
  },
  en: {
    title: "Free Markdown templates",
    description: "Try complete examples for meeting notes, a weekly review, and a task list. Edit and preview Markdown, copy it, or save it as a Koinote document.",
    browse: "Browse all templates",
    trySample: "Try an example",
    edit: "Edit Markdown",
    preview: "Formatted preview",
    copy: "Copy Markdown",
    copied: "Markdown copied",
    copyFailed: "Clipboard access failed. Select and copy the Markdown in the editor.",
    reset: "Restore example",
    continue: "Start writing with this draft",
    localOnly: "Your draft stays in this tab. After signing in, you can choose to save it as a document.",
    storageFailed: "This browser cannot keep the draft. Copy it first, then paste it in the editor.",
    create: "Create document",
    resume: "Save this draft as a new document?",
    resumeFallback: "There is no draft to restore in this tab. You can create a document from the original template.",
    examples: {
      "meeting-notes": {
        heading: "Markdown meeting notes template",
        description: "Record the context, decisions, and action items in a single note. The example includes owners, deadlines, and a follow-up check.",
        example: "# Release meeting notes\n\n**Goal**: Decide whether to ship on Friday.\n\n## Decisions\n\n- Complete mobile review on Thursday and release Friday morning.\n- Delay if the export tests fail.\n\n## Action items\n\n- [ ] Lee: verify exports by Thursday at 4 p.m.\n- [ ] Sam: prepare release notes by Friday at 10 a.m.\n\n## Follow-up\n\nConfirm the release criteria at 5 p.m. on Thursday.\n",
      },
      "weekly-review": {
        heading: "Markdown weekly review template",
        description: "Compare outcomes with your weekly goals, identify one obstacle, and choose concrete next steps for work or study.",
        example: "# Weekly review\n\n## Goals and outcomes\n\n- Planned two guides. Published one and left one ready for review.\n\n## What I learned\n\n- Recording a walkthrough before drafting made the steps easier to verify.\n\n## Next week\n\n- [ ] Review the second guide by Tuesday.\n- [ ] Ask one new user to follow it and record where they get stuck.\n",
      },
      "todo-list": {
        heading: "Markdown task list template",
        description: "Group checklist items by today, this week, and waiting. Use Markdown checkboxes to keep track of work and follow-ups.",
        example: "# Launch checklist\n\n## Today\n\n- [x] Update the release notes.\n- [ ] Review pricing on a phone.\n\n## This week\n\n- [ ] Publish the quick-start guide.\n- [ ] Summarize the first customer feedback.\n\n## Waiting on\n\n- [ ] Get approval for the cover image and follow up on Thursday.\n",
      },
    },
  },
  fr: {
    title: "Modèles Markdown gratuits",
    description: "Essayez des exemples complets de compte rendu, de bilan hebdomadaire et de liste de tâches. Modifiez, prévisualisez et copiez le Markdown, ou enregistrez un document.",
    browse: "Voir tous les modèles",
    trySample: "Essayer un exemple",
    edit: "Modifier le Markdown",
    preview: "Aperçu mis en forme",
    copy: "Copier le Markdown",
    copied: "Markdown copié",
    copyFailed: "Presse-papiers indisponible. Sélectionnez le texte dans l’éditeur pour le copier.",
    reset: "Rétablir l’exemple",
    continue: "Commencer avec ce brouillon",
    localOnly: "Le brouillon reste dans cet onglet. Après connexion, vous pourrez choisir de l’enregistrer comme document.",
    storageFailed: "Ce navigateur ne peut pas conserver ce brouillon. Copiez-le avant d’ouvrir l’éditeur.",
    create: "Créer un document",
    resume: "Enregistrer ce brouillon comme nouveau document ?",
    resumeFallback: "Aucun brouillon à restaurer dans cet onglet. Vous pouvez créer un document à partir du modèle d’origine.",
    examples: {
      "meeting-notes": {
        heading: "Modèle Markdown de compte rendu",
        description: "Consignez le contexte, les décisions, les responsables et les échéances dans un même compte rendu.",
        example: "# Compte rendu de lancement\n\n**Objectif** : décider si la livraison de vendredi est possible.\n\n## Décisions\n\n- Vérifier la version mobile jeudi et publier vendredi matin.\n- Reporter si les tests d’export échouent.\n\n## Actions\n\n- [ ] Camille : vérifier les exports jeudi avant 16 h.\n- [ ] Alex : préparer les notes de version vendredi avant 10 h.\n\n## Suivi\n\nConfirmer les conditions de livraison jeudi à 17 h.\n",
      },
      "weekly-review": {
        heading: "Modèle Markdown de bilan hebdomadaire",
        description: "Comparez vos résultats à vos objectifs, identifiez un obstacle et préparez des actions concrètes pour la semaine suivante.",
        example: "# Bilan de la semaine\n\n## Objectifs et résultats\n\n- Deux guides prévus, un publié et un en attente de relecture.\n\n## Leçon de la semaine\n\n- Enregistrer une démonstration avant de rédiger facilite la vérification des étapes.\n\n## Semaine prochaine\n\n- [ ] Relire le second guide mardi.\n- [ ] Observer une première utilisation et noter les difficultés.\n",
      },
      "todo-list": {
        heading: "Modèle Markdown de liste de tâches",
        description: "Classez les tâches entre aujourd’hui, cette semaine et les réponses attendues, en suivant le tout avec des cases à cocher.",
        example: "# Liste de lancement\n\n## Aujourd’hui\n\n- [x] Mettre à jour les notes de version.\n- [ ] Vérifier les tarifs sur téléphone.\n\n## Cette semaine\n\n- [ ] Publier le guide de démarrage.\n- [ ] Résumer les premiers retours.\n\n## En attente\n\n- [ ] Faire confirmer la couverture et relancer jeudi.\n",
      },
    },
  },
  ja: {
    title: "無料の Markdown テンプレート",
    description: "議事録、週次振り返り、タスクリストの記入例を用意しました。Markdown を試し書きし、プレビューやコピー、文書の作成ができます。",
    browse: "テンプレート一覧",
    trySample: "記入例を試す",
    edit: "Markdown を編集",
    preview: "プレビュー",
    copy: "Markdown をコピー",
    copied: "Markdown をコピーしました",
    copyFailed: "クリップボードを使えません。編集欄のテキストを選択してコピーしてください。",
    reset: "記入例に戻す",
    continue: "この下書きから書き始める",
    localOnly: "下書きはこのタブに保存されます。ログイン後に、文書として保存するか選べます。",
    storageFailed: "このブラウザーでは下書きを保持できません。コピーしてからエディターに貼り付けてください。",
    create: "文書を作成",
    resume: "この下書きを新しい文書として保存しますか？",
    resumeFallback: "このタブには復元できる下書きがありません。元のテンプレートで文書を作成できます。",
    examples: {
      "meeting-notes": {
        heading: "Markdown 議事録テンプレート",
        description: "会議の目的、決定事項、担当者と期限を一つの文書にまとめる Markdown の記入例です。",
        example: "# リリース会議の議事録\n\n**目的**：金曜日に公開できるか確認する。\n\n## 決定事項\n\n- 木曜日にモバイルで確認し、金曜の午前に公開する。\n- エクスポートのテストが失敗した場合は延期する。\n\n## 対応事項\n\n- [ ] 田中：木曜 16 時までにエクスポートを確認。\n- [ ] 佐藤：金曜 10 時までに更新情報を準備。\n\n## 次の確認\n\n木曜 17 時に公開条件を確認する。\n",
      },
      "weekly-review": {
        heading: "Markdown 週次振り返りテンプレート",
        description: "週初めの目標と結果を比べ、学びを整理し、翌週に確認できる行動につなげます。",
        example: "# 今週の振り返り\n\n## 目標と結果\n\n- ガイドを二本予定し、一本を公開。もう一本は確認待ち。\n\n## 学んだこと\n\n- 執筆前に操作を録画すると、手順の抜けを見つけやすい。\n\n## 来週の行動\n\n- [ ] 火曜日までに二本目を見直す。\n- [ ] 初めて使う人に手順を試してもらい、迷った箇所を記録する。\n",
      },
      "todo-list": {
        heading: "Markdown タスクリストテンプレート",
        description: "今日、今週、返事待ちに分けて、Markdown のチェックボックスで次の行動と進捗を管理します。",
        example: "# 公開チェックリスト\n\n## 今日\n\n- [x] 更新情報を修正する。\n- [ ] スマートフォンで料金を確認する。\n\n## 今週\n\n- [ ] スタートガイドを公開する。\n- [ ] 最初の利用者からの意見をまとめる。\n\n## 返事待ち\n\n- [ ] 表紙の確認を依頼し、木曜日に再確認する。\n",
      },
    },
  },
};
