import type { Locale } from "./i18n/types";

export const DESKTOP_DOWNLOAD_URL = "https://koinote.app/download";
export const DESKTOP_RELEASES_URL = "https://github.com/moutsea/koinote/releases/latest";

export const DESKTOP_PACKAGES = {
  "mac-apple": { label: "macOS · Apple Silicon", filename: (version: string) => `Koinote_${version}_aarch64.dmg` },
  "mac-intel": { label: "macOS · Intel", filename: (version: string) => `Koinote_${version}_x64.dmg` },
  "windows-x64": { label: "Windows · x64", filename: (version: string) => `Koinote_${version}_x64-setup.exe` },
  checksums: { label: "SHA-256", filename: () => "SHA256SUMS.txt" },
} as const;

export function desktopDownloadHref(locale: Locale) {
  return `${DESKTOP_DOWNLOAD_URL}?lang=${locale}`;
}

export const desktopDownloadCopy = {
  zh: {
    title: "下载 Koinote 桌面客户端",
    description: "macOS 和 Windows 客户端支持离线编辑 Markdown。联网登录后可同步文档和图片，也可以直接用网页版。",
    mac: "在「关于本机」查看芯片。标注 Apple 芯片的选 Apple Silicon；标注 Intel 处理器的选 Intel。",
    windows: "适用于 x64 系统。在「设置 → 系统 → 关于」查看系统类型。",
    web: "在网页中写作",
    releases: "版本说明与全部安装包",
    verify: "打开 SHA-256 校验文件",
    installation: "安装前请核对校验值",
    signatures: "当前 macOS 安装包使用 ad-hoc 签名，未做 Apple 公证。Windows 安装包暂无平台代码签名。首次打开前请核对 SHA-256，安装说明见版本页面。",
  },
  en: {
    title: "Download Koinote for desktop",
    description: "Edit Markdown offline on macOS and Windows. Sign in when online to sync notes and images, or start in the browser.",
    mac: "Look in About This Mac. Choose Apple Silicon if it lists an Apple chip, or Intel if it lists an Intel processor.",
    windows: "For x64 systems. Check System type under Settings → System → About.",
    web: "Write in the browser",
    releases: "Release notes and all installers",
    verify: "Open SHA-256 checksums",
    installation: "Verify the installer before opening",
    signatures: "macOS packages are ad-hoc signed and have no Apple notarization. Windows installers have no platform code signature. Verify SHA-256 before opening. See the release page for installation instructions.",
  },
  fr: {
    title: "Télécharger Koinote pour ordinateur",
    description: "Éditez vos documents Markdown hors ligne sur macOS et Windows. Connectez-vous pour synchroniser les documents et images, ou utilisez le navigateur.",
    mac: "Consultez « À propos de ce Mac ». Choisissez Apple Silicon pour une puce Apple et Intel pour un processeur Intel.",
    windows: "Pour les systèmes x64. Consultez le type de système dans Paramètres → Système → Informations système.",
    web: "Écrire dans le navigateur",
    releases: "Notes de version et tous les installateurs",
    verify: "Ouvrir les sommes SHA-256",
    installation: "Vérifier l’installateur avant de l’ouvrir",
    signatures: "Les paquets macOS ont une signature ad hoc sans notarisation Apple. Les installateurs Windows n’ont pas de signature de plateforme. Vérifiez la somme SHA-256 et consultez les instructions de la version.",
  },
  ja: {
    title: "Koinote デスクトップ版をダウンロード",
    description: "macOS と Windows でオフラインの Markdown 編集ができます。オンラインでログインすると文書と画像を同期できます。ブラウザー版も利用できます。",
    mac: "「この Mac について」で確認します。Apple チップには Apple Silicon、Intel プロセッサには Intel を選びます。",
    windows: "x64 版です。「設定 → システム → バージョン情報」でシステムの種類を確認できます。",
    web: "ブラウザーで書く",
    releases: "リリースノートとすべてのインストーラー",
    verify: "SHA-256 チェックサムを開く",
    installation: "開く前にインストーラーを確認",
    signatures: "macOS パッケージはアドホック署名で、Apple の公証はありません。Windows はプラットフォームのコード署名がありません。SHA-256 を照合し、リリースページの手順をご確認ください。",
  },
} satisfies Record<Locale, Record<string, string>>;
