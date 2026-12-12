// 四份手写译文的一致性。
//
// TS 的 Messages 接口已经保证「key 不缺」，所以这里不重复那件事。它管不到的是：
//   - 条款条数四语不一致（漏译一整条，类型完全合法）
//   - body 是空数组或空字符串（渲染出一个只有标题的条款）
//   - 联系邮箱在某一份译文里写错（法律页上的错邮箱等于没有联系方式）
//   - 某个语言把 legal 整份复制成了另一语言（漏译时最常见的偷懒）
import { readFileSync } from "node:fs";
import { publicPageMeta, SITE_TAGLINE, homeStructuredData, PUBLIC_PAGE_PATHS } from "./_i18n_bundle.mjs";
import { en } from "./_i18n_bundle.mjs";
import { zh } from "./_i18n_bundle.mjs";
import { fr } from "./_i18n_bundle.mjs";
import { ja, WECHAT_THEMES, WECHAT_THEME_GROUPS } from "./_i18n_bundle.mjs";
import { publicQuestions, PUBLIC_QUESTION_IDS } from "./_i18n_bundle.mjs";
import { publicFaq, publicFaqEntries } from "./_i18n_bundle.mjs";
import {
  publicCompare,
  PUBLIC_COMPARE_IDS,
  COMPARE_DIMENSIONS,
  COMPARE_CHECKED_AT,
} from "./_i18n_bundle.mjs";

const LOCALES = { en, zh, fr, ja };
const LEGAL_KINDS = ["privacy", "terms", "cookies"];
const CONTACT_EMAIL = "cfjwlchangji@gmail.com";

let pass = 0;
let fail = 0;

function ok(label, cond, detail) {
  if (cond) pass += 1;
  else {
    fail += 1;
    console.error(`FAIL  ${label}${detail === undefined ? "" : ` —— ${JSON.stringify(detail)}`}`);
  }
}

function eq(label, got, want) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass += 1;
  else {
    fail += 1;
    console.error(`FAIL  ${label} —— 得到 ${g}，期望 ${w}`);
  }
}

// 快照兜底只适用于 MCP 写入，不能承诺关闭历史后网页编辑仍有恢复点。
const HOME_SNAPSHOT_SCOPE = {
  en: /MCP writes[^.]*safety snapshot[^.]*full MCP history is off/,
  zh: /关闭 MCP 完整历史后，MCP 写入[^。]*安全快照/,
  fr: /historique complet MCP est désactivé, les écritures MCP[^.]*instantané de sécurité/,
  ja: /MCP の完全な履歴を無効にしても、MCP による書き込み[^。]*安全スナップショット/,
};

// 首页摘要完整保留定位、Markdown 和 MCP，四语正文均覆盖会员与发布边界。
for (const [locale, messages] of Object.entries(LOCALES)) {
  const home = messages.home;
  const meta = publicPageMeta("home", messages, locale);
  eq(`${locale} 首页标题共用定位`, meta.title, `Koinote — ${SITE_TAGLINE[locale]}`);
  eq(`${locale} 摘要无截断`, meta.description, home.subtitle);
  ok(`${locale} 摘要包含 Markdown/MCP`, /Markdown/.test(meta.description) && /MCP/.test(meta.description));
  eq(`${locale} 首页功能卡完整`, home.features.length, 6);
  ok(
    `${locale} 关闭历史后的安全快照仅承诺 MCP 写入`,
    HOME_SNAPSHOT_SCOPE[locale].test(home.features[2].desc),
    home.features[2].desc,
  );
  for (const field of ["access", "desktop"]) ok(`${locale} ${field} 非空`, home[field].trim().length > 0);
  const text = JSON.stringify(home);
  for (const format of ["Markdown", "HTML", "DOCX", "PDF", "OpenAPI", "credits"]) ok(`${locale} 首页包含 ${format}`, text.includes(format));
  ok(`${locale} 清除自定义图床承诺`, !/接你自己的图床|own image host|propre hébergeur|自分の画像ホスト/.test(text));
  const graph = homeStructuredData(messages, locale, "https://koinote.app")["@graph"];
  for (const entity of graph) {
    eq(`${locale} ${entity["@type"]} 标题一致`, entity.name, meta.title);
    eq(`${locale} ${entity["@type"]} 摘要一致`, entity.description, meta.description);
  }
}

