import assert from "node:assert/strict";

/** 核对实际页面的可见问答、当前语言词条与所有 JSON-LD 中的 FAQPage。 */
export function assertPublicFaq(document, entries) {
  const entities = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
    const data = JSON.parse(script.textContent);
    return data["@graph"] ?? [data];
  });
  const faqs = entities.filter((entity) => entity["@type"] === "FAQPage");
  if (!entries) {
    assert.equal(faqs.length, 0, "非目标页不应继承 FAQPage");
    return;
  }
  assert.ok(entries.length >= 5 && entries.length <= 10);
  assert.equal(new Set(entries.map(({ question }) => question)).size, entries.length);
  const items = [...document.querySelectorAll("details[open]")].filter((item) => item.querySelector("summary h2"));
  assert.deepEqual(items.map((item) => ({
    question: item.querySelector("summary h2").textContent,
    answer: item.querySelector("p")?.textContent,
  })), entries);
  assert.equal(faqs.length, 1);
  assert.equal(faqs[0]["@context"], "https://schema.org");
  assert.deepEqual(faqs[0].mainEntity, entries.map(({ question, answer }) => {
    assert.match(question, /[?？]$/u);
    assert.ok(answer.trim());
    return { "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } };
  }));
}
