import { DEFAULT_FREE_STORAGE_QUOTA_BYTES, DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES } from "../spa/src/billingCore";
import { en } from "../spa/src/i18n/en";
import { mcpKnowledge } from "../spa/src/i18n/mcpKnowledge";
import { LOCALES } from "../spa/src/i18n/types";
import { MCP_CLIENTS, MCP_CONNECTIONS, MCP_TOKEN_SETUP, MCP_TOOL_GROUPS } from "../spa/src/mcpKnowledge";
import { PUBLIC_PAGE_PATHS } from "../spa/src/seoMeta";
import { PUBLIC_QUESTION_IDS, publicQuestionPath, publicQuestions } from "../spa/src/publicQuestions";
import { PUBLIC_TEMPLATE_IDS, publicTemplatePath, templateGallery } from "../spa/src/publicTemplates";
import { publicWorkflows } from "../spa/src/publicWorkflows";
import { formatBytes } from "../spa/src/storage";

// A fixed public index. Never load account data or repository-internal documents.
const SITE = "https://koinote.app";
const copy = mcpKnowledge.en;
const messages = en;
const workflows = publicWorkflows.en;
const gallery = templateGallery.en;

// Both files open with the same paragraphs, so an agent can rely on one prefix.
const shared = [
  "# Koinote",
  "",
  `> ${copy.positioning}`,
  "",
  "## Public pages",
  "",
  "- [Koinote](https://koinote.app/)",
  "- [Desktop downloads](https://koinote.app/download)",
  "- [Documentation](https://koinote.app/docs)",
  "- [Full plain-text documentation](https://koinote.app/llms-full.txt)",
  "- [Agent setup (agents.md)](https://koinote.app/agents.md)",
  "- [Installable Koinote skill (SKILL.md)](https://koinote.app/SKILL.md)",
  "- [Free Markdown templates](https://koinote.app/templates)",
  "- [Koinote questions and answers](https://koinote.app/questions)",
  "- [Frequently asked questions](https://koinote.app/faq)",
  ...PUBLIC_QUESTION_IDS.map((id) => `- [${publicQuestions.en.items[id].question}](https://koinote.app${publicQuestionPath(id)})`),
  "- [MCP knowledge base](https://koinote.app/docs/mcp)",
  ...MCP_CLIENTS.map((client) => `- [${client.name} setup](https://koinote.app${client.path})`),
  "- [Markdown formatting for WeChat](https://koinote.app/docs/wechat-markdown-formatting)",
  "- [Built-in AI assistant](https://koinote.app/docs/ai-assistant)",
  "- [Hub Skills collections](https://koinote.app/repositories/collections)",
  "- [Version history](https://koinote.app/docs/version-history)",
  "- [Membership and pricing](https://koinote.app/pricing)",
  "- [Privacy](https://koinote.app/privacy)",
  "",
  "## MCP connections",
  "",
  "Transport is Streamable HTTP with Bearer credentials.",
  ...MCP_CONNECTIONS.map((connection) => `- ${connection.name} — ${connection.endpoint}\n  ${mcpKnowledge.en.connections[connection.id].description}`),
  "",
  "## External effects and credits",
  "",
  ...mcpKnowledge.en.effects.map((text) => `- ${text}`),
];

const localeSummaries = [
  ...LOCALES.flatMap((locale) => [
    "", `## ${locale}`, "",
    mcpKnowledge[locale].positioning, "",
    mcpKnowledge[locale].membership, "",
    mcpKnowledge[locale].limitsSummary,
  ]),
  "",
];

function pageSection(title: string, path: string, description: string, bullets: string[]): string[] {
  return [
    `### ${title}`,
    "",
    `URL: ${SITE}${path}`,
    "",
    description,
    "",
    ...bullets,
    "",
  ];
}