// 主题名称和分组同样是界面文案，必须随当前语言切换，不能回退到源码里的英文名。
for (const [name, messages] of Object.entries(LOCALES)) {
  for (const theme of WECHAT_THEMES) {
    const label = messages.editor.wechatThemeNames[theme.id];
    ok(
      `${name}.editor.wechatThemeNames.${theme.id} 非空`,
      typeof label === "string" && label.trim().length > 0,
      label,
    );
  }
  for (const group of WECHAT_THEME_GROUPS) {
    const label = messages.editor.wechatThemeGroups[group];
    ok(
      `${name}.editor.wechatThemeGroups.${group} 非空`,
      typeof label === "string" && label.trim().length > 0,
      label,
    );
  }
}

// ---------- 条款条数四语必须一致 ----------
//
// 以 en 为基准。数目不等说明某个语言漏了一整条 —— 类型检查看不出来，
// 而少一条免责声明在法律页上不是小事。
for (const kind of LEGAL_KINDS) {
  const want = en.legal[kind].sections.length;
  ok(`${kind} 基准条数 > 0`, want > 0, want);
  for (const [name, messages] of Object.entries(LOCALES)) {
    eq(`${name}.legal.${kind} 条数`, messages.legal[kind].sections.length, want);
  }
}

// ---------- 每条都要有标题和正文 ----------
for (const [name, messages] of Object.entries(LOCALES)) {
  for (const kind of LEGAL_KINDS) {
    const doc = messages.legal[kind];

    ok(`${name}.${kind}.title 非空`, doc.title.trim().length > 0, doc.title);
    ok(`${name}.${kind}.summary 非空`, doc.summary.trim().length > 0, doc.summary);

    doc.sections.forEach((section, i) => {
      const at = `${name}.${kind}[${i}]`;
      ok(`${at}.title 非空`, section.title.trim().length > 0, section.title);
      ok(`${at}.body 非空数组`, Array.isArray(section.body) && section.body.length > 0, section.body);
      section.body.forEach((paragraph, j) => {
        ok(`${at}.body[${j}] 非空`, paragraph.trim().length > 0, paragraph);
      });
      // items 可选，但给了就不能是空数组或空串
      if (section.items !== undefined) {
        ok(`${at}.items 非空数组`, section.items.length > 0, section.items);
        section.items.forEach((item, j) => {
          ok(`${at}.items[${j}] 非空`, item.trim().length > 0, item);
        });
      }
    });
  }
}

// ---------- 三份文档的标题不能互相重复 ----------
//
// 复制粘贴改标题时漏改一处，页面上会出现两个「隐私政策」，而路由是对的、类型也是对的。
for (const [name, messages] of Object.entries(LOCALES)) {
  const titles = LEGAL_KINDS.map((k) => messages.legal[k].title);
  eq(`${name} 三份条款标题互不相同`, new Set(titles).size, titles.length);
}

// ---------- 联系邮箱 ----------
//
// 每份文档都必须至少出现一次联系邮箱，且不能出现别的邮箱地址。
// 末段限定为 \w+，不能是 [\w.]+ —— 后者会把句末的英文句点吃进来，
// 于是 "...gmail.com." 被当成一个不同的地址。中日文没暴露这点，它们用的是「。」
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.\w+/g;
for (const [name, messages] of Object.entries(LOCALES)) {
  for (const kind of LEGAL_KINDS) {
    const text = JSON.stringify(messages.legal[kind]);
    const found = [...new Set(text.match(EMAIL_RE) ?? [])];
    ok(`${name}.${kind} 含联系邮箱`, found.includes(CONTACT_EMAIL), found);
    eq(`${name}.${kind} 没有别的邮箱`, found.filter((e) => e !== CONTACT_EMAIL), []);
  }
}

