import assert from "node:assert/strict";

function faqEntities(document) {
  const entities = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
    const data = JSON.parse(script.textContent);
    return data["@graph"] ?? [data];
  });
  return entities.filter((entity) => entity["@type"] === "FAQPage");
}

function assertFaqData(document, entries, min = 5, max = 10) {
  assert.ok(entries.length >= min && entries.length <= max);
  assert.equal(new Set(entries.map(({ question }) => question)).size, entries.length);
  const faqs = faqEntities(document);
  assert.equal(faqs.length, 1);
  assert.equal(faqs[0]["@context"], "https://schema.org");
  assert.deepEqual(faqs[0].mainEntity, entries.map(({ question, answer }) => {
    assert.match(question, /[?？]$/u);
    assert.ok(answer.trim());
    return { "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } };
  }));
}

function faqGroups(document) {
  return [...document.querySelectorAll("[data-public-faq]")];
}

/** FAQ 区块内的折叠条目：summary 里的标题是问题，details 内的段落是答案。 */
function faqItems(document) {
  return faqGroups(document).flatMap((group) =>
    [...group.querySelectorAll("details")].map((item) => ({
      question: item.querySelector("summary h2, summary h3")?.textContent,
      answer: item.querySelector("p")?.textContent,
      open: item.hasAttribute("open"),
    })),
  );
}

function assertVisibleFaq(document, entries) {
  assert.deepEqual(
    faqItems(document).map(({ question, answer }) => ({ question, answer })),
    entries,
  );
  for (const group of faqGroups(document)) {
    const open = [...group.querySelectorAll("details")].map((item) => item.hasAttribute("open"));
    assert.deepEqual(open, open.map((_, index) => index === 0), "每个问答列表只默认展开第一条");
  }
}

/** 核对实际页面的可见问答、当前语言词条与所有 JSON-LD 中的 FAQPage。 */
export function assertPublicFaq(document, entries) {
  if (!entries) {
    assert.equal(faqEntities(document).length, 0, "非目标页不应继承 FAQPage");
    return;
  }
  assertVisibleFaq(document, entries);
  assertFaqData(document, entries);
}

/** 定价页与其他页共用折叠列表，问题标题沿用 H3。 */
export function assertPricingFaq(document, entries) {
  assertVisibleFaq(document, entries);
  assertFaqData(document, entries);
}

/** /faq 把首页与定价页的问答分成两组折叠列表，FAQPage 与可见文本逐字一致。 */
export function assertFaqPage(document, entries) {
  assertVisibleFaq(document, entries);
  assertFaqData(document, entries, entries.length, entries.length);
}
