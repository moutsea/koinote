import type { BrowserGrowthAction } from "../browserGrowthActions";
import type { Locale } from "./types";

export const browserGrowthActionText: Record<Locale, { title: string; hint: string; actions: Record<BrowserGrowthAction, string> }> = {
  zh: {
    title: "公开站操作",
    hint: "最多覆盖最近 30 天。按操作次数汇总，不关联账号或浏览器。升级和下载记录点击，模板保存与分享复制记录完成。",
    actions: {
      home_register: "首页点击注册",
      template_try: "开始编辑试写模板",
      template_saved: "确认并保存模板",
      pricing_upgrade: "定价页点击升级",
      mcp_setup: "从指南进入 MCP 设置",
      download_installer: "点击安装包",
      share_copy: "完成分享文档复制",
    },
  },
  en: {
    title: "Public-site actions",
    hint: "Covers up to 30 days. Counts actions without linking them to accounts or browsers. Upgrade and download count clicks. Template saves and share copies count completions.",
    actions: {
      home_register: "Home signup clicks",
      template_try: "Template edits started",
      template_saved: "Template saves completed",
      pricing_upgrade: "Pricing upgrade clicks",
      mcp_setup: "MCP setup clicks from guides",
      download_installer: "Installer clicks",
      share_copy: "Shared-document copies completed",
    },
  },
  fr: {
    title: "Actions sur le site public",
    hint: "Jusqu’à 30 jours. Les actions sont comptées sans lien avec un compte ou un navigateur. La mise à niveau et les téléchargements comptent les clics. Les modèles et les copies comptent les opérations terminées.",
    actions: {
      home_register: "Clics d’inscription depuis l’accueil",
      template_try: "Modèles en cours de modification",
      template_saved: "Modèles enregistrés",
      pricing_upgrade: "Clics de mise à niveau depuis les tarifs",
      mcp_setup: "Clics de configuration MCP depuis les guides",
      download_installer: "Clics sur les installateurs",
      share_copy: "Copies de documents partagés terminées",
    },
  },
  ja: {
    title: "公開サイトでの操作",
    hint: "直近最大 30 日間の操作数です。アカウントやブラウザーには紐づけません。アップグレードとダウンロードはクリック数、テンプレート保存と共有文書のコピーは完了数です。",
    actions: {
      home_register: "ホームから登録をクリック",
      template_try: "テンプレートの編集を開始",
      template_saved: "テンプレートの保存が完了",
      pricing_upgrade: "料金ページからアップグレードをクリック",
      mcp_setup: "ガイドから MCP の設定をクリック",
      download_installer: "インストーラーをクリック",
      share_copy: "共有文書のコピーが完了",
    },
  },
};
