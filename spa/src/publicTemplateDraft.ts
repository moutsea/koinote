import type { PublicTemplateId } from "./publicTemplates";

export const PUBLIC_TEMPLATE_DRAFT_LIMIT = 16_000;
const DRAFT_LIFETIME_MS = 2 * 60 * 60 * 1000;
const storageKey = (id: PublicTemplateId) => `koinote_public_template_v1:${id}`;

export function storePublicTemplateDraft(id: PublicTemplateId, content: string): boolean {
  if (content.length > PUBLIC_TEMPLATE_DRAFT_LIMIT) return false;
  try {
    sessionStorage.setItem(storageKey(id), JSON.stringify({ content, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function readPublicTemplateDraft(id: PublicTemplateId): string | undefined {
  try {
    const stored = sessionStorage.getItem(storageKey(id));
    if (stored === null) return;
    const value = JSON.parse(stored);
    if (typeof value?.content === "string" && value.content.length <= PUBLIC_TEMPLATE_DRAFT_LIMIT &&
      Number.isFinite(value.savedAt) && value.savedAt <= Date.now() && Date.now() - value.savedAt <= DRAFT_LIFETIME_MS) {
      return value.content;
    }
    clearPublicTemplateDraft(id);
  } catch {
    clearPublicTemplateDraft(id);
  }
}

export function clearPublicTemplateDraft(id: PublicTemplateId) {
  try { sessionStorage.removeItem(storageKey(id)); } catch { /* Storage may be blocked. */ }
}