// ---------- 漏译检测 ----------
//
// 四语的 legal 整块不能有两份完全相同：那意味着某个语言直接复制了另一个语言。
// 中文与日文都含大量汉字，但整块 JSON 完全相等只可能是复制。
const legalBlobs = Object.entries(LOCALES).map(([name, m]) => [name, JSON.stringify(m.legal)]);
for (let i = 0; i < legalBlobs.length; i += 1) {
  for (let j = i + 1; j < legalBlobs.length; j += 1) {
    const [a, blobA] = legalBlobs[i];
    const [b, blobB] = legalBlobs[j];
    ok(`${a}.legal ≠ ${b}.legal`, blobA !== blobB, `${a} 与 ${b} 完全相同`);
  }
}

// 首页与页脚复用的摘要也必须提供各自译文。
const taglines = Object.entries(LOCALES).map(([name, m]) => [name, m.home.subtitle]);
for (let i = 0; i < taglines.length; i += 1) {
  for (let j = i + 1; j < taglines.length; j += 1) {
    const [a, tA] = taglines[i];
    const [b, tB] = taglines[j];
    ok(`${a} 与 ${b} 的 tagline 不同`, tA !== tB, `${a} 与 ${b} 相同`);
  }
}

// ---------- 页脚必填项 ----------
//
// 页脚是全站唯一的条款入口，这几个 key 空了就等于那三页没人能点到。
const FOOTER_REQUIRED = [
  "brandCn",
  "product",
  "legal",
  "privacy",
  "terms",
  "cookies",
  "copyright",
  "allRightsReserved",
];
for (const [name, messages] of Object.entries(LOCALES)) {
  for (const key of FOOTER_REQUIRED) {
    ok(
      `${name}.footer.${key} 非空`,
      typeof messages.footer[key] === "string" && messages.footer[key].trim().length > 0,
      messages.footer[key],
    );
  }
  // 品牌中文名四语共用同一个词：它是名字，不该被翻译
  eq(`${name}.footer.brandCn 是「锦鲤笔记」`, messages.footer.brandCn, "锦鲤笔记");
}

// ---------- /questions 四语题数一致且无空串 ----------
//
// 题目存在独立的数据文件里，Messages 的类型保证不到它：漏译一整题、某题正文为空、
// 或某条内链指向不存在的路径，都不会让类型检查失败。
const questionIds = [...PUBLIC_QUESTION_IDS];
eq("questions 首批题数", questionIds.length, 10);
const questionLocales = { en, zh, fr, ja };
for (const [name, messages] of Object.entries(questionLocales)) {
  const copy = publicQuestions[name];
  ok(`${name}.questions 文案存在`, Boolean(copy), copy);
  if (!copy) continue;
  eq(`${name}.questions 题数与基准一致`, Object.keys(copy.items).length, questionIds.length);
  eq(`${name}.questions 标题、简介、返回链接`, [copy.title, copy.intro, copy.docs, copy.back].every((value) => value.trim().length > 0), true);
  ok(`${name}.questions 摘要非空`, copy.description.trim().length > 0, copy.description);
  const meta = publicPageMeta("questions", messages, name);
  ok(`${name}.questions meta 非空`, meta.title.trim().length > 0 && meta.description.trim().length > 0, meta);
  const questions = [];
  for (const id of questionIds) {
    const item = copy.items[id];
    ok(`${name}.${id} 存在`, Boolean(item), item);
    if (!item) continue;
    questions.push(item.question);
    ok(`${name}.${id}.question 非空`, item.question.trim().length > 0, item.question);
    ok(`${name}.${id}.question 是问句`, /[?？]\s*$/.test(item.question), item.question);
    ok(`${name}.${id}.answer 非空`, item.answer.trim().length > 0, item.answer);
    ok(`${name}.${id}.body 为 2–4 段`, Array.isArray(item.body) && item.body.length >= 2 && item.body.length <= 4, item.body);
    item.body.forEach((paragraph, index) => {
      ok(`${name}.${id}.body[${index}] 非空`, paragraph.trim().length > 0, paragraph);
    });
    ok(`${name}.${id} 至少一个内链`, item.links.length > 0, item.links);
    ok(`${name}.${id} 含 /docs 内链`, item.links.some((link) => link.path.startsWith("/docs")), item.links);
    for (const link of item.links) {
      ok(`${name}.${id} 内链路径合法`, link.path.startsWith("/") && !link.path.includes(" "), link.path);
      ok(`${name}.${id} 内链文案非空`, link.label.trim().length > 0, link.label);
    }
  }
  eq(`${name}.questions 题目互不重复`, new Set(questions).size, questionIds.length);
}
for (let i = 0; i < questionIds.length; i += 1) {
  const id = questionIds[i];
  const answers = Object.values(publicQuestions).map((copy) => copy.items[id].answer);
  ok(`${id} 四语答案非空`, answers.every((answer) => answer.trim().length > 0));
}
const questionBlobs = Object.entries(publicQuestions).map(([name, copy]) => [name, JSON.stringify(copy.items)]);
for (let i = 0; i < questionBlobs.length; i += 1) {
  for (let j = i + 1; j < questionBlobs.length; j += 1) {
    const [a, blobA] = questionBlobs[i];
    const [b, blobB] = questionBlobs[j];
    ok(`${a}.questions ≠ ${b}.questions`, blobA !== blobB, `${a} 与 ${b} 完全相同`);
  }
}

