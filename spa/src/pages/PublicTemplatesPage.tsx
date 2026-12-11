import { recordBrowserGrowthAction } from "../browserAnalytics";
import { useRef, useState, type MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useCurrentUser } from "../auth";
import { PageContainer } from "../components/PageContainer";
import { useI18n } from "../i18n";
import { authEntryHref } from "../loginRedirect";
import { clearPublicTemplateDraft, PUBLIC_TEMPLATE_DRAFT_LIMIT, readPublicTemplateDraft, storePublicTemplateDraft } from "../publicTemplateDraft";
import { PUBLIC_TEMPLATE_IDS, publicTemplatePath, templateGallery, type PublicTemplateId } from "../publicTemplates";
import { keepPublicLocale } from "../seoMeta";

const PRIMARY = "inline-flex min-h-11 items-center justify-center rounded-full bg-cinnabar-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-cinnabar-500 focus-visible:outline focus-visible:outline-offset-2";
const PREVIEW_ELEMENTS = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "ul", "ol", "li", "strong", "em", "del", "hr", "input", "pre", "code", "blockquote", "table", "thead", "tbody", "tr", "th", "td"];

export function PublicTemplatesPage() {
  const { locale } = useI18n();
  const copy = templateGallery[locale];
  return (
    <PageContainer className="w-full py-10 sm:py-16">
      <h1 className="kn-heading-cn text-3xl font-bold sm:text-4xl">{copy.title}</h1>
      <p className="mt-3 max-w-2xl leading-7" style={{ color: "var(--ink-mid)" }}>{copy.description}</p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {PUBLIC_TEMPLATE_IDS.map((id) => (
          <article key={id} className="min-w-0 rounded-2xl border p-5" style={{ borderColor: "var(--ink-line)" }}>
            <h2 className="kn-heading-cn text-xl font-bold">
              <Link className="underline decoration-cinnabar-400 underline-offset-4" to={publicTemplatePath(id)} search={keepPublicLocale}>
                {copy.examples[id].heading}
              </Link>
            </h2>
            <p className="mt-3 text-sm leading-6" style={{ color: "var(--ink-mid)" }}>{copy.examples[id].description}</p>
          </article>
        ))}
      </div>
    </PageContainer>
  );
}

function PublicTemplateExample({ id }: { id: PublicTemplateId }) {
  const { locale, t } = useI18n();
  const user = useCurrentUser();
  const copy = templateGallery[locale];
  const example = copy.examples[id];
  const [draft, setDraft] = useState(() => readPublicTemplateDraft(id) ?? example.example);
  const [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState(false);
  const edited = useRef(false);
  const destination = `/editor?${new URLSearchParams({ lang: locale, create: "true", template: id })}`;
  const href = user ? destination : authEntryHref("register", locale, destination);

  function updateDraft(content: string) {
    if (!edited.current) {
      edited.current = true;
      recordBrowserGrowthAction("template_try");
    }
    setDraft(content);
    setFeedback("");
    setBlocked(false);
    storePublicTemplateDraft(id, content);
  }

  function continueWriting(event: MouseEvent<HTMLAnchorElement>) {
    if (storePublicTemplateDraft(id, draft)) return;
    event.preventDefault();
    setBlocked(true);
    setFeedback(copy.storageFailed);
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback(copy.copied);
    } catch {
      setFeedback(copy.copyFailed);
    }
  }

  return (
    <PageContainer className="w-full py-8 sm:py-12">
      <Link to="/templates" search={keepPublicLocale} className="text-sm underline underline-offset-4">{copy.browse}</Link>
      <h1 className="kn-heading-cn mt-4 text-3xl font-bold sm:text-4xl">{example.heading}</h1>
      <p className="mt-3 max-w-2xl leading-7" style={{ color: "var(--ink-mid)" }}>{example.description}</p>
      <div className="mt-6 grid min-w-0 gap-4 md:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
          {copy.edit}
          <textarea
            className="min-h-72 w-full resize-y rounded-xl border bg-transparent p-3 font-mono text-base font-normal leading-6 focus-visible:outline focus-visible:outline-offset-2 sm:text-sm"
            style={{ borderColor: "var(--ink-line)" }}
            maxLength={PUBLIC_TEMPLATE_DRAFT_LIMIT}
            spellCheck={false}
            value={draft}
            onChange={(event) => updateDraft(event.target.value)}
          />
        </label>
        <section className="min-w-0" aria-labelledby="public-template-preview">
          <h2 id="public-template-preview" className="mb-2 text-sm font-semibold">{copy.preview}</h2>
          <div className="min-h-72 overflow-x-auto break-words rounded-xl border p-4 [&_h2]:mt-4 [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:font-semibold [&_h4]:mt-4 [&_h4]:font-semibold [&_p]:my-2 [&_ul]:my-2 [&_ul]:pl-5 [&_ul]:list-disc [&_ol]:pl-5 [&_ol]:list-decimal [&_input]:mr-2" style={{ borderColor: "var(--ink-line)", background: "var(--ink-paper-soft)" }}>
            <Markdown
              skipHtml
              remarkPlugins={[remarkGfm]}
              allowedElements={PREVIEW_ELEMENTS}
              unwrapDisallowed
              components={{ h1: ({ children }) => <h3>{children}</h3>, h2: ({ children }) => <h4>{children}</h4> }}
            >{draft}</Markdown>
          </div>
        </section>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a className={PRIMARY} href={href} onClick={continueWriting}>{copy.continue}</a>
        <button type="button" className="min-h-11 rounded-full border px-3 text-sm focus-visible:outline focus-visible:outline-offset-2" onClick={() => void copyDraft()}>{copy.copy}</button>
        <button type="button" className="min-h-11 px-2 text-sm underline underline-offset-4" onClick={() => {
          clearPublicTemplateDraft(id);
          setDraft(example.example);
          setBlocked(false);
          setFeedback("");
        }}>{copy.reset}</button>
      </div>
      <p className="mt-3 text-sm" style={{ color: "var(--ink-mid)" }}>{copy.localOnly}</p>
      <p role="status" className="mt-1 text-sm">{feedback}</p>
      {blocked && <a href={user ? `/editor?lang=${locale}` : authEntryHref("register", locale, `/editor?lang=${locale}`)} className="text-sm underline underline-offset-4">{user ? t.home.ctaStart : t.home.ctaRegister}</a>}
    </PageContainer>
  );
}

export const MeetingTemplatePage = () => <PublicTemplateExample id="meeting-notes" />;
export const DailyNoteTemplatePage = () => <PublicTemplateExample id="daily-note" />;
export const WeeklyTemplatePage = () => <PublicTemplateExample id="weekly-review" />;
export const TodoTemplatePage = () => <PublicTemplateExample id="todo-list" />;
export const TableTemplatePage = () => <PublicTemplateExample id="table" />;