const docsSections: string[] = [
  ...pageSection(messages.docsCenter.title, PUBLIC_PAGE_PATHS.docs, messages.docsCenter.subtitle, [
    `**${messages.docsCenter.quickStartTitle}**`,
    "",
    ...messages.docsCenter.quickStartSteps.map((step) => `- ${step.title} — ${step.desc}`),
    "",
    `**${messages.docsCenter.workflowsTitle}**`,
    "",
    ...messages.docsCenter.workflows.flatMap((workflow) => [
      `- **${workflow.title}** — ${workflow.desc}`,
      ...workflow.items.map((item) => `  - ${item}`),
    ]),
    "",
    `**${messages.docsCenter.modesTitle}** — ${messages.docsCenter.modesSubtitle}`,
    "",
    ...messages.docsCenter.modes.map((mode) => `- ${mode.title} — ${mode.desc}`),
    "",
    `**${messages.docsCenter.safetyTitle}** — ${messages.docsCenter.safetyBody}`,
  ]),
  ...pageSection(copy.title, PUBLIC_PAGE_PATHS.mcpGuide, copy.positioning, [
    copy.membership,
    "",
    `**${workflows.quickTitle}**`,
    "",
    ...workflows.quickSteps.map((step, index) => `${index + 1}. ${step}`),
    "",
    `**${copy.connectionsTitle}**`,
    "",
    ...MCP_CONNECTIONS.map((connection) => `- ${connection.name} (${connection.endpoint}) — ${copy.connections[connection.id].description}`),
    "",
    `**${copy.toolsIntro}**`,
    "",
    ...MCP_TOOL_GROUPS.map((group) => `- ${copy.kinds[group.kind]} (${group.tools.length}), scope ${group.scopes.join(" / ")}: ${group.tools.join(", ")}`),
    "",
    `**${copy.boundariesTitle}**`,
    "",
    ...copy.boundaries.map((boundary) => `- ${boundary}`),
    "",
    `**${copy.clientTitle}**`,
    "",
    ...MCP_CLIENTS.map((client) => `- ${client.name} — ${copy.clientDescriptions[client.id]} Guide: ${SITE}${client.path}`),
  ]),
  ...MCP_CLIENTS.flatMap((client) => pageSection(
    `${client.name} · ${copy.clientTitle}`,
    client.path,
    copy.clientDescriptions[client.id],
    [
      `**${copy.environmentTitle}** — ${copy.environmentHelp}`,
      "",
      "```bash",
      MCP_TOKEN_SETUP,
      "```",
      "",
      ...client.blocks.flatMap((block) => [`**${block.label}**`, "", "```", block.code, "```", ""]),
      `**${copy.verifyTitle}** — ${copy.verify}`,
      "",
      `**Notes** — ${copy.clientNotes[client.id]}`,
      "",
      `Official documentation: ${client.source}`,
    ],
  )),
  ...pageSection(messages.versionGuide.title, PUBLIC_PAGE_PATHS.versionGuide, messages.versionGuide.subtitle, [
    `**${messages.versionGuide.overviewTitle}** — ${messages.versionGuide.overviewBody}`,
    "",
    `**${messages.versionGuide.availabilityTitle}** — ${messages.versionGuide.availabilityBody}`,
    "",
    `**${messages.versionGuide.featuresTitle}**`,
    "",
    ...messages.versionGuide.features.map((feature) => `- ${feature.title} — ${feature.desc}`),
    "",
    `**${messages.versionGuide.webTitle}**`,
    "",
    ...messages.versionGuide.webSteps.map((step, index) => `${index + 1}. ${step}`),
    "",
    `**${messages.versionGuide.mcpTitle}**`,
    "",
    ...messages.versionGuide.mcpRules.map((rule) => `- ${rule}`),
    "",
    `**${messages.versionGuide.safetyTitle}** — ${messages.versionGuide.safetyBody}`,
  ]),
  ...pageSection(messages.aiGuide.title, PUBLIC_PAGE_PATHS.aiGuide, messages.aiGuide.subtitle, [
    `**${messages.aiGuide.eyebrow}**`,
    "",
    ...messages.aiGuide.checks.map((check) => `- **${check.title}** — ${check.desc}`),
  ]),
  ...pageSection(messages.aiGuide.caseOriginalTitle, PUBLIC_PAGE_PATHS.aiCase, messages.aiGuide.caseOriginalDescription, [
    `**${messages.aiGuide.caseSafetyTitle}** — ${messages.aiGuide.caseSafetyBody}`,
    "",
    `The full historical source article is published at ${SITE}${PUBLIC_PAGE_PATHS.aiCase}.`,
  ]),
  ...pageSection(workflows.wechat.title, PUBLIC_PAGE_PATHS.wechatMarkdownGuide, workflows.wechat.description, [
    ...workflows.wechat.steps.map((step, index) => `${index + 1}. **${step.title}** — ${step.description}`),
    "",
    workflows.wechat.evidence,
  ]),
  ...pageSection(messages.wechatGuide.title, PUBLIC_PAGE_PATHS.wechatGuide, messages.wechatGuide.subtitle, [
    `**${messages.wechatGuide.prerequisitesTitle}** — ${messages.wechatGuide.prerequisitesIntro}`,
    "",
    ...messages.wechatGuide.prerequisites.map((item) => `- ${item}`),
    "",
    `**${messages.wechatGuide.platformTitle}** — ${messages.wechatGuide.platformIntro}`,
    "",
    ...messages.wechatGuide.platformSteps.map((step, index) => `${index + 1}. **${step.title}** — ${step.desc}`),
    "",
    `**${messages.wechatGuide.ipTitle}** — ${messages.wechatGuide.ipBody}`,
    "",
    `**${messages.wechatGuide.koinoteTitle}** — ${messages.wechatGuide.koinoteIntro}`,
    "",
    ...messages.wechatGuide.koinoteSteps.map((step, index) => `${index + 1}. ${step}`),
    "",
    `**${messages.wechatGuide.billingTitle}** — ${messages.wechatGuide.billingBody}`,
    "",
    `**${messages.wechatGuide.troubleshootingTitle}**`,
    "",
    ...messages.wechatGuide.troubleshooting.map((item) => `- **${item.problem}** — ${item.solution}`),
    "",
    `**${messages.wechatGuide.securityTitle}** — ${messages.wechatGuide.securityBody}`,
  ]),
];