// ---------- /compare 四语子页数、维度数、来源与无空串 ----------
//
// 对比页的文案同样不在 Messages 类型里：漏译一整页、少一个维度、价格没有官网
// 出处，类型检查都不会失败，上线后就是对外事实错误。
const compareIds = [...PUBLIC_COMPARE_IDS];
const compareTargets = ["compare", ...compareIds];
eq("compare 子页数", compareIds.length, 3);
eq("compare 维度数", COMPARE_DIMENSIONS.length, 4);
const allowedCompareLinks = new Set(["/pricing", "/docs/mcp", "/download", "/docs"]);
// 竞品出处只能是对方官网或官方文档仓库；域名写错会被这里挡住。
const officialCompareHosts = {
  notion: ["www.notion.com", "developers.notion.com"],
  obsidian: ["obsidian.md"],
  logseq: ["logseq.com", "github.com"],
};
const stringsIn = (value) => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === "object") return Object.values(value).flatMap(stringsIn);
  return [];
};
for (const [name, copy] of Object.entries(publicCompare)) {
  ok(`${name}.compare 文案存在`, Boolean(copy), copy);
  if (!copy) continue;
  eq(`${name}.compare 子页数与基准一致`, Object.keys(copy.pages).length, compareIds.length);
  eq(
    `${name}.compare 索引字段非空`,
    [copy.index.title, copy.index.description, copy.index.intro, copy.index.linkLabel, copy.index.footer]
      .every((value) => value.trim().length > 0),
    true,
  );
  ok(`${name}.compare 索引日期`, copy.index.footer.includes(COMPARE_CHECKED_AT), copy.index.footer);
  eq(`${name}.compare 索引卡片数`, Object.keys(copy.index.items).length, compareIds.length);
  ok(
    `${name}.compare 索引站内链接`,
    copy.index.koinoteLinks.length >= 1 && copy.index.koinoteLinks.every((item) => allowedCompareLinks.has(item.path)),
    copy.index.koinoteLinks,
  );
  ok(`${name}.compare 无空串`, stringsIn(copy).every((value) => value.trim().length > 0));
  for (const id of compareIds) {
    const item = copy.index.items[id];
    ok(`${name}.compare.${id} 卡片`, Boolean(item) && item.name.trim().length > 0 && item.summary.trim().length > 0 && item.cta.trim().length > 0, item);
    const page = copy.pages[id];
    ok(`${name}.compare.${id} 页面存在`, Boolean(page), page);
    if (!page) continue;
    eq(`${name}.compare.${id} 维度数与基准一致`, Object.keys(page.rows).length, COMPARE_DIMENSIONS.length);
    eq(`${name}.compare.${id} 核查日期`, page.checkedAt, COMPARE_CHECKED_AT);
    ok(`${name}.compare.${id} 日期格式`, /^\d{4}-\d{2}-\d{2}$/.test(page.checkedAt), page.checkedAt);
    ok(`${name}.compare.${id} 说明含日期`, page.note.includes(COMPARE_CHECKED_AT), page.note);
    ok(
      `${name}.compare.${id} 标题、摘要与首段非空`,
      [page.title, page.description, page.intro, page.tableCaption, page.back, page.checkedLabel]
        .every((value) => value.trim().length > 0),
      page,
    );
    ok(`${name}.compare.${id} 无空串`, stringsIn(page).every((value) => value.trim().length > 0));
    for (const dimension of COMPARE_DIMENSIONS) {
      const row = page.rows[dimension];
      ok(`${name}.compare.${id}.${dimension} 行标签`, Boolean(row) && row.label.trim().length > 0, row);
      if (!row) continue;
      ok(`${name}.compare.${id}.${dimension} Koinote 文案`, row.koinote.text.trim().length > 0, row.koinote.text);
      ok(`${name}.compare.${id}.${dimension} Koinote 链接`, allowedCompareLinks.has(row.koinote.link?.path), row.koinote.link);
      ok(`${name}.compare.${id}.${dimension} Koinote 链接文案`, Boolean(row.koinote.link?.label.trim()), row.koinote.link);
      ok(`${name}.compare.${id}.${dimension} 竞品文案`, row.competitor.text.trim().length > 0, row.competitor.text);
      const source = row.competitor.source;
      ok(`${name}.compare.${id}.${dimension} 竞品来源`, Boolean(source?.label.trim() && source?.url), source);
      if (!source) continue;
      let url;
      try {
        url = new URL(source.url);
      } catch {
        ok(`${name}.compare.${id}.${dimension} 来源 URL 合法`, false, source.url);
        continue;
      }
      eq(`${name}.compare.${id}.${dimension} 来源协议`, url.protocol, "https:");
      ok(
        `${name}.compare.${id}.${dimension} 来源域名属于对方官方`,
        officialCompareHosts[id].includes(url.hostname),
        url.hostname,
      );
      if (dimension === "pricing") {
        ok(`${name}.compare.${id} 竞品定价含具体数字`, /(?:\$\s?\d|\d\s*\$)/.test(row.competitor.text), row.competitor.text);
        ok(`${name}.compare.${id} Koinote 不写死售价`, !/(?:\$\s?\d|\d\s*\$)/.test(row.koinote.text), row.koinote.text);
      }
    }
  }
}
const compareBlobs = Object.entries(publicCompare).map(([name, copy]) => [name, JSON.stringify(copy.pages)]);
for (let i = 0; i < compareBlobs.length; i += 1) {
  for (let j = i + 1; j < compareBlobs.length; j += 1) {
    const [a, blobA] = compareBlobs[i];
    const [b, blobB] = compareBlobs[j];
    ok(`${a}.compare ≠ ${b}.compare`, blobA !== blobB, `${a} 与 ${b} 完全相同`);
  }
}
// 四语 title / description 互不相同，也不与已有公开页重复。
const compareMetaKeys = new Set();
for (const [name, messages] of Object.entries(LOCALES)) {
  for (const target of compareTargets) {
    const meta = publicPageMeta(target, messages, name);
    ok(`${name}.${target} meta 非空`, Boolean(meta?.title.trim() && meta?.description.trim()), meta);
    if (!meta) continue;
    ok(`${name}.${target} title 不重复`, !compareMetaKeys.has(`title|${meta.title}`), meta.title);
    ok(`${name}.${target} description 不重复`, !compareMetaKeys.has(`description|${meta.description}`), meta.description);
    compareMetaKeys.add(`title|${meta.title}`);
    compareMetaKeys.add(`description|${meta.description}`);
  }
}
for (const [name, messages] of Object.entries(LOCALES)) {
  const existing = new Set();
  for (const target of Object.keys(PUBLIC_PAGE_PATHS)) {
    if (compareTargets.includes(target)) continue;
    const meta = publicPageMeta(target, messages, name);
    existing.add(meta.title);
    existing.add(meta.description);
  }
  for (const target of compareTargets) {
    const meta = publicPageMeta(target, messages, name);
    ok(`${name}.${target} title 不与已有页重复`, !existing.has(meta.title), meta.title);
    ok(`${name}.${target} description 不与已有页重复`, !existing.has(meta.description), meta.description);
  }
}
// 对外比较只写事实：不出现绝对化或贬损措辞。
const forbiddenCompareWords = [
  "最好", "最佳", "唯一", "完美", "替代品",
  "best ", "number one", "superior to", "better than",
  "meilleur", "meilleure", "最高", "一番", "最悪", "worst",
];
for (const [name, copy] of Object.entries(publicCompare)) {
  const text = stringsIn(copy).join("\n");
  for (const word of forbiddenCompareWords) {
    ok(`${name}.compare 不含「${word}」`, !text.includes(word));
  }
}

