import { Link } from "@tanstack/react-router";
import { InkClouds } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { HUB_COLLECTIONS, hubCollections } from "../hubCollections";
import { templateGallery } from "../publicTemplates";
import { useI18n } from "../i18n";

export function HubCollectionsPage() {
  const { locale, t } = useI18n();
  const copy = hubCollections[locale];
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-12 sm:py-16">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-4">
            <a href={`/repositories?lang=${locale}`} className="text-sm underline">{t.agentWorkspace.publicRepositories}</a>
            <h1 className="kn-heading-cn text-3xl font-bold sm:text-4xl">{copy.title}</h1>
            <p className="leading-7" style={{ color: "var(--ink-mid)" }}>{copy.description}</p>
            <nav aria-label={copy.link} className="flex flex-wrap gap-x-5 gap-y-2 text-sm underline underline-offset-4">
              {HUB_COLLECTIONS.map(({ id }) => <a key={id} href={`#${id}`}>{copy.collections[id].title}</a>)}
            </nav>
          </header>
          {HUB_COLLECTIONS.map(({ id, workspaceId, repository }) => {
            const entry = copy.collections[id];
            return (
              <section key={id} id={id} className="scroll-mt-24 space-y-3 rounded-xl border p-5 text-sm leading-7 sm:p-6" style={{ borderColor: "var(--ink-line)" }}>
                <h2 className="text-xl font-semibold">{entry.title}</h2>
                <p>{entry.description}</p>
                <p><strong>{copy.testLabel} · </strong>{entry.task}</p>
                <p><strong>{copy.requirementsLabel} · </strong>{entry.requirements}</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
                  <a href={`/repositories/${workspaceId}?lang=${locale}`} className="break-all">{repository}</a>
                  {id === "product" && <Link to="/templates/meeting-notes" search={{ lang: locale }}>{templateGallery[locale].examples["meeting-notes"].heading}</Link>}
                </div>
              </section>
            );
          })}
        </article>
      </PageContainer>
    </div>
  );
}