const templateSections: string[] = [
  `## ${gallery.title}`,
  "",
  gallery.description,
  "",
  ...PUBLIC_TEMPLATE_IDS.map((id) =>
    `- [${gallery.examples[id].heading}](${SITE}${publicTemplatePath(id)}) — ${gallery.examples[id].description}`),
  "",
  ...messages.pricing.lifetimeFeatures
    .filter((item) => item.includes("templates"))
    .flatMap((item) => [`Lifetime membership: ${item}`, ""]),
];

const pricingSections: string[] = [
  "## Pricing and membership",
  "",
  `URL: ${SITE}${PUBLIC_PAGE_PATHS.pricing}`,
  "",
  messages.pricing.subtitle,
  "",
  `**${messages.pricing.freeName}**`,
  "",
  `- ${messages.pricing.freeDescription}`,
  `- ${messages.pricing.freePeriod}`,
  ...messages.pricing.freeFeatures.map((item) =>
    `- ${item.replace("{storage}", formatBytes(DEFAULT_FREE_STORAGE_QUOTA_BYTES, "en"))}`),
  "",
  `**${messages.pricing.lifetimeName}**`,
  "",
  `- ${messages.pricing.lifetimePeriod}`,
  `- ${messages.pricing.lifetimeDescription}`,
  ...messages.pricing.lifetimeFeatures.map((item) =>
    `- ${item.replace("{storage}", formatBytes(DEFAULT_LIFETIME_STORAGE_QUOTA_BYTES, "en"))}`),
  `- ${messages.pricing.usageSummary}`,
  "",
  `**${messages.pricing.creditsTitle}** — ${messages.pricing.creditsDescription}`,
  "",
  messages.pricing.creditsNote,
  "",
  `**${messages.pricing.faqTitle}**`,
  "",
  ...messages.pricing.faqs.flatMap((faq) => [`**${faq.question}**`, "", faq.answer, ""]),
];

const body = [...shared, ...localeSummaries].join("\n");

const fullBody = [
  ...shared,
  "",
  "## Full documentation",
  "",
  ...docsSections,
  ...templateSections,
  ...pricingSections,
  ...localeSummaries,
].join("\n");

export function llmsTxt(request: Request): Response {
  return new Response(request.method === "HEAD" ? null : body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export function llmsFullTxt(request: Request): Response {
  return new Response(request.method === "HEAD" ? null : fullBody, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
