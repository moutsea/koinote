import { recordBrowserGrowthAction } from "../browserAnalytics";
import { useCurrentUser } from "../auth";
import { isDesktopRuntime } from "../desktop/runtime";
import { useI18n } from "../i18n";
import { authEntryHref } from "../loginRedirect";
import { mcpTokenSetupPath, type MCPGuideOrigin, type WorkflowCase } from "../publicWorkflows";

export function MCPSetupLink({ guide, className }: { guide: MCPGuideOrigin; className: string }) {
  const { t, locale } = useI18n();
  const user = useCurrentUser();
  const destination = mcpTokenSetupPath(locale, guide);

  return (
    <a href={user || isDesktopRuntime() ? destination : authEntryHref("login", locale, destination)} onClick={() => recordBrowserGrowthAction("mcp_setup")} className={className}>
      {t.mcpGuide.tokensCta}
    </a>
  );
}

export function PublicWorkflowCase({ example }: { example: WorkflowCase }) {
  return (
    <section className="space-y-3 rounded-xl border p-5 text-sm leading-7 sm:p-6" style={{ borderColor: "var(--ink-line)" }}>
      <h2 className="text-xl font-semibold">{example.title}</h2>
      <p>{example.setup}</p>
      <blockquote className="border-s-2 ps-4" style={{ borderColor: "var(--cinnabar)" }}>{example.prompt}</blockquote>
      <p>{example.result}</p>
      <p>{example.recover}</p>
    </section>
  );
}
