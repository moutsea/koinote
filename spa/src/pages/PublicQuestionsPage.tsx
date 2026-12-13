import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { InkClouds, PaperCard } from "../components/Ink";
import { PageContainer } from "../components/PageContainer";
import { useFaqStructuredData } from "../components/PublicFaq";
import { useI18n } from "../i18n";
import {
  PUBLIC_QUESTION_IDS,
  publicQuestionPath,
  publicQuestions,
  type PublicQuestionId,
} from "../publicQuestions";
import { keepPublicLocale } from "../seoMeta";

const LINK_CLASS = "rounded-full border px-4 py-2 text-sm font-semibold transition hover:bg-[var(--ink-wash)]";

export function PublicQuestionsPage() {
  const { locale } = useI18n();
  const copy = publicQuestions[locale];

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-14 sm:py-20">
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-5xl" style={{ color: "var(--ink-black)" }}>
            {copy.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7" style={{ color: "var(--ink-mid)" }}>
            {copy.intro}
          </p>
        </header>

        <PaperCard className="mx-auto mt-10 max-w-3xl divide-y">
          {PUBLIC_QUESTION_IDS.map((id) => (
            <Link
              key={id}
              to={publicQuestionPath(id)}
              search={keepPublicLocale}
              className="flex items-center justify-between gap-4 px-5 py-4 text-left font-semibold transition hover:bg-[var(--ink-wash)]"
              style={{ color: "var(--ink-black)" }}
            >
              <span>{copy.items[id].question}</span>
              <span aria-hidden="true" style={{ color: "var(--ink-mid)" }}>→</span>
            </Link>
          ))}
        </PaperCard>

        <p className="mt-8 text-center text-sm">
          <Link
            to="/docs"
            search={keepPublicLocale}
            className="underline decoration-cinnabar-400 underline-offset-4"
            style={{ color: "var(--ink-mid)" }}
          >
            {copy.docs}
          </Link>
        </p>
      </PageContainer>
    </div>
  );
}

function PublicQuestionPage({ id }: { id: PublicQuestionId }) {
  const { locale } = useI18n();
  const copy = publicQuestions[locale];
  const question = copy.items[id];
  const faqEntries = useMemo(
    () => [{ question: question.question, answer: question.answer }],
    [question.question, question.answer],
  );
  useFaqStructuredData(faqEntries);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <InkClouds />
      <PageContainer className="relative flex-1 py-14 sm:py-20">
        <article className="mx-auto max-w-3xl">
          <h1 className="kn-heading-cn text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--ink-black)" }}>
            {question.question}
          </h1>
          <p className="mt-5 text-lg leading-8" style={{ color: "var(--ink-strong)" }}>
            {question.answer}
          </p>
          <div className="mt-8 space-y-5 text-base leading-7" style={{ color: "var(--ink-mid)" }}>
            {question.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {question.links.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                search={keepPublicLocale}
                className={LINK_CLASS}
                style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <p className="mt-10 text-sm">
            <Link
              to="/questions"
              search={keepPublicLocale}
              className="underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-mid)" }}
            >
              {copy.back}
            </Link>
            <span aria-hidden="true" style={{ color: "var(--ink-faint)" }}> · </span>
            <Link
              to="/docs"
              search={keepPublicLocale}
              className="underline decoration-cinnabar-400 underline-offset-4"
              style={{ color: "var(--ink-mid)" }}
            >
              {copy.docs}
            </Link>
          </p>
        </article>
      </PageContainer>
    </div>
  );
}

export const ConnectMcpAgentQuestionPage = () => <PublicQuestionPage id="connect-mcp-agent" />;
export const McpSupportedClientsQuestionPage = () => <PublicQuestionPage id="mcp-supported-clients" />;
export const McpTokenPermissionsQuestionPage = () => <PublicQuestionPage id="mcp-token-permissions" />;
export const FreeVsLifetimeQuestionPage = () => <PublicQuestionPage id="free-vs-lifetime" />;
export const AiAssistantCreditsQuestionPage = () => <PublicQuestionPage id="ai-assistant-credits" />;
export const MarkdownTemplatesQuestionPage = () => <PublicQuestionPage id="markdown-templates" />;
export const ExportFormatsQuestionPage = () => <PublicQuestionPage id="export-formats" />;
export const VersionHistoryRestoreQuestionPage = () => <PublicQuestionPage id="version-history-restore" />;
export const DesktopLocalModeQuestionPage = () => <PublicQuestionPage id="desktop-local-mode" />;
export const WechatDraftPushQuestionPage = () => <PublicQuestionPage id="wechat-draft-push" />;
export const McpAiNotesQuestionPage = () => <PublicQuestionPage id="mcp-ai-notes" />;
