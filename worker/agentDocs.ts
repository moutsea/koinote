import { mcpKnowledge } from "../spa/src/i18n/mcpKnowledge";
import { MCP_CLIENTS, MCP_CONNECTIONS, MCP_ENDPOINT, MCP_TOKEN_SETUP } from "../spa/src/mcpKnowledge";

// Public agent entry files. Facts are composed from the same constants and copy
// as /docs/mcp, so client configuration cannot drift between the two surfaces.
const SITE = "https://koinote.app";

function markdownResponse(request: Request, body: string): Response {
  return new Response(request.method === "HEAD" ? null : body, {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

function fenceLanguage(label: string): string {
  if (label.endsWith(".toml")) return "toml";
  if (label.endsWith(".json")) return "json";
  return "bash";
}

function clientsMarkdown(): string {
  const copy = mcpKnowledge.en;
  return MCP_CLIENTS.map((client) => [
    `### ${client.name}`,
    "",
    copy.clientDescriptions[client.id],
    "",
    `- Guide: ${SITE}${client.path}`,
    `- Official documentation: ${client.source}`,
    "",
    ...client.blocks.flatMap((block) => [
      `\`${block.label}\``,
      "",
      `\`\`\`${fenceLanguage(block.label)}`,
      block.code,
      "```",
      "",
    ]),
    copy.clientNotes[client.id],
  ].join("\n")).join("\n\n");
}

export function agentsMarkdown(request: Request): Response {
  const copy = mcpKnowledge.en;
  const body = [
    "# Koinote for agents",
    "",
    `> ${copy.positioning}`,
    "",
    "Koinote exposes remote Model Context Protocol tools for documents, agent repositories, and configuration snapshots. Document and repository tools share one endpoint; configuration sync uses its own endpoint and temporary credential.",
    "",
    "## Endpoint and credential",
    "",
    `- Endpoint: ${MCP_ENDPOINT}`,
    "- Transport: Streamable HTTP",
    "- Credential: Bearer personal access token",
    "- Token environment variable: `KOINOTE_MCP_TOKEN`",
    `- Membership: ${copy.membership}`,
    "",
    copy.environmentHelp,
    "",
    "```bash",
    MCP_TOKEN_SETUP,
    "```",
    "",
    "## Client setup",
    "",
    copy.genericHelp,
    "",
    clientsMarkdown(),
    "",
    "## Connections",
    "",
    ...MCP_CONNECTIONS.flatMap((connection) => [
      `### ${copy.connections[connection.id].title}`,
      "",
      copy.connections[connection.id].description,
      "",
      `Connection name: \`${connection.name}\` · Endpoint: ${connection.endpoint}`,
      "",
    ]),
    "## Verify a connection",
    "",
    copy.verify,
    "",
    "## External effects and credits",
    "",
    ...copy.effects.map((effect) => `- ${effect}`),
    "",
    "## Boundaries",
    "",
    ...copy.boundaries.map((boundary) => `- ${boundary}`),
    "",
    copy.limitsSummary,
    "",
    "## Public resources",
    "",
    `- Full MCP guide: ${SITE}/docs/mcp`,
    ...MCP_CLIENTS.map((client) => `- ${client.name} setup: ${SITE}${client.path}`),
    `- Installable skill: ${SITE}/SKILL.md`,
    `- Public index: ${SITE}/llms.txt`,
    "- Membership and pricing: https://koinote.app/pricing",
    "- This file: https://koinote.app/agents.md",
    "",
  ].join("\n");
  return markdownResponse(request, body);
}

export function skillMarkdown(request: Request): Response {
  const copy = mcpKnowledge.en;
  const body = [
    "---",
    "name: koinote",
    "description: Work with Koinote Markdown documents over MCP. Use to search, read, create, edit, move, version, and trash documents in a Koinote account, or to prepare WeChat GEO summaries and drafts. Requires a Koinote document personal access token and lifetime membership.",
    "---",
    "",
    "# Koinote",
    "",
    `> ${copy.positioning}`,
    "",
    "## Connect",
    "",
    `Use the Streamable HTTP MCP endpoint ${MCP_ENDPOINT} with a Koinote document personal access token as a Bearer credential. The connection name is \`koinote\`.`,
    "",
    "1. Create a document token with the scopes the task needs. Start with `read` and widen to `write` or `publish` only when required.",
    "2. Export the token as `KOINOTE_MCP_TOKEN` for the process that runs the agent. Never write the token into a repository.",
    "3. Configure the MCP client with the endpoint and an `Authorization: Bearer` header. Codex, Claude Code, OpenCode, and OpenClaw examples are in https://koinote.app/agents.md.",
    "",
    "```bash",
    MCP_TOKEN_SETUP,
    "```",
    "",
    "## Workflow",
    "",
    "- Discover account content with `list_documents`, `search_documents`, and `list_folders`. Search matches titles and document bodies case-insensitively.",
    "- Read a document with `get_document` before editing it. Use `get_document_outline`, `get_document_context`, or `find_text_in_document` when the document is long.",
    "- Create Markdown documents with `create_document`. Update with `update_document`, `append_to_document`, or `apply_text_patch`.",
    "- Pass `expectedRevision` on updates, appends, replacements, patches, metadata changes, moves, restores, and trash operations. On a conflict, read the latest revision instead of overwriting.",
    "- Use `trash_document` for removal. Documents stay recoverable in the 30-day trash; document MCP cannot permanently delete them.",
    "- `publish` scope adds GEO summary management and `push_wechat_draft`. The `write` scope alone cannot push WeChat drafts.",
    "",
    "## Scopes",
    "",
    "- `read`: search, read, and inspect documents, folders, versions, themes, and credits.",
    "- `write`: create and edit documents and folders; generate or update WeChat GEO summaries; sync a document to a bound Feishu document.",
    "- `publish`: read content plus WeChat GEO summary management and draft delivery. Push operations may consume credits.",
    "",
    "## Limits",
    "",
    ...copy.boundaries.map((boundary) => `- ${boundary}`),
    "",
    "Document MCP and repository MCP require lifetime membership. Configuration sync uses its own temporary authorization. See https://koinote.app/pricing.",
    "",
    "## Links",
    "",
    "- Agent setup for four clients: https://koinote.app/agents.md",
    "- Full MCP guide: https://koinote.app/docs/mcp",
    "- Public index: https://koinote.app/llms.txt",
    "- This file: https://koinote.app/SKILL.md",
    "",
  ].join("\n");
  return markdownResponse(request, body);
}
