import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles: [bundle] } = await build({
  entryPoints: ["spa/src/publicTemplateDraft.ts"], bundle: true, format: "esm", platform: "neutral", write: false,
});
const { storePublicTemplateDraft, readPublicTemplateDraft, clearPublicTemplateDraft, PUBLIC_TEMPLATE_DRAFT_LIMIT } =
  await import(`data:text/javascript;base64,${Buffer.from(bundle.text).toString("base64")}`);
const storage = new Map();
globalThis.sessionStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};
const key = "koinote_public_template_v1:meeting-notes";
const draft = "# Notes\n\nEdited in this tab.";
assert.equal(storePublicTemplateDraft("meeting-notes", draft), true);
assert.equal(readPublicTemplateDraft("meeting-notes"), draft);
assert.equal(readPublicTemplateDraft("weekly-review"), undefined);
assert.equal(storePublicTemplateDraft("weekly-review", ""), true);
assert.equal(readPublicTemplateDraft("weekly-review"), "");
assert.equal(storePublicTemplateDraft("meeting-notes", "a".repeat(PUBLIC_TEMPLATE_DRAFT_LIMIT + 1)), false);
assert.equal(readPublicTemplateDraft("meeting-notes"), draft);
clearPublicTemplateDraft("meeting-notes");
assert.equal(readPublicTemplateDraft("meeting-notes"), undefined);
assert.equal(readPublicTemplateDraft("weekly-review"), "");
for (const value of ["invalid json", JSON.stringify({ content: draft, savedAt: Date.now() - 7_200_001 }), JSON.stringify({ content: draft, savedAt: Date.now() + 60_000 })]) {
  storage.set(key, value);
  assert.equal(readPublicTemplateDraft("meeting-notes"), undefined);
  assert.equal(storage.has(key), false);
}
globalThis.sessionStorage = {
  getItem() { throw new Error("blocked"); },
  setItem() { throw new Error("blocked"); },
  removeItem() { throw new Error("blocked"); },
};
assert.equal(storePublicTemplateDraft("meeting-notes", draft), false);
assert.equal(readPublicTemplateDraft("meeting-notes"), undefined);
clearPublicTemplateDraft("meeting-notes");
console.log("Public template draft: isolation, clearing, expiry, size limit, empty and blocked storage passed");