// ---------- /faq 四语文案与 13 条汇总 ----------
const faqFields = ["title", "description", "intro", "productGroup", "billingGroup", "viewAll"];
for (const [name, messages] of Object.entries(LOCALES)) {
  const copy = publicFaq[name];
  ok(`${name}.faq 文案存在`, Boolean(copy), copy);
  if (!copy) continue;
  for (const field of faqFields) {
    ok(`${name}.faq.${field} 非空`, typeof copy[field] === "string" && copy[field].trim().length > 0, copy[field]);
  }
  ok(`${name}.faq.title 不超过 60 字`, copy.title.length <= 60, copy.title.length);
  ok(`${name}.faq.title 不含斜杠`, !copy.title.includes("/"), copy.title);
  const meta = publicPageMeta("faq", messages, name);
  ok(`${name}.faq meta 非空`, Boolean(meta?.title.trim() && meta?.description.trim()), meta);
  const entries = publicFaqEntries(messages);
  eq(`${name}.faq 问答数`, entries.length, 13);
  eq(`${name}.faq 与首页、定价页拼接一致`, entries, [...messages.home.faqs, ...messages.pricing.faqs]);
  eq(`${name}.faq 题目互不重复`, new Set(entries.map((entry) => entry.question)).size, entries.length);
  ok(`${name}.faq 无空答案`, entries.every((entry) => entry.question.trim() && entry.answer.trim()));
}
const faqBlobs = Object.entries(publicFaq).map(([name, copy]) => [name, JSON.stringify(copy)]);
for (let i = 0; i < faqBlobs.length; i += 1) {
  for (let j = i + 1; j < faqBlobs.length; j += 1) {
    const [a, blobA] = faqBlobs[i];
    const [b, blobB] = faqBlobs[j];
    ok(`${a}.faq ≠ ${b}.faq`, blobA !== blobB, `${a} 与 ${b} 完全相同`);
  }
}

