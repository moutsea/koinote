import type { FaqEntry, Locale, Messages } from "./i18n/types";

export type PublicFaqCopy = {
  title: string;
  description: string;
  intro: string;
  productGroup: string;
  billingGroup: string;
  /** 首页与定价页问答区末尾的入口文案 */
  viewAll: string;
};

export const publicFaq: Record<Locale, PublicFaqCopy> = {
  en: {
    title: "Frequently asked questions",
    description:
      "Answers about Koinote's product, account, membership and billing, collected from the home page and pricing page.",
    intro:
      "This page collects the questions from the home and pricing pages, grouped by product and account, membership and billing. Each answer stays identical to the page it comes from.",
    productGroup: "Product and account",
    billingGroup: "Membership and billing",
    viewAll: "See all frequently asked questions",
  },
  zh: {
    title: "常见问题",
    description: "了解 Koinote 的产品、账号、会员与计费，汇总首页和定价页的问答，答案与对应页面保持一致。",
    intro:
      "这里汇总首页与定价页的常见问题，按产品与账号、会员与计费分组；每条答案都与对应页面保持一致。",
    productGroup: "产品与账号",
    billingGroup: "会员与计费",
    viewAll: "查看全部常见问题",
  },
  fr: {
    title: "Questions fréquentes",
    description:
      "Réponses sur le produit Koinote, le compte, l’adhésion et la facturation, reprises de l’accueil et de la page des tarifs.",
    intro:
      "Cette page rassemble les questions de l’accueil et de la page des tarifs, regroupées par produit et compte, puis par adhésion et facturation. Chaque réponse reste identique à sa page d’origine.",
    productGroup: "Produit et compte",
    billingGroup: "Adhésion et facturation",
    viewAll: "Voir toutes les questions fréquentes",
  },
  ja: {
    title: "よくある質問",
    description:
      "Koinote の製品、アカウント、会員資格、料金について、ホームページと料金ページの回答をまとめました。",
    intro:
      "ホームページと料金ページの質問を、製品とアカウント、会員資格と料金の 2 つに分けてまとめました。各回答は元のページと同じ内容です。",
    productGroup: "製品とアカウント",
    billingGroup: "会員資格と料金",
    viewAll: "よくある質問をすべて見る",
  },
};

/** 汇总页问答顺序：先首页 5 条，再定价页 8 条，与可见分组一致。 */
export function publicFaqEntries(t: Messages): FaqEntry[] {
  return [...t.home.faqs, ...t.pricing.faqs];
}
