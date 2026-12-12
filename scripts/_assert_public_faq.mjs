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

/** 核对实际页面的可见问答、当前语言词条与所有 JSON-LD 中的 FAQPage。 */
export function assertPublicFaq(document, entries) {
  if (!entries) {
    assert.equal(faqEntities(document).length, 0, "非目标页不应继承 FAQPage");
    return;
  }
  const items = [...document.querySelectorAll("details[open]")].filter((item) => item.querySelector("summary h2"));
  assert.deepEqual(items.map((item) => ({
    question: item.querySelector("summary h2").textContent,
    answer: item.querySelector("p")?.textContent,
  })), entries);
  assertFaqData(document, entries);
}

/** 定价页沿用 h3 + 段落的可见问答，不改成其他页面的折叠结构。 */
export function assertPricingFaq(document, entries) {
  const items = [...document.querySelectorAll("h3")].map((heading) => ({
    question: heading.textContent,
    answer: heading.nextElementSibling?.textContent,
  }));
  assert.deepEqual(items, entries);
  assertFaqData(document, entries);
}

/** /faq 把首页与定价页的问答合并成 h3 + 段落，FAQPage 与可见文本逐字一致。 */
export function assertFaqPage(document, entries) {
  const items = [...document.querySelectorAll("main h3")].map((heading) => ({
    question: heading.textContent,
    answer: heading.nextElementSibling?.textContent,
  }));
  assert.deepEqual(items, entries);
  assertFaqData(document, entries, entries.length, entries.length);
}
