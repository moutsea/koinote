import { Link } from "@tanstack/react-router";
import { InkClouds } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { useI18n } from "../i18n";
import { publicWorkflows, WECHAT_WORKFLOW_IMAGES } from "../publicWorkflows";

export function WechatMarkdownGuidePage() {
  const { locale, t } = useI18n();
  const copy = publicWorkflows[locale].wechat;
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-14 sm:py-20">
        <article className="mx-auto max-w-4xl space-y-9">
          <header className="space-y-4">
            <Link to="/docs" search={{ lang: locale }} className="text-sm underline">{t.footer.docsCenter}</Link>
            <h1 className="kn-heading-cn text-3xl font-bold sm:text-4xl">{copy.title}</h1>
            <p className="leading-7" style={{ color: "var(--ink-mid)" }}>{copy.description}</p>
          </header>
          <ol className="space-y-5">
            {copy.steps.map((step) => (
              <li key={step.title}>
                <h2 className="text-lg font-semibold">{step.title}</h2>
                <p className="mt-1 text-sm leading-7">{step.description}</p>
              </li>
            ))}
          </ol>
          <div>
            <div className="grid items-start gap-5 sm:grid-cols-2">
              {WECHAT_WORKFLOW_IMAGES.map(({ key, src, width, height }) => (
                <figure key={key} className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--ink-line)" }}>
                  <figcaption className="px-4 py-3 text-sm font-semibold">{copy[key]}</figcaption>
                  <img src={src} alt={copy[key]} width={width} height={height} loading="lazy" decoding="async" className="h-auto w-full" />
                </figure>
              ))}
            </div>
            <p className="mt-3 text-sm leading-7" style={{ color: "var(--ink-mid)" }}>{copy.evidence}</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm font-semibold underline underline-offset-4">
            <a href={`/editor?lang=${locale}`}>{t.wechatGuide.openEditor}</a>
            <Link to="/docs/wechat-official-account" search={{ lang: locale }}>{t.wechatGuide.title}</Link>
          </div>
        </article>
      </PageContainer>
    </div>
  );
}
