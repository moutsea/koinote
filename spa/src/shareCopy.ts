import type { Locale } from "./i18n/types";

export const shareCopy = {
  zh: {
    allow: "允许读者复制到自己的 Koinote",
    hint: "只有能阅读全文的已登录读者可在站内创建副本。关闭后无法再从这里创建新副本。",
    passwordUnchanged: "留空保留当前口令",
    signup: "注册后回来复制",
    unavailable: "作者已关闭复制，或分享链接已失效。",
  },
  en: {
    allow: "Allow readers to copy to their Koinote",
    hint: "Signed-in readers with full access can create a copy. Turn this off to stop new copies from this page.",
    passwordUnchanged: "Leave blank to keep the current password",
    signup: "Sign up, then copy",
    unavailable: "Copying is no longer enabled, or the share link has expired.",
  },
  fr: {
    allow: "Autoriser la copie dans Koinote",
    hint: "Les lecteurs connectés ayant accès au texte intégral peuvent créer une copie. Décochez pour arrêter les nouvelles copies depuis cette page.",
    passwordUnchanged: "Laissez vide pour conserver le mot de passe",
    signup: "Créer un compte, puis copier",
    unavailable: "La copie est désactivée ou le lien de partage a expiré.",
  },
  ja: {
    allow: "読者に Koinote へのコピーを許可する",
    hint: "全文を閲覧できるログイン済みの読者がコピーを作成できます。オフにすると、このページから新たにコピーできなくなります。",
    passwordUnchanged: "空欄の場合は現在のパスワードを維持",
    signup: "登録してからコピー",
    unavailable: "コピーの許可が取り消されたか、共有リンクが無効です。",
  },
} satisfies Record<Locale, Record<string, string>>;