// ---------- 占位符四语必须齐全 ----------
//
// 这些串是靠 .replace("{n}", ...) 填的，漏一个占位符不会报错 —— 用户看到的是
// 字面的「{hosts}」，或者更糟：数字/主机名整个消失，提示变成一句没有信息的空话。
// TS 只知道它是 string，管不到里面有没有那对花括号。
const PLACEHOLDERS = {
  "editor.wechatMathConverted": ["{n}"],
  "editor.wechatMathFailed": ["{n}"],
  "editor.wechatMathTemporaryQuotaExceeded": ["{n}"],
  "editor.mediaImagesUnreachable": ["{n}", "{hosts}"],
  "editor.uploadingImages": ["{n}"],
};
for (const [path, tokens] of Object.entries(PLACEHOLDERS)) {
  const [group, key] = path.split(".");
  for (const [name, messages] of Object.entries(LOCALES)) {
    const value = messages[group][key];
    ok(
      `${name}.${path} 非空`,
      typeof value === "string" && value.trim().length > 0,
      value,
    );
    for (const token of tokens) {
      ok(`${name}.${path} 含 ${token}`, String(value).includes(token), value);
    }
  }
}

// Pricing copy is consumed by both Worker SSR and React. Tie the advertised
// allowances to the existing backend constants so a rule change requires review.
for (const [file, pattern] of [
  ["backend/internal/server/credits.go", /lifetimeMembershipGrantCredits\s*=\s*int64\(1_000\)/],
  ["backend/internal/server/wechat_official_publish.go", /wechatDraftSyncCredits\s*=\s*int64\(20\)/],
  ["backend/internal/server/wechat_official_publish.go", /wechatCoverGenerationCredits\s*=\s*int64\(20\)/],
  ["backend/internal/server/x.go", /xArticlePublishCredits\s*=\s*int64\(20\)/],
  ["backend/internal/server/config_snapshots.go", /configSnapshotFreeLimit\s*=\s*1\b/],
]) {
  ok(`pricing rules match ${pattern.source}`, pattern.test(readFileSync(file, "utf8")));
}
const disabledWords = { zh: "已停用", en: "disabled", fr: "désactivés", ja: "無効化" };
const renewalWords = { zh: "无自动续费", en: "no automatic renewal", fr: "sans renouvellement automatique", ja: "自動更新なし" };
const obsoleteClaims = /不消耗 credits|消費しません|no credits|n’en consomme aucun|sans consommer de credits|ne consomme aucun credit/i;
for (const [locale, messages] of Object.entries(LOCALES)) {
  const pricing = messages.pricing;
  const pricingText = JSON.stringify(pricing);
  ok(`${locale} pricing explains one-time renewal terms`, pricing.lifetimePeriod.includes(renewalWords[locale]));
  ok(`${locale} pricing retains membership credit grant`, /1[, ]000 credits/.test(pricingText));
  ok(`${locale} pricing covers three paid operations`, (pricingText.match(/20 credits/g) ?? []).length >= 3);
  for (const term of ["MCP", "Hub", "Fork", "LLM", "X Article"]) {
    ok(`${locale} pricing covers ${term}`, pricingText.includes(term));
  }
  eq(`${locale} pricing FAQ count`, pricing.faqs.length, en.pricing.faqs.length);
  eq(`${locale} lifetime feature count`, pricing.lifetimeFeatures.length, en.pricing.lifetimeFeatures.length);
  for (const [label, text] of Object.entries({
    pricing: pricing.creditsDescription,
    model: messages.agentModelSettings.description,
    channels: messages.llmChannels.description,
    oldProviderHint: messages.agentReview.byokHint,
  })) {
    ok(`${locale}.${label} explains disabled personal channels`, text.includes(disabledWords[locale]));
    ok(`${locale}.${label} removes free BYOK claim`, !obsoleteClaims.test(text));
  }
  ok(`${locale} pricing removes free BYOK claim`, !obsoleteClaims.test(pricingText));
  ok(`${locale} X draft error discloses charged credits`, messages.errors.x_article_draft_only.includes("20 credits"));
}

// Hub copy is a string map with English fallbacks, so missing translations need runtime checks.
const hubCopyKeys = [
  "repositoryOriginalDescription", "hubEyebrow", "hubIntro", "hubMetaDescription", "hubProductIntro", "hubMemberAccess",
  "hubInstallAccess", "hubFreeFeatures", "hubKoiInstallableHint", "hubCategoryUses",
  "hubUsageTitle", "hubSnapshotTitle", "hubSnapshotHelp", "hubUpdatesTitle", "hubUpdatesHelp",
  "hubLoadingTitle", "hubLoadingHelp",
  ...["design", "development", "agents", "writing", "product", "research", "media", "other"].map((category) => `hubCategoryUse_${category}`),
];
for (const [locale, messages] of Object.entries(LOCALES)) {
  for (const key of hubCopyKeys) {
    const value = messages.agentWorkspace[key];
    ok(`${locale}.${key} 非空`, typeof value === "string" && value.trim().length > 0, value);
    if (locale !== "en") ok(`${locale}.${key} 已翻译`, value !== en.agentWorkspace[key], value);
  }
}

console.log(`\ni18n: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
