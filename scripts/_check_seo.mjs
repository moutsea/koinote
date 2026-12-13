import assert from "node:assert/strict";
import { assertPricingFaq, assertPublicFaq, assertFaqPage } from "./_assert_public_faq.mjs";
import { parseHTML } from "linkedom";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DOMParser } from "linkedom";
import { build, stop } from "esbuild";
import worker from "./_seo_bundle.mjs";
import { classifyPath, SEO_GUARD_SCRIPT, SEO_GUARD_SCRIPT_HASH } from "./_seo_routes_bundle.mjs";

const copyBundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { en } from './spa/src/i18n/en';
    export { zh } from './spa/src/i18n/zh';
    export { fr } from './spa/src/i18n/fr';
    export { ja } from './spa/src/i18n/ja';
    export { syncAIAssistantStructuredData } from './spa/src/aiAssistantMeta';
    export { publicPageMeta, AGENT_DOC_LASTMOD } from './spa/src/seoMeta';
    export { REPOSITORY_CATEGORIES } from './spa/src/agentRepositoryDirectory';
    export { publicQuestions, PUBLIC_QUESTION_IDS, publicQuestionPath } from './spa/src/publicQuestions';
    export { PUBLIC_TEMPLATE_IDS, templateGallery } from './spa/src/publicTemplates';
    export { MCP_CLIENTS, MCP_CONNECTIONS, MCP_ENDPOINT, MCP_TOKEN_SETUP } from './spa/src/mcpKnowledge';
    export { mcpKnowledge } from './spa/src/i18n/mcpKnowledge';
    export { publicCompare, PUBLIC_COMPARE_IDS, COMPARE_DIMENSIONS, COMPARE_CHECKED_AT, publicComparePath } from './spa/src/publicCompare';
    export { publicFaq, publicFaqEntries } from './spa/src/publicFaq';
  ` },
  bundle: true, format: "esm", write: false,
});
const copy = await import(`data:text/javascript;base64,${Buffer.from(copyBundle.outputFiles[0].text).toString("base64")}`);
stop();

function checkDirectoryCopy(html, locale) {
  const document = new DOMParser().parseFromString(html, "text/html");
  const messages = copy[locale];
  const labels = messages.agentWorkspace;
  const meta = copy.publicPageMeta("repositories", messages, locale);
  assert.equal(document.title, meta.title);
  assert.equal(document.querySelector('meta[name="description"]').content, meta.description);
  assert.equal(document.querySelector('meta[property="og:title"]').content, meta.title);
  assert.equal(document.querySelector('meta[property="og:description"]').content, meta.description);
  for (const key of ["hubProductIntro", "hubIntro", "hubMemberAccess", "hubInstallAccess", "hubFreeFeatures", "hubSnapshotHelp", "hubUpdatesHelp", "hubLoadingHelp"]) {
    assert.ok(document.body.textContent.includes(labels[key]), `${locale} HTML contains ${key}`);
  }
  for (const category of copy.REPOSITORY_CATEGORIES) {
    assert.ok(document.body.textContent.includes(labels[`hubCategoryUse_${category}`]), `${locale} category ${category}`);
  }
  for (const path of ["/docs/mcp", "/docs/ai-assistant"]) {
    assert.ok([...document.querySelectorAll("a")].some((link) => link.getAttribute("href").startsWith(path)));
  }
  return document;
}

// 用与 spa/index.html 同形的外壳，确认注入点（title/description/root）都能命中
const shell = readFileSync(new URL("../spa/index.html", import.meta.url), "utf8");
const originalFetch = globalThis.fetch;
const assetRequests = [];
const indexNowProofFile = readdirSync(new URL("../public", import.meta.url)).find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
assert.ok(indexNowProofFile, "public/ 缺少 IndexNow 证明文件");
const indexNowProofKey = indexNowProofFile.slice(0, -4);

function env(overrides = {}) {
  return {
    BACKEND_URL: "https://backend.example",
    BACKEND_INTERNAL_TOKEN: "internal",
    IMAGE_PUBLIC_BASE: "",
    ASSETS: {
      fetch: async (request) => {
        const url = new URL(request.url);
        assetRequests.push({ path: url.pathname, ifNoneMatch: request.headers.get("if-none-match") });
        // 与真实 ASSETS 一样：ETag 命中就回 304，没有正文
        if (request.headers.get("if-none-match") === '"shell"') {
          return new Response(null, { status: 304, headers: { etag: '"shell"' } });
        }
        if (url.pathname === `/${indexNowProofFile}`) {
          return new Response(indexNowProofKey, { headers: { "content-type": "text/plain; charset=utf-8" } });
        }
        if (url.pathname === "/assets/style-M4n2K6p_.css") {
          return new Response("body{}", { headers: { "content-type": "text/css" } });
        }
        if (url.pathname.startsWith("/assets/")) {
          return new Response("console.log(1)", { headers: { "content-type": "text/javascript" } });
        }
        return new Response(shell, { headers: { "content-type": "text/html", etag: '"shell"' } });
      },
    },
    ...overrides,
  };
}

const get = (path, headers = {}) =>
  worker.fetch(new Request(`https://koinote.app${path}`, { headers }), env());

const repositories = [
  { workspaceId: 7, name: "Writer <Skill>", description: "Edits $& drafts", updatedAt: "2026-10-01T00:00:00Z" },
  // 字段类型不对的条目必须被跳过，不能让 escapeHTML / slice 抛错拖垮整页
  { workspaceId: 8, name: null, description: 3, updatedAt: 20261001 },
  { workspaceId: "9", name: "String id" },
];
let backendCalls = 0;
let homeStatsCalls = 0;
let homeStatsReply = () => Response.json({ verifiedUsers: 12345, documents: 0 });
let indexingDetail = {};
let indexingFeed = repositories;
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url ?? input);
  if (url.pathname === "/api/public/home-stats") homeStatsCalls++;
  else backendCalls++;
  const headers = new Headers(init?.headers);
  assert.equal(headers.get("x-koinote-internal-token"), "internal");
  assert.equal(init?.redirect, "manual", "带内部令牌的请求不能跟随跳转");
  assert.equal(headers.get("cookie"), null, "SEO 只读取公开仓库数据");
  assert.equal(headers.get("authorization"), null);
  if (url.pathname === "/api/public/home-stats") return homeStatsReply();
  if (url.pathname === "/api/agent/repositories/400") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (url.pathname === "/api/agent/repositories/sitemap") {
    assert.equal(url.search, "?indexable=true");
    return Response.json({ repositories: indexingFeed });
  }
  if (url.pathname === "/api/agent/repositories") {
    return Response.json({ repositories, nextCursor: null });
  }
  if (/^\/api\/agent\/repositories\/(7|117|130|168|224|530)$/.test(url.pathname)) {
    return Response.json({
      repository: { ...repositories[0], ...indexingDetail, license: "MIT", files: [{ path: "SKILL.md" }] },
    });
  }
  if (url.pathname === "/api/billing/pricing") {
    return Response.json({
      pricing: { billingEnabled: true, prices: [{ amount: 399, currency: "usd" }, { amount: 2900, currency: "cny" }], freeStorageQuotaBytes: 2 * 1024 * 1024 * 1024, lifetimeStorageQuotaBytes: 50 * 1024 * 1024 * 1024 },
    });
  }
  if (url.pathname === "/api/agent/repositories/404") {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  throw new Error(`Unexpected backend request ${url.pathname}`);
};

try {
  const clientPaths = ["codex", "claude-code", "opencode", "openclaw"].map((id) => `/docs/mcp/${id}`);
  const backendBeforeMCP = backendCalls;
  const toolNames = [
    "mcp.go", "mcp_agent_workspace_tools.go", "config_sync.go",
  ].flatMap((file) => {
    let source = readFileSync(new URL(`../backend/internal/server/${file}`, import.meta.url), "utf8");
    if (file === "mcp.go") source = source.split("func (a *App) newMCPServer")[1].split("type mcpDocumentHistorySettingsInput")[0];
    if (file === "config_sync.go") source = source.split("func (a *App) configSyncMCPHandler")[1].split("type configSyncInfo")[0];
    return [...source.matchAll(/\bName:\s*"([a-z][a-z0-9_]+)"/g)].map((match) => match[1]);
  });
  assert.equal(new Set(toolNames).size, 49);
  for (const [locale, htmlLanguage] of Object.entries({ en: "en", zh: "zh-CN", fr: "fr", ja: "ja" })) {
    const overview = await get(`/docs/mcp?lang=${locale}`);
    assert.equal(overview.status, 200);
    const overviewHTML = await overview.text();
    const overviewDOM = new DOMParser().parseFromString(overviewHTML, "text/html");
    for (const name of toolNames) assert.ok(overviewDOM.querySelector("main").textContent.includes(name), `${locale} HTML 缺少 ${name}`);
    assert.equal(overviewDOM.documentElement.lang, htmlLanguage);
    for (const term of ["OAuth", "RAG", "folderId", "expectedRevision", "180"]) assert.ok(overviewHTML.includes(term));
    for (const path of clientPaths) {
      assert.ok(overviewHTML.includes(`${path}?lang=${locale}`));
      const response = await get(`${path}?lang=${locale}`);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      const dom = new DOMParser().parseFromString(html, "text/html");
      assert.equal(dom.documentElement.lang, htmlLanguage);
      assert.ok(dom.querySelector("h1").textContent.trim());
      assert.ok(dom.querySelector("pre code").textContent.includes("export KOINOTE_MCP_TOKEN="));
      assert.match([...dom.querySelectorAll("pre code")].slice(1).map((node) => node.textContent).join("\n"), /https:\/\/koinote\.app\/mcp/);
      assert.equal(dom.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app${path}?lang=${locale}`);
      assert.equal(dom.querySelectorAll('link[rel="alternate"]').length, 5);
      assert.ok(html.includes(`/docs/mcp?lang=${locale}`));
      const setup = [...dom.querySelectorAll("main a[href]")].find((node) => node.getAttribute("href").startsWith("/login?"));
      const destination = new URL(setup.getAttribute("href"), "https://koinote.app").searchParams.get("redirectTo");
      const settings = new URL(destination, "https://koinote.app");
      assert.equal(settings.pathname, "/settings");
      assert.equal(settings.searchParams.get("mcpGuide"), path.split("/").at(-1));
      assert.equal(settings.searchParams.get("lang"), locale);
      assert.equal(settings.hash, "#mcp");

      assert.doesNotMatch(dom.querySelector("title").textContent, /Koi AI/);
      assert.doesNotMatch(html, /c29e20c7|internal-docs|MCP 知识库中心与 llms.txt 需求评审/);
      const head = await worker.fetch(new Request(`https://koinote.app${path}?lang=${locale}`, { method: "HEAD" }), env());
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");
    }
  }
  const privateFaqDocument = /65122091-d0b6-4fe7-afe1-8c19937de47d|koinote-public-faqpage|Koinote 首页与指南的检索型问答/;
  const llms = await get("/llms.txt");
  assert.equal(llms.status, 200);
  assert.match(llms.headers.get("content-type"), /^text\/plain; charset=utf-8$/i);
  assert.ok(llms.headers.get("x-content-type-options"));
  const llmsText = await llms.text();
  assert.doesNotMatch(llmsText, privateFaqDocument);
  assert.match(llmsText, /^# Koinote\n/);
  assert.ok(llmsText.includes("个人 AI 知识文档库：Markdown 写作与整理，并通过 MCP 让你的 Agent 安全检索、读取和修改文档。"));
  for (const locale of ["en", "zh", "fr", "ja"]) assert.ok(llmsText.includes(`## ${locale}\n`));
  for (const path of clientPaths) assert.ok(llmsText.includes(`https://koinote.app${path}`));
  for (const term of ["OAuth", "RAG", "180", "koinote-config-sync", "30 minutes"]) assert.ok(llmsText.includes(term));
  for (const path of ["/questions", "/faq", ...copy.PUBLIC_QUESTION_IDS.map((id) => copy.publicQuestionPath(id))]) {
    assert.ok(llmsText.includes(`https://koinote.app${path}`), `llms.txt 缺少 ${path}`);
  }
  for (const id of copy.PUBLIC_QUESTION_IDS) {
    assert.ok(llmsText.includes(copy.publicQuestions.en.items[id].question), `llms.txt 缺少 ${id} 英文题目`);
  }
  assert.ok(
    llmsText.includes(copy.publicQuestions.en.items["mcp-ai-notes"].question),
    "llms.txt 缺少 mcp-ai-notes 英文题目",
  );
  assert.ok(llmsText.includes("https://koinote.app/questions/mcp-ai-notes"), "llms.txt 缺少 mcp-ai-notes 链接");
  const agentDocPaths = ["/agents.md", "/SKILL.md"];
  for (const path of agentDocPaths) assert.ok(llmsText.includes(`https://koinote.app${path}`), `llms.txt 缺少 ${path}`);
  const backendBeforeAgentDocs = backendCalls;
  const agents = await get("/agents.md");
  assert.equal(agents.status, 200);
  assert.match(agents.headers.get("content-type"), /^text\/markdown; charset=utf-8$/i);
  assert.equal(agents.headers.get("cache-control"), "public, max-age=3600");
  const agentsText = await agents.text();
  assert.match(agentsText, /^# Koinote for agents\n/);
  for (const value of [copy.mcpKnowledge.en.positioning, copy.mcpKnowledge.en.membership, copy.MCP_ENDPOINT, copy.MCP_TOKEN_SETUP]) {
    assert.ok(agentsText.includes(value), `agents.md 缺少共享 MCP 文案：${value.slice(0, 40)}`);
  }
  for (const connection of copy.MCP_CONNECTIONS) {
    assert.ok(agentsText.includes(connection.name), `agents.md 缺少连接名 ${connection.name}`);
    assert.ok(agentsText.includes(connection.endpoint), `agents.md 缺少端点 ${connection.endpoint}`);
  }
  for (const client of copy.MCP_CLIENTS) {
    assert.ok(agentsText.includes(client.name), `agents.md 缺少客户端 ${client.name}`);
    assert.ok(agentsText.includes(`https://koinote.app${client.path}`), `agents.md 缺少指南 ${client.path}`);
    for (const block of client.blocks) {
      assert.ok(agentsText.includes(block.code), `agents.md 缺少 ${client.id} 配置：${block.label}`);
    }
  }
  for (const boundary of copy.mcpKnowledge.en.boundaries) assert.ok(agentsText.includes(boundary), "agents.md 缺少边界说明");
  for (const term of ["OAuth", "RAG", "expectedRevision", "180"]) assert.ok(agentsText.includes(term), `agents.md 缺少 ${term}`);
  assert.doesNotMatch(agentsText, /internal-docs|5f5d5cf0|c29e20c7|knt_mcp_[A-Za-z0-9]{8,}/);

  const skill = await get("/SKILL.md");
  assert.equal(skill.status, 200);
  assert.match(skill.headers.get("content-type"), /^text\/markdown; charset=utf-8$/i);
  assert.equal(skill.headers.get("cache-control"), "public, max-age=3600");
  const skillText = await skill.text();
  assert.match(skillText, /^---\nname: koinote\ndescription: [^\n]+\n---\n/);
  for (const value of [copy.mcpKnowledge.en.positioning, copy.MCP_ENDPOINT, copy.MCP_TOKEN_SETUP]) {
    assert.ok(skillText.includes(value), `SKILL.md 缺少共享 MCP 文案：${value.slice(0, 40)}`);
  }
  for (const term of ["list_documents", "get_document", "update_document", "trash_document", "expectedRevision", "https://koinote.app/agents.md"]) {
    assert.ok(skillText.includes(term), `SKILL.md 缺少 ${term}`);
  }
  assert.doesNotMatch(skillText, /internal-docs|5f5d5cf0|c29e20c7|knt_mcp_[A-Za-z0-9]{8,}/);

  for (const [path, response, body] of [["/agents.md", agents, agentsText], ["/SKILL.md", skill, skillText]]) {
    const head = await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), response.headers.get("content-type"));
    assert.equal(await head.text(), "");
    const independent = await worker.fetch(
      new Request(`https://koinote.app${path}`),
      env({ ASSETS: { fetch() { throw new Error(`${path} must not need assets`); } } }),
    );
    assert.equal(await independent.text(), body, `${path} 不应依赖 SPA 资源`);
  }
  const homeHTML = await (await get("/")).text();
  for (const path of agentDocPaths) assert.ok(homeHTML.includes(`href="${path}"`), `首页缺少 ${path} 入口`);
  assert.equal(backendCalls, backendBeforeAgentDocs, "公开 Agent 文档不得读取账号数据或依赖后端");
  const questionIndexMeta = copy.publicPageMeta("questions", copy.en, "en");
  assert.match(questionIndexMeta.title, /questions and answers/);
  assert.ok(questionIndexMeta.description.length <= 160);
  assert.doesNotMatch(llmsText, /<html|c29e20c7|internal-docs|koinote-hub-directory-indexing|b1028d18|koinote-faq-page|3ff8173b/);
  const llmsHead = await worker.fetch(new Request("https://koinote.app/llms.txt", { method: "HEAD" }), env());
  assert.equal(llmsHead.status, 200);
  assert.equal(llmsHead.headers.get("content-type"), llms.headers.get("content-type"));
  assert.equal(await llmsHead.text(), "");
  const independent = await worker.fetch(new Request("https://koinote.app/llms.txt"), env({ ASSETS: { fetch() { throw new Error("llms must not need assets"); } } }));
  assert.equal(await independent.text(), llmsText);
  assert.equal(backendCalls, backendBeforeMCP, "公开 MCP 文档不得读取账号数据或依赖后端");
  const previewLlms = await worker.fetch(new Request("https://koinote.example.workers.dev/llms.txt"), env());
  assert.equal(previewLlms.headers.get("x-robots-tag"), "noindex");
  const previewFull = await worker.fetch(new Request("https://koinote.example.workers.dev/llms-full.txt"), env());
  assert.equal(previewFull.headers.get("x-robots-tag"), "noindex");

  const backendBeforeFull = backendCalls;
  const full = await get("/llms-full.txt");
  assert.equal(full.status, 200);
  assert.match(full.headers.get("content-type"), /^text\/plain; charset=utf-8$/i);
  assert.equal(full.headers.get("cache-control"), "public, max-age=3600");
  assert.ok(full.headers.get("x-content-type-options"));
  const fullText = await full.text();
  assert.match(fullText, /^# Koinote\n/);
  assert.ok(llmsText.includes("https://koinote.app/llms-full.txt"), "llms.txt 缺少 llms-full.txt 链接");
  const sharedOpening = llmsText.slice(0, llmsText.indexOf("## en"));
  assert.ok(sharedOpening.length > 0, "llms.txt 缺少四语摘要");
  assert.ok(fullText.startsWith(sharedOpening), "llms-full.txt 开头必须与 llms.txt 共用段落逐字相同");
  assert.ok(
    fullText.split("\n").length >= llmsText.split("\n").length * 3,
    `llms-full.txt 行数不足 llms.txt 的 3 倍：${fullText.split("\n").length} < ${llmsText.split("\n").length * 3}`,
  );
  const docsPaths = ["/docs", "/docs/mcp", "/docs/mcp/codex", "/docs/mcp/claude-code", "/docs/mcp/opencode", "/docs/mcp/openclaw", "/docs/version-history", "/docs/ai-assistant", "/docs/ai-assistant/case", "/docs/wechat-markdown-formatting", "/docs/wechat-official-account"];
  for (const path of docsPaths) {
    assert.ok(fullText.includes(`https://koinote.app${path}`), `llms-full.txt 缺少 ${path}`);
    const page = await get(`${path}?lang=en`);
    assert.equal(page.status, 200, path);
    const h1 = new DOMParser().parseFromString(await page.text(), "text/html").querySelector("h1").textContent.trim();
    assert.ok(fullText.includes(h1), `llms-full.txt 缺少 ${path} 的英文 h1：${h1}`);
  }
  for (const id of copy.PUBLIC_TEMPLATE_IDS) {
    assert.ok(fullText.includes(`https://koinote.app/templates/${id}`), `llms-full.txt 缺少模板 ${id}`);
  }
  assert.ok(fullText.includes("https://koinote.app/pricing"), "llms-full.txt 缺少 /pricing");
  assert.ok(fullText.includes("https://koinote.app/faq"), "llms-full.txt 缺少 /faq");
  for (const term of ["list_documents", "create_document", "push_wechat_draft", "1,000 credits", "500 MB", "10 GB"]) {
    assert.ok(fullText.includes(term), `llms-full.txt 缺少 ${term}`);
  }
  assert.doesNotMatch(fullText, privateFaqDocument);
  assert.doesNotMatch(fullText, /<html|internal-docs|3a310bff|c29e20c7|5f2448cd|b1028d18|koinote-hub-directory-indexing|koinote-faq-page|3ff8173b/);
  assert.doesNotMatch(fullText, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, "llms-full.txt 不得包含邮箱");
  assert.doesNotMatch(fullText, /[$¥€]\s?\d/, "llms-full.txt 不得出现价格金额");
  const fullHead = await worker.fetch(new Request("https://koinote.app/llms-full.txt", { method: "HEAD" }), env());
  assert.equal(fullHead.status, 200);
  assert.equal(fullHead.headers.get("content-type"), full.headers.get("content-type"));
  assert.equal(await fullHead.text(), "");
  const independentFull = await worker.fetch(
    new Request("https://koinote.app/llms-full.txt"),
    env({ ASSETS: { fetch() { throw new Error("llms-full must not need assets"); } } }),
  );
  assert.equal(await independentFull.text(), fullText);
  assert.equal(backendCalls, backendBeforeFull, "llms-full.txt 不得读取账号数据或依赖后端");
  for (const path of ["/internal-docs/koinote-public-faqpage.md", "/internal-docs/koinote-hub-directory-indexing.md", "/internal-docs/mcp-knowledge-center-llms.md", "/docs/mcp-knowledge-center-llms", "/internal-docs/cloudflare-web-analytics-ai-sources.md", "/internal-docs/browser-traffic-report.sql", "/internal-docs/koinote-agents-md-skill.md", "/internal-docs/koinote-compare-pages.md", "/internal-docs/koinote-faq-page.md", "/internal-docs/koinote-pricing-header-nav.md"]) {
    const privatePage = await get(path);
    assert.equal(privatePage.status, 404);
    const body = await privatePage.text();
    assert.doesNotMatch(body, privateFaqDocument);
    assert.doesNotMatch(body, /b1028d18|koinote-hub-directory-indexing|c29e20c7|A1–A9|MCP 知识库中心与 llms.txt 需求评审|5f2448cd|browser-traffic-report|Cloudflare Web Analytics 与 AI 来源渠道需求|koinote-compare-pages|4b78132c-af9a-4ad7-9479-c25f30e85e96|koinote-faq-page|3ff8173b-fac4-4a95-bfd3-6ea722a671f4|koinote-pricing-header-nav|3fd16497-048f-4f2b-8e2a-4775f798f9de/);
  }
  const publicBackendMock = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.equal(new URL(input.url ?? input).pathname, "/api/docs");
    return Response.json({ error: "not_found" }, { status: 404 });
  };
  const docsAPI = await get("/api/docs");
  assert.equal(docsAPI.status, 404);
  assert.doesNotMatch(await docsAPI.text(), /c29e20c7|internal-docs|bb994c21|ai-assistant-public-naming-and-guide|5f2448cd|browser-traffic-report|koinote-compare-pages|4b78132c-af9a-4ad7-9479-c25f30e85e96|koinote-faq-page|3ff8173b-fac4-4a95-bfd3-6ea722a671f4/);
  globalThis.fetch = publicBackendMock;
  // robots.txt / sitemap.xml 不能再落到 SPA 外壳
  const robots = await get("/robots.txt");
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get("content-type"), /text\/plain/);
  const robotsText = await robots.text();
  // 正式域三组：搜索/答案引擎放行，训练爬虫整站禁止，其余沿用站点现有规则。
  const robotsGroups = robotsText
    .split(/\n\s*\n/)
    .map((block) => block.trim().split("\n").map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.some((line) => /^user-agent:/i.test(line)));
  const robotRulesFor = (agent) => {
    const group = robotsGroups.find((lines) =>
      lines.some((line) => line.toLowerCase() === `user-agent: ${agent.toLowerCase()}`),
    );
    assert.ok(group, `robots.txt 缺少 ${agent} 分组`);
    return group.filter((line) => !/^user-agent:/i.test(line));
  };
  for (const agent of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Bingbot", "Googlebot"]) {
    assert.deepEqual(robotRulesFor(agent), ["Disallow: /mcp$"], `${agent} 组只保留 /mcp 规则`);
  }
  for (const agent of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "Amazonbot", "Meta-ExternalAgent", "cohere-ai", "Diffbot"]) {
    assert.deepEqual(robotRulesFor(agent), ["Disallow: /"], `${agent} 组禁止训练抓取`);
  }
  assert.deepEqual(robotRulesFor("*"), ["Disallow: /mcp$"], "* 组不能整站禁止");
  assert.match(robotsText, /Sitemap: https:\/\/koinote\.app\/sitemap\.xml/);
  // Google 渲染页面时遵守 robots.txt：挡了 /api/ 仓库页和价格页的数据就加载不出来
  assert.doesNotMatch(robotsText, /Disallow: \/api/);
  assert.match(robotsText, /^Disallow: \/mcp\$$/m, "只挡 /mcp 本身，不能连带 /mcp/activity");
  const previewRobots = await (await worker.fetch(new Request("https://koinote.example.workers.dev/robots.txt"), env())).text();
  assert.match(previewRobots, /^Disallow: \/$/m, "workers.dev 预览地址整站不收录");
  const previewPage = await worker.fetch(new Request("https://koinote.example.workers.dev/pricing"), env());
  assert.equal(previewPage.headers.get("x-robots-tag"), "noindex");
  assert.doesNotMatch(robotsText, /Disallow: \/editor/, "应用页靠 noindex，不能被 Disallow 挡住");

  // IndexNow 证明文件必须原样转发给 ASSETS，不能被 SPA 外壳接管。
  const proof = await get(`/${indexNowProofFile}`);
  assert.equal(proof.status, 200);
  assert.equal(await proof.text(), indexNowProofKey);
  assert.ok(
    assetRequests.some((request) => request.path === `/${indexNowProofFile}`),
    "证明文件路径必须交给 ASSETS",
  );

  const beforeSitemap = backendCalls;
  const sitemap = await get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get("content-type"), /application\/xml/);
  assert.equal(sitemap.headers.get("cache-control"), "no-store");
  const sitemapXml = await sitemap.text();
  const publicPaths = [
    "/", "/pricing", "/download", "/docs", "/docs/mcp", "/docs/version-history", "/docs/ai-assistant",
    "/docs/ai-assistant/case", "/docs/wechat-official-account", "/docs/wechat-markdown-formatting", "/changelog",
    "/privacy", "/terms", "/cookies", "/repositories", "/repositories/collections",
    "/docs/mcp/codex", "/docs/mcp/claude-code", "/docs/mcp/opencode", "/docs/mcp/openclaw",
    "/templates", "/templates/meeting-notes", "/templates/daily-note", "/templates/weekly-review",
    "/templates/todo-list", "/templates/table",
    "/questions", ...copy.PUBLIC_QUESTION_IDS.map((id) => copy.publicQuestionPath(id)),
    "/faq",
    "/compare", ...copy.PUBLIC_COMPARE_IDS.map((id) => copy.publicComparePath(id)),
  ];
  const languages = { zh: "zh-CN", en: "en", fr: "fr", ja: "ja" };
  for (const [locale, language] of Object.entries(languages)) {
    const gallery = await get(`/templates?lang=${locale}`);
    const index = parseHTML(await gallery.text()).document;
    assert.equal(gallery.status, 200);
    assert.equal(index.documentElement.lang, language);
    for (const id of copy.PUBLIC_TEMPLATE_IDS) {
      const path = `/templates/${id}?lang=${locale}`;
      const example = copy.templateGallery[locale].examples[id];
      assert.ok(index.querySelector(`main a[href="${path}"]`), `${locale} 列表页缺少 ${path}`);
      const response = await get(path);
      assert.equal(response.status, 200, path);
      const document = parseHTML(await response.text()).document;
      assert.equal(document.querySelector("main h1").textContent, example.heading, `${locale} ${path} 标题`);
      assert.ok(document.querySelector("main").textContent.includes(example.description), `${locale} ${path} 描述`);
      assert.ok(document.querySelector("main pre").textContent.includes(example.example.trim()), `${locale} ${path} 示例`);
      assert.equal(document.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app${path}`);
      assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 5);
      const head = await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
      assert.equal(head.status, 200, `${path} HEAD`);
      assert.equal(await head.text(), "");
    }
  }
  assert.equal(copy.PUBLIC_TEMPLATE_IDS.length, 5);
  for (const path of ["/templates/not-published", "/templates/okr", "/templates/daily-report"]) {
    assert.equal((await get(path)).status, 404, path);
  }

  const faqEntitiesIn = (document) =>
    [...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((script) => {
        const data = JSON.parse(script.textContent);
        return data["@graph"] ?? [data];
      })
      .filter((entity) => entity["@type"] === "FAQPage");
  assert.equal(copy.PUBLIC_QUESTION_IDS.length, 11);
  const mcpNotesPath = copy.publicQuestionPath("mcp-ai-notes");
  for (const locale of [null, ...Object.keys(languages)]) {
    const suffix = locale ? `?lang=${locale}` : "";
    const item = copy.publicQuestions[locale ?? "en"].items["mcp-ai-notes"];
    const response = await get(`${mcpNotesPath}${suffix}`);
    assert.equal(response.status, 200, `${mcpNotesPath}${suffix}`);
    const document = parseHTML(await response.text()).document;
    assert.equal(document.querySelector("h1").textContent, item.question, `${mcpNotesPath}${suffix} 标题`);
    assert.ok(document.querySelector("main").textContent.includes("https://koinote.app/mcp"), `${mcpNotesPath}${suffix} 缺少 MCP 端点`);
    assert.ok(document.querySelector("main").textContent.includes(item.answer), `${mcpNotesPath}${suffix} 缺少答案正文`);
    const clientCopy = [...document.querySelectorAll("main p")]
      .find((paragraph) => paragraph.textContent.includes("mcp.json"))?.textContent ?? "";
    assert.doesNotMatch(clientCopy, /\bCursor\b/, `${mcpNotesPath}${suffix} 仍使用旧产品名`);
    assert.match(clientCopy, /Grok Build.*Agents Window/, `${mcpNotesPath}${suffix} 缺少适用的产品和界面`);
    assert.ok(
      clientCopy.includes("https://docs.grok.com/build/agents-window/mcp"),
      `${mcpNotesPath}${suffix} 缺少官方 MCP 指南地址`,
    );
    for (const path of ["/compare/notion", "/compare/obsidian"]) {
      assert.ok(
        document.querySelector(`main a[href="${path}${suffix}"]`),
        `${mcpNotesPath}${suffix} 缺少 ${path} 内链`,
      );
    }
    const faqs = faqEntitiesIn(document);
    assert.equal(faqs.length, 1, `${mcpNotesPath}${suffix} 应恰有一个 FAQPage`);
    assert.deepEqual(faqs[0].mainEntity, [{
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    }]);
  }
  for (const url of [
    mcpNotesPath,
    ...Object.keys(languages).map((locale) => `${mcpNotesPath}?lang=${locale}`),
  ]) {
    assert.ok(sitemapXml.includes(`<loc>https://koinote.app${url}</loc>`), `sitemap 缺少 ${url}`);
  }
  for (const [locale, language] of Object.entries(languages)) {
    const questions = copy.publicQuestions[locale];
    const indexResponse = await get(`/questions?lang=${locale}`);
    assert.equal(indexResponse.status, 200);
    const index = parseHTML(await indexResponse.text()).document;
    assert.equal(index.documentElement.lang, language);
    assert.equal(index.querySelector("h1").textContent, questions.title);
    assert.equal(faqEntitiesIn(index).length, 0, "索引页不放 FAQPage");
    for (const id of copy.PUBLIC_QUESTION_IDS) {
      const path = `/questions/${id}?lang=${locale}`;
      assert.ok(index.querySelector(`main a[href="${path}"]`), `${locale} 索引页缺少 ${path}`);
      assert.ok(index.body.textContent.includes(questions.items[id].question));
    }

    for (const id of copy.PUBLIC_QUESTION_IDS) {
      const item = questions.items[id];
      const path = `/questions/${id}?lang=${locale}`;
      const response = await get(path);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      assert.doesNotMatch(html, /internal-docs|koinote-geo-questions|160c7af7/);
      const document = parseHTML(html).document;
      assert.equal(document.documentElement.lang, language);
      assert.equal(document.querySelector("h1").textContent, item.question);
      assert.ok(document.querySelector("main").textContent.includes(item.answer));
      for (const paragraph of item.body) assert.ok(document.querySelector("main").textContent.includes(paragraph));
      assert.equal(document.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app${path}`);
      assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 5);
      assert.equal(document.querySelectorAll("h1").length, 1);
      const faqs = faqEntitiesIn(document);
      assert.equal(faqs.length, 1, `${path} 应恰有一个 FAQPage`);
      assert.equal(faqs[0]["@context"], "https://schema.org");
      assert.deepEqual(faqs[0].mainEntity, [{
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      }]);
      assert.doesNotMatch(faqs[0].mainEntity[0].acceptedAnswer.text, /<[^>]+>|internal-docs/);
      const mainLinks = [...document.querySelectorAll("main a[href]")];
      const docsLinks = mainLinks.filter((node) => node.getAttribute("href").startsWith("/docs"));
      assert.ok(docsLinks.length >= 1, `${path} 至少有一个 /docs 内链`);
      for (const node of docsLinks) assert.ok(node.getAttribute("href").includes(`lang=${locale}`));
      assert.ok(mainLinks.some((node) => node.getAttribute("href") === `/questions?lang=${locale}`));
      for (const [otherLocale, otherCopy] of Object.entries(copy.publicQuestions)) {
        if (otherLocale === locale) continue;
        for (const other of Object.values(otherCopy.items)) {
          assert.ok(!document.body.textContent.includes(other.question), `${path} 混入了 ${otherLocale} 题目`);
        }
      }
      const head = await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");
    }
  }
  const defaultQuestions = { en: copy.publicQuestions.en };
  const defaultIndex = await get("/questions");
  assert.equal(defaultIndex.status, 200);
  const defaultIndexDocument = parseHTML(await defaultIndex.text()).document;
  assert.equal(faqEntitiesIn(defaultIndexDocument).length, 0);
  for (const id of copy.PUBLIC_QUESTION_IDS) {
    assert.ok(defaultIndexDocument.querySelector(`main a[href="/questions/${id}"]`), `默认索引页缺少 ${id}`);
  }
  for (const id of copy.PUBLIC_QUESTION_IDS) {
    const item = defaultQuestions.en.items[id];
    const path = `/questions/${id}`;
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const document = parseHTML(await response.text()).document;
    assert.equal(document.documentElement.lang, "en");
    assert.equal(document.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app${path}`);
    assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 5);
    const faqs = faqEntitiesIn(document);
    assert.equal(faqs.length, 1, `${path} 默认入口应恰有一个 FAQPage`);
    assert.deepEqual(faqs[0].mainEntity, [{
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    }]);
  }
  for (const path of ["/questions/not-published", "/questions/connect-mcp-agent/extra", "/Questions/Not-Published"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request(`https://koinote.app${path}`, { method }), env());
      assert.equal(response.status, 404, path);
      const html = await response.text();
      if (method === "HEAD") assert.equal(html, "");
      else {
        assert.doesNotMatch(html, /rel="canonical"/);
        assert.match(html, /data-page-not-found/);
      }
    }
  }
  const normalizedQuestion = await get("/Questions/Connect-MCP-Agent/?lang=fr");
  assert.equal(normalizedQuestion.status, 301);
  assert.equal(normalizedQuestion.headers.get("location"), "https://koinote.app/questions/connect-mcp-agent?lang=fr");
  for (const locale of Object.keys(languages)) {
    const docsResponse = await get(`/docs?lang=${locale}`);
    const docsDocument = parseHTML(await docsResponse.text()).document;
    assert.ok(
      [...docsDocument.querySelectorAll("main a[href]")].some((node) => node.getAttribute("href") === `/questions?lang=${locale}`),
      `${locale} 文档中心缺少 /questions 入口`,
    );
  }

  // /compare：索引与三个子页。竞品的每个价格单元格都要有可见的官网来源和核查日期，
  // Koinote 一侧只给站内链接，不写死售价。
  assert.equal(copy.PUBLIC_COMPARE_IDS.length, 3);
  assert.equal(copy.COMPARE_DIMENSIONS.length, 4);
  for (const [locale, language] of Object.entries(languages)) {
    const compare = copy.publicCompare[locale];
    const indexResponse = await get(`/compare?lang=${locale}`);
    assert.equal(indexResponse.status, 200);
    const indexHtml = await indexResponse.text();
    assert.doesNotMatch(indexHtml, /internal-docs|koinote-compare-pages/);
    const index = parseHTML(indexHtml).document;
    assert.equal(index.documentElement.lang, language);
    assert.equal(index.querySelector("h1").textContent, compare.index.title);
    assert.equal(index.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app/compare?lang=${locale}`);
    assert.equal(index.querySelectorAll('link[rel="alternate"][hreflang]').length, 5);
    assert.equal(faqEntitiesIn(index).length, 0, "对比索引不放 FAQPage");
    assert.ok(index.body.textContent.includes(compare.index.footer));
    assert.ok(index.body.textContent.includes(copy.COMPARE_CHECKED_AT));
    for (const id of copy.PUBLIC_COMPARE_IDS) {
      const path = `${copy.publicComparePath(id)}?lang=${locale}`;
      assert.ok(index.querySelector(`main a[href="${path}"]`), `${locale} 对比索引缺少 ${path}`);
      assert.ok(index.body.textContent.includes(compare.index.items[id].summary), `${locale} 索引缺少 ${id} 摘要`);
    }

    for (const id of copy.PUBLIC_COMPARE_IDS) {
      const page = compare.pages[id];
      const path = `${copy.publicComparePath(id)}?lang=${locale}`;
      const response = await get(path);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      assert.doesNotMatch(html, /internal-docs|koinote-compare-pages/);
      const document = parseHTML(html).document;
      assert.equal(document.documentElement.lang, language);
      assert.equal(document.querySelector("h1").textContent, page.title);
      assert.ok(document.querySelector("main").textContent.includes(page.intro));
      assert.ok(document.querySelector("main").textContent.includes(page.note));
      assert.equal(document.querySelector('link[rel="canonical"]').getAttribute("href"), `https://koinote.app${path}`);
      assert.equal(document.querySelectorAll('link[rel="alternate"][hreflang]').length, 5);
      assert.equal(faqEntitiesIn(document).length, 0, `${path} 不放 FAQPage`);
      assert.doesNotMatch(html, /"@type":"(?:Product|Offer|Review)"/, `${path} 不放商品、报价或评分数据`);
      for (const item of compare.index.koinoteLinks) {
        assert.ok(document.querySelector(`main a[href="${item.path}?lang=${locale}"]`), `${path} 缺少站内链接 ${item.path}`);
      }
      assert.ok(document.querySelector(`main a[href="/compare?lang=${locale}"]`), `${path} 缺少返回索引链接`);

      const table = document.querySelector("main table");
      assert.ok(table, `${path} 需要对比表`);
      assert.equal(table.querySelector("caption").textContent, page.tableCaption);
      assert.equal(table.querySelectorAll("thead th").length, 3);
      const rows = [...table.querySelectorAll("tbody tr")];
      assert.equal(rows.length, 4, `${path} 需要四个维度`);
      copy.COMPARE_DIMENSIONS.forEach((dimension, rowIndex) => {
        const row = page.rows[dimension];
        const rowElement = rows[rowIndex];
        assert.equal(rowElement.querySelector('th[scope="row"]').textContent, row.label);
        const [koinoteCell, competitorCell] = rowElement.querySelectorAll("td");
        assert.ok(koinoteCell.textContent.includes(row.koinote.text), `${path} ${dimension} Koinote 正文`);
        const koinoteLink = koinoteCell.querySelector("a");
        assert.equal(koinoteLink?.getAttribute("href"), `${row.koinote.link.path}?lang=${locale}`, `${path} ${dimension} Koinote 链接`);
        assert.equal(koinoteLink?.textContent, row.koinote.link.label);

        assert.ok(competitorCell.textContent.includes(row.competitor.text), `${path} ${dimension} 竞品正文`);
        const source = competitorCell.querySelector("a");
        assert.equal(source?.getAttribute("href"), row.competitor.source.url, `${path} ${dimension} 官网来源`);
        assert.equal(source?.textContent, row.competitor.source.label);
        const rel = (source?.getAttribute("rel") ?? "").split(/\s+/);
        assert.ok(rel.includes("nofollow") && rel.includes("noopener"), `${path} ${dimension} 来源链接 rel`);
        assert.ok(
          competitorCell.textContent.includes(`${page.checkedLabel} ${copy.COMPARE_CHECKED_AT}`),
          `${path} ${dimension} 缺少核查日期`,
        );
        if (dimension === "pricing") {
          assert.match(competitorCell.textContent, /(?:\$\s?\d|\d\s*\$)/, `${path} 竞品定价需要具体价格`);
          assert.doesNotMatch(koinoteCell.textContent, /(?:\$\s?\d|\d\s*\$)/, `${path} Koinote 一侧不写死售价`);
        }
      });

      for (const [otherLocale, otherCompare] of Object.entries(copy.publicCompare)) {
        if (otherLocale === locale) continue;
        assert.ok(
          !document.body.textContent.includes(otherCompare.pages[id].title),
          `${path} 混入了 ${otherLocale} 标题`,
        );
      }
      const head = await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");
    }
  }

  const defaultCompare = await get("/compare/notion");
  assert.equal(defaultCompare.status, 200);
  const defaultCompareDocument = parseHTML(await defaultCompare.text()).document;
  assert.equal(defaultCompareDocument.querySelector("h1").textContent, copy.publicCompare.en.pages.notion.title);
  assert.ok(defaultCompareDocument.querySelector("main table"));
  assert.equal(defaultCompareDocument.querySelector('link[rel="canonical"]').getAttribute("href"), "https://koinote.app/compare/notion");

  // 首页与 /pricing 都必须能进 /compare，显式语言下保留 ?lang=。
  const compareLinkCases = [["/", "首页"], ["/pricing", "定价页"]];
  for (const [locale] of Object.entries(languages)) {
    for (const [pagePath, label] of compareLinkCases) {
      const document = parseHTML(await (await get(`${pagePath}?lang=${locale}`)).text()).document;
      assert.ok(
        document.querySelector(`main a[href="/compare?lang=${locale}"]`),
        `${label}缺少 /compare?lang=${locale}`,
      );
    }
  }
  for (const [pagePath, label] of compareLinkCases) {
    const document = parseHTML(await (await get(pagePath)).text()).document;
    assert.ok(document.querySelector('main a[href="/compare"]'), `${label}缺少 /compare`);
  }

  for (const path of ["/compare/evernote", "/compare/notion/extra", "/Compare/Not-Evernote"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request(`https://koinote.app${path}`, { method }), env());
      assert.equal(response.status, 404, path);
      const html = await response.text();
      if (method === "HEAD") assert.equal(html, "");
      else {
        assert.doesNotMatch(html, /rel="canonical"/);
        assert.match(html, /data-page-not-found/);
      }
    }
  }
  const normalizedCompare = await get("/Compare/Notion/?lang=fr");
  assert.equal(normalizedCompare.status, 301);
  assert.equal(normalizedCompare.headers.get("location"), "https://koinote.app/compare/notion?lang=fr");

  const plainTextPaths = ["/llms.txt", "/llms-full.txt", "/agents.md", "/SKILL.md"];
  const expectedUrls = [
    ...publicPaths.flatMap((path) => [
      `https://koinote.app${path}`,
      ...Object.keys(languages).map((locale) => `https://koinote.app${path}?lang=${locale}`),
    ]),
    ...plainTextPaths.map((path) => `https://koinote.app${path}`),
  ];
  const xml = new DOMParser().parseFromString(sitemapXml, "text/xml");
  assert.equal(xml.documentElement.tagName, "urlset");
  assert.equal(xml.documentElement.getAttribute("xmlns"), "http://www.sitemaps.org/schemas/sitemap/0.9");
  assert.equal(xml.documentElement.getAttribute("xmlns:xhtml"), "http://www.w3.org/1999/xhtml");
  assert.deepEqual([...xml.querySelectorAll("loc")].map((node) => node.textContent).sort(), expectedUrls.sort());
  for (const id of [
    "daily-report", "weekly-report", "okr", "kpi", "article-outline", "research-paper",
    "project-readme", "product-requirements", "decision-record", "technical-design",
  ]) {
    assert.ok(!sitemapXml.includes(`/templates/${id}`), `sitemap 不应包含会员模板 ${id}`);
  }
  for (const entry of xml.querySelectorAll("url")) {
    const canonical = new URL(entry.querySelector("loc").textContent);
    if (plainTextPaths.includes(canonical.pathname)) continue;
    const base = canonical.origin + canonical.pathname;
    const alternates = [...entry.getElementsByTagName("xhtml:link")];
    assert.equal(alternates.length, 5);
    const alternateUrls = Object.fromEntries(alternates.map((node) => [
      node.getAttribute("hreflang"), node.getAttribute("href"),
    ]));
    const expectedAlternates = Object.fromEntries([
      ...Object.entries(languages).map(([locale, lang]) => [lang, `${base}?lang=${locale}`]),
      ["x-default", base],
    ]);
    assert.deepEqual(alternateUrls, expectedAlternates);
    for (const alternate of alternates) assert.equal(alternate.getAttribute("rel"), "alternate");
  }
  // 每个固定公开页与 llms 文本都有且仅有一个日期形式的 lastmod；仓库条目的 updatedAt 单独验证。
  const today = new Date().toISOString().slice(0, 10);
  const lastmodsByPage = new Map();
  for (const entry of xml.querySelectorAll("url")) {
    const loc = new URL(entry.querySelector("loc").textContent);
    if (/^\/repositories\/\d+$/.test(loc.pathname)) continue;
    const nodes = entry.querySelectorAll("lastmod");
    assert.equal(nodes.length, 1, `${loc.pathname} 必须有且仅有一个 lastmod`);
    const value = nodes[0].textContent;
    assert.match(value, /^\d{4}-\d{2}-\d{2}$/, `${loc.pathname} lastmod 格式`);
    assert.ok(value <= today, `${loc.pathname} lastmod 不能晚于今天`);
    const expectedAgentDocLastmod = copy.AGENT_DOC_LASTMOD[loc.pathname];
    if (expectedAgentDocLastmod) {
      assert.equal(value, expectedAgentDocLastmod, `${loc.pathname} lastmod 取文档实际变更日期`);
    }
    if (plainTextPaths.includes(loc.pathname)) {
      assert.equal(entry.getElementsByTagName("xhtml:link").length, 0, `${loc.pathname} 不输出 hreflang`);
    }
    const key = `${loc.origin}${loc.pathname}`;
    if (!lastmodsByPage.has(key)) lastmodsByPage.set(key, new Set());
    lastmodsByPage.get(key).add(value);
  }
  for (const [key, values] of lastmodsByPage) {
    assert.equal(values.size, 1, `${key} 的语言 URL lastmod 必须相同`);
  }
  const changelogLoc = [...xml.querySelectorAll("url")].find(
    (entry) => new URL(entry.querySelector("loc").textContent).pathname === "/changelog",
  );
  const latestChangelogDate = [...readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8").matchAll(/\d{4}-\d{2}-\d{2}/g)]
    .map((match) => match[0])
    .sort()
    .at(-1);
  assert.equal(changelogLoc.querySelector("lastmod").textContent, latestChangelogDate, "/changelog lastmod 取渲染内容最新日期");
  assert.doesNotMatch(sitemapXml, /\/repositories\/\d/, "loc 和 hreflang 都不含仓库详情地址");
  assert.doesNotMatch(sitemapXml, /\/editor|\/settings|\/share\//);
  const sitemapHead = await worker.fetch(new Request("https://koinote.app/sitemap.xml", { method: "HEAD" }), env());
  assert.equal(sitemapHead.status, 200);
  assert.equal(sitemapHead.headers.get("content-type"), sitemap.headers.get("content-type"));
  assert.equal(sitemapHead.headers.get("cache-control"), sitemap.headers.get("cache-control"));
  assert.equal(await sitemapHead.text(), "");
  assert.equal(backendCalls, beforeSitemap + 2, "sitemap GET/HEAD 使用显式资格 feed，旧 feed 关闭收录");

  // Real Worker rendering consumes an explicitly approved backend response.
  const originalDescription = "Purpose <script>bad()</script> & usage $&\n" + "Review a draft, retain facts, verify suggestions. This does not execute local tools. ".repeat(5).trim();
  indexingDetail = { indexable: true, originalDescription };
  indexingFeed = [
    { workspaceId: 7, indexable: true, updatedAt: "2026-10-01T00:00:00Z" }, { workspaceId: 7, indexable: true },
    { workspaceId: 8 }, { workspaceId: 9, indexable: false },
    { workspaceId: 10, indexable: "true" }, { workspaceId: "11", indexable: true }, null,
  ];
  for (const locale of ["zh", "en", "fr", "ja"]) {
    for (const method of ["GET", "HEAD"]) {
      const result = await worker.fetch(new Request("https://koinote.app/repositories/7", { method, headers: { "accept-language": locale } }), env());
      assert.equal(result.status, 200);
      assert.equal(result.headers.get("x-robots-tag"), "index,follow");
      assert.match(result.headers.get("cache-control"), /^no-store(?:, no-transform)?$/);
      const body = await result.text();
      if (method === "HEAD") { assert.equal(body, ""); continue; }
      const document = new DOMParser().parseFromString(body, "text/html");
      assert.equal(document.querySelector('meta[data-repository-robots]').content, "index,follow");
      assert.equal(document.querySelector('link[rel="canonical"]').href, "https://koinote.app/repositories/7");
      assert.ok([...document.querySelectorAll("p")].some(p => p.textContent === originalDescription));
      assert.ok(document.body.textContent.includes(copy[locale].agentWorkspace.repositoryOriginalDescription));
      assert.ok(![...document.querySelectorAll("script")].some(script => script.textContent === "bad()"));
    }
  }
  for (const query of ["file=SKILL.md", "installKoi=true", "q=writing", "source=system", "category=writing", "koiInstallable=true", "page=2", "cursor=next", "lang=zh", "lang=bogus", "utm_source=test"]) {
    for (const method of ["GET", "HEAD"]) {
      const result = await worker.fetch(new Request(`https://koinote.app/repositories/7?${query}`, { method }), env());
      assert.equal(result.headers.get("x-robots-tag"), "noindex", query);
      if (method === "GET") {
        const document = new DOMParser().parseFromString(await result.text(), "text/html");
        assert.equal(document.querySelector('meta[data-repository-robots]').content, "noindex");
        assert.equal(document.querySelector('link[rel="canonical"]').href, "https://koinote.app/repositories/7");
        assert.ok(document.body.textContent.includes(originalDescription));
      }
    }
  }
  const approvedXml = new DOMParser().parseFromString(await (await get("/sitemap.xml")).text(), "text/xml");
  assert.deepEqual([...approvedXml.querySelectorAll("loc")].map(node => node.textContent).sort(), [...expectedUrls, "https://koinote.app/repositories/7"].sort());
  const approvedRepositoryEntry = [...approvedXml.querySelectorAll("url")].find(
    (entry) => new URL(entry.querySelector("loc").textContent).pathname === "/repositories/7",
  );
  assert.equal(approvedRepositoryEntry.querySelector("lastmod").textContent, "2026-10-01", "仓库详情 lastmod 取 feed 的 updatedAt UTC 日期");
  for (const invalid of [{}, { indexable: false, originalDescription }, { indexable: "true", originalDescription }, { indexable: true }, { indexable: true, originalDescription: 123 }]) {
    indexingDetail = invalid;
    const response = await get("/repositories/7");
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
    assert.equal(new DOMParser().parseFromString(await response.text(), "text/html").querySelector('meta[data-repository-robots]').content, "noindex");
  }
  indexingDetail = {};
  // 缺失或非法 updatedAt 只省略 lastmod，仓库条目本身仍要输出。
  indexingFeed = [
    { workspaceId: 7, indexable: true, updatedAt: "2026-02-30T00:00:00Z" },
    { workspaceId: 12, indexable: true, updatedAt: 20261001 },
    { workspaceId: 13, indexable: true },
    { workspaceId: 14, indexable: true, updatedAt: "0001-01-01T00:00:00Z" },
  ];
  const invalidDateXml = new DOMParser().parseFromString(await (await get("/sitemap.xml")).text(), "text/xml");
  for (const id of [7, 12, 13, 14]) {
    const entry = [...invalidDateXml.querySelectorAll("url")].find(
      (item) => new URL(item.querySelector("loc").textContent).pathname === `/repositories/${id}`,
    );
    assert.ok(entry, `非法 updatedAt 不能丢掉仓库条目 ${id}`);
    assert.equal(entry.querySelectorAll("lastmod").length, 0, `非法 updatedAt 不输出仓库 ${id} 的 lastmod`);
  }
  indexingFeed = [];
  assert.equal(await (await get("/sitemap.xml")).text(), sitemapXml, "switch closure takes effect on the next response without cache");
  indexingFeed = repositories;

  // SSR 首页页脚（无 JS 爬虫可见）也要能发现两个纯文本文件。
  // Agent 文档由正文链接，不能并入页脚导航导致重复。
  for (const locale of Object.keys(languages)) {
    const home = parseHTML(await (await get(`/?lang=${locale}`)).text()).document;
    for (const path of ["/llms.txt", "/llms-full.txt"]) {
      assert.ok(home.querySelector(`nav a[href="${path}"]`), `${locale} SSR 首页缺少 ${path}`);
    }
    for (const path of ["/agents.md", "/SKILL.md"]) {
      assert.ok(home.querySelector(`a[href="${path}"]`), `${locale} SSR 首页缺少 ${path}`);
      assert.equal(home.querySelectorAll(`nav a[href="${path}"]`).length, 0, `${locale} 页脚不应重复 ${path}`);
    }
  }

  for (const locale of Object.keys(languages)) {
    const guide = await get(`/docs/wechat-markdown-formatting?lang=${locale}`);
    const body = parseHTML(await guide.text()).document;
    assert.equal(guide.status, 200);
    assert.equal(body.querySelectorAll("main ol li").length, 3);
    assert.equal(body.querySelectorAll("main figure img[width][height][loading=lazy]").length, 2);
    assert.ok(body.querySelector(`main a[href="/docs/wechat-official-account?lang=${locale}"]`));
  }

  // 所有公开语言 URL 都应与 sitemap 的语言组和 Worker 声明一致。
  for (const path of publicPaths) {
    const base = `https://koinote.app${path}`;
    const expectedAlternates = {
      ...Object.fromEntries(Object.entries(languages).map(([locale, htmlLang]) => [htmlLang, `${base}?lang=${locale}`])),
      "x-default": base,
    };
    for (const locale of [null, "", "de", ...Object.keys(languages)]) {
      const canonical = base + (languages[locale] ? `?lang=${locale}` : "");
      const search = locale === null ? "" : `?utm_source=seo&lang=${locale}`;
      const response = await get(path + search);
      assert.equal(response.status, 200);
      const document = new DOMParser().parseFromString(await response.text(), "text/html");
      assert.deepEqual([...document.querySelectorAll('link[rel="canonical"]')].map((node) => node.getAttribute("href")), [canonical]);
      const alternates = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];
      assert.equal(alternates.length, 5);
      assert.deepEqual(Object.fromEntries(alternates.map((node) => [node.getAttribute("hreflang"), node.getAttribute("href")])), expectedAlternates);
      const head = await worker.fetch(new Request(base + search, { method: "HEAD" }), env());
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");
    }
  }

  // 公开页：按语言渲染独立的 meta 与正文
  const zhPricing = await get("/pricing?lang=zh", { "if-none-match": '"shell"' });
  assert.equal(zhPricing.status, 200, "条件请求头要剥掉，否则 304 没有正文可注入");
  assert.equal(zhPricing.headers.get("etag"), null);
  assert.equal(zhPricing.headers.get("x-robots-tag"), null);
  const zhHTML = await zhPricing.text();
  assert.match(zhHTML, /<html lang="zh-CN"/);
  assert.match(zhHTML, /<title>价格 — Koinote<\/title>/);
  assert.match(zhHTML, /<link rel="canonical" href="https:\/\/koinote\.app\/pricing\?lang=zh">/);
  assert.match(zhHTML, /hreflang="x-default" href="https:\/\/koinote\.app\/pricing"/);
  assert.match(zhHTML, /hreflang="ja" href="https:\/\/koinote\.app\/pricing\?lang=ja"/);
  assert.match(zhHTML, /<div id="root"><main class="seo-static"><h1>一次升级，长期安心写作<\/h1>/);
  // 容量来自后端 /api/billing/pricing，而不是写死的数字
  assert.match(zhHTML, /2 GB 云端存储/);
  assert.match(zhHTML, /50 GB 云端存储/);
  assert.doesNotMatch(zhHTML, /500 MB|10 GB/);
  assert.match(zhHTML, /<a href="\/docs\?lang=zh">/, "显式语言的站内链接要带上 lang");
  assert.match(zhHTML, /application\/ld\+json/);
  assert.equal((zhHTML.match(/<title>/g) ?? []).length, 1);
  assert.equal((zhHTML.match(/name="description"/g) ?? []).length, 1);

  for (const [path, locale] of [["/pricing", "en"], ["/pricing?lang=fr", "fr"]]) {
    const messages = copy[locale];
    const { subtitle } = messages.pricing;
    const meta = copy.publicPageMeta("pricing", messages, locale);
    assert.equal(meta.description, subtitle, `${path} 摘要应保留完整定价文案`);
    assert.ok(subtitle.length <= 160 && /[^.]\.$/.test(subtitle), `${path} 摘要需在 160 字符内以完整句号收尾`);
    if (locale === "en") assert.match(subtitle, /\b(free|lifetime|MCP)\b/i);

    const response = await get(path);
    assert.equal(response.status, 200);
    const { document } = parseHTML(await response.text());
    assert.equal(document.title, locale === "en" ? "Pricing — Koinote" : meta.title);
    assert.equal(document.querySelector("h1").textContent, messages.pricing.title);
    assert.equal(document.querySelector('link[rel="canonical"]').href, `https://koinote.app${path}`);
    assert.equal(document.querySelector('meta[name="description"]').content, subtitle);
    assert.equal(document.querySelector('meta[property="og:description"]').content, subtitle);
    assert.equal(document.querySelector('meta[name="twitter:description"]').content, subtitle);
    const graph = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
    assert.equal(graph.find(item => item["@type"] === "SoftwareApplication").description, subtitle);
  }

  // x-default：按 Accept-Language 选语言并声明 Vary
  const enHome = await get("/", { "accept-language": "en-US,en;q=0.9" });
  assert.equal(enHome.headers.get("vary"), "Accept-Language");
  const enHTML = await enHome.text();
  assert.match(enHTML, /<html lang="en"/);
  assert.match(enHTML, /<title>Koinote — Personal AI Knowledge-Document Library<\/title>/);
  assert.match(enHTML, /<link rel="canonical" href="https:\/\/koinote\.app\/">/);
  assert.match(enHTML, /"@type":"SoftwareApplication"/);
  assert.match(enHTML, /<a href="\/pricing">/);

  // 四语首页既核对独立的产品语义，也核对 head、实体和可见正文之间的一致性。
  const homeLocales = {
    zh: { category: "个人 AI 知识文档库", membership: /终身会员/, assistant: /站内 AI 助手/, draft: /微信公众号草稿箱/, feishu: /单向同步到飞书/ },
    en: { category: "Personal AI Knowledge-Document Library", membership: /[Ll]ifetime membership/, assistant: /built-in AI assistant/, draft: /WeChat Official Account drafts/, feishu: /one way to Feishu/ },
    fr: { category: "Bibliothèque personnelle de documents et de connaissances pour l’IA", membership: /adhésion à vie/, assistant: /assistant IA intégré/, draft: /brouillons WeChat Official Account/, feishu: /sens unique vers Feishu/ },
    ja: { category: "AI と使う個人用ナレッジ・ドキュメントライブラリ", membership: /終身会員/, assistant: /内蔵 AI アシスタント/, draft: /WeChat 公式アカウントの下書き/, feishu: /飛書へ一方向/ },
  };
  for (const [locale, expected] of Object.entries(homeLocales)) {
    const response = await get(`/?lang=${locale}`, { "accept-language": "de" });
    assert.equal(response.status, 200);
    const html = await response.text();
    const { document } = parseHTML(html);
    const content = (selector) => document.querySelector(selector)?.getAttribute("content");
    const title = `Koinote — ${expected.category}`;
    assert.equal(document.title, title);
    assert.equal(document.querySelectorAll("title").length, 1);
    assert.equal(document.querySelectorAll('meta[name="description"]').length, 1);
    const description = content('meta[name="description"]');
    assert.ok(description.length <= 160 && !description.endsWith("…"), `${locale} 摘要应完整`);
    assert.match(description, /Markdown/);
    assert.match(description, /MCP/);
    assert.equal(content('meta[property="og:title"]'), title);
    assert.equal(content('meta[property="og:description"]'), description);
    assert.equal(content('meta[name="twitter:description"]'), description);
    assert.equal(document.querySelectorAll("h1").length, 1);
    assert.equal(document.querySelector('link[rel="canonical"]').href, `https://koinote.app/?lang=${locale}`);
    const scripts = document.querySelectorAll('script#koinote-page-structured-data[type="application/ld+json"]');
    assert.equal(scripts.length, 1);
    const graph = JSON.parse(scripts[0].textContent)["@graph"];
    assert.deepEqual(graph.map((entity) => entity["@type"]), ["WebSite", "SoftwareApplication"]);
    for (const entity of graph) {
      assert.equal(entity.name, title);
      assert.equal(entity.alternateName, expected.category);
      assert.equal(entity.description, description);
      assert.equal(entity.inLanguage, locale === "zh" ? "zh-CN" : locale);
    }
    assert.equal(graph[1].applicationCategory, "ProductivityApplication");
    assert.equal(graph[1].offers.price, "0");
    const body = document.getElementById("root").textContent;
    for (const pattern of [expected.membership, expected.assistant, expected.draft, expected.feishu, /Markdown \/ HTML \/ DOCX \/ PDF/, /OpenAPI/, /X/, /credits/]) {
      assert.match(body, pattern, `${locale} 首页缺少能力或条件`);
    }
    // 模板展示区：5 个免费模板详情链接 + 全部模板入口，文案与顺序取自 templateGallery。
    const gallery = copy.templateGallery[locale];
    for (const id of copy.PUBLIC_TEMPLATE_IDS) {
      const entry = gallery.examples[id];
      const path = `/templates/${id}?lang=${locale}`;
      assert.ok(document.querySelector(`main a[href="${path}"]`), `${locale} 首页缺少模板详情链接 ${path}`);
      assert.ok(body.includes(entry.heading), `${locale} 首页缺少模板标题 ${id}`);
      assert.ok(body.includes(entry.description), `${locale} 首页缺少模板说明 ${id}`);
    }
    assert.ok(document.querySelector(`main a[href="/templates?lang=${locale}"]`), `${locale} 首页缺少 /templates 链接`);
    assert.ok(body.includes(gallery.browse), `${locale} 首页缺少全部模板入口文案`);
    const templateStart = body.indexOf(gallery.title);
    assert.ok(templateStart > 0, `${locale} 首页缺少模板展示区标题`);
    assert.ok(templateStart < body.indexOf(copy[locale].home.mcp.title), `${locale} 模板展示区应位于 MCP 区之前`);
    assert.doesNotMatch(body, /接你自己的图床|own image host|propre hébergeur|自分の画像ホスト|语义检索|RAG|双向链接/);
    assert.doesNotMatch(html, /Online Markdown Editor|在线 Markdown 编辑器|Éditeur Markdown en ligne|オンライン Markdown エディタ/);
  }
  for (const [path, key] of [["/", "home"], ["/docs/mcp", "mcpGuide"], ["/docs/ai-assistant", "aiGuide"], ["/pricing", "pricing"]]) {
    for (const locale of [null, ...Object.keys(homeLocales)]) {
      const response = await get(path + (locale ? `?lang=${locale}` : ""), { "accept-language": "ja" });
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.doesNotMatch(html, privateFaqDocument);
      const { document } = parseHTML(html);
      const entries = copy[locale ?? "ja"][key].faqs;
      if (key === "pricing") assertPricingFaq(document, entries);
      else assertPublicFaq(document, entries);
    }
  }
  console.log("FAQPage initial HTML checks passed (20 route/locale responses)");

  // /faq 把首页与定价页的问答合成一页：一个 FAQPage、13 条，可见 H3 与 JSON-LD 逐字一致。
  for (const locale of [null, ...Object.keys(languages)]) {
    const language = locale ?? "en";
    const messages = copy[language];
    const pageCopy = copy.publicFaq[language];
    const entries = copy.publicFaqEntries(messages);
    assert.equal(entries.length, 13, `${language} /faq 应汇总 13 条问答`);
    assert.deepEqual(entries, [...messages.home.faqs, ...messages.pricing.faqs]);
    const path = locale ? `/faq?lang=${locale}` : "/faq";
    const response = await get(path, { "accept-language": "en" });
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.doesNotMatch(html, privateFaqDocument);
    assert.doesNotMatch(html, /internal-docs|koinote-faq-page|3ff8173b/);
    const { document } = parseHTML(html);
    assert.equal(document.documentElement.lang, languages[language]);
    assert.equal(document.querySelector("h1").textContent, pageCopy.title);
    assert.ok(document.querySelector("main").textContent.includes(pageCopy.intro));
    assert.deepEqual(
      [...document.querySelectorAll("main h2")].map((node) => node.textContent),
      [pageCopy.productGroup, pageCopy.billingGroup],
    );
    assertFaqPage(document, entries);
    const breadcrumb = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((script) => JSON.parse(script.textContent))
      .find((data) => data["@type"] === "BreadcrumbList");
    assert.ok(breadcrumb, `${language} /faq 缺少 BreadcrumbList`);
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.name), [messages.footer.home, pageCopy.title]);
    const suffix = locale ? `?lang=${locale}` : "";
    assert.ok(document.querySelector(`main a[href="/${suffix}"]`), `${language} /faq 缺少首页回链`);
    assert.ok(document.querySelector(`main a[href="/pricing${suffix}"]`), `${language} /faq 缺少定价页回链`);
    for (const [otherLocale, otherMessages] of Object.entries({ en: copy.en, zh: copy.zh, fr: copy.fr, ja: copy.ja })) {
      if (otherLocale === language) continue;
      for (const item of [...otherMessages.home.faqs, ...otherMessages.pricing.faqs]) {
        assert.ok(!document.body.textContent.includes(item.question), `/faq ${language} 混入了 ${otherLocale} 题目`);
      }
    }
    const head = await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
  }
  for (const path of ["/faq/unknown", "/faq/unknown/extra", "/Faq/Unknown"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request(`https://koinote.app${path}`, { method }), env());
      assert.equal(response.status, 404, path);
      const html = await response.text();
      if (method === "HEAD") assert.equal(html, "");
      else {
        assert.doesNotMatch(html, /rel="canonical"/);
        assert.match(html, /data-page-not-found/);
      }
    }
  }
  // 首页与定价页的问答区末尾必须能进入 /faq，显式语言一路保留。
  for (const locale of Object.keys(languages)) {
    for (const [pagePath, label] of [["/", "首页"], ["/pricing", "定价页"]]) {
      const document = parseHTML(await (await get(`${pagePath}?lang=${locale}`)).text()).document;
      assert.ok(
        document.querySelector(`main a[href="/faq?lang=${locale}"]`),
        `${locale} ${label}缺少 /faq 入口`,
      );
    }
  }
  for (const pagePath of ["/", "/pricing"]) {
    const document = parseHTML(await (await get(pagePath, { "accept-language": "en" })).text()).document;
    assert.ok(document.querySelector('main a[href="/faq"]'), `${pagePath} 默认入口缺少 /faq`);
  }
  const internalDocument = await get("/internal-docs/koinote-home-positioning.md");
  assert.equal(internalDocument.status, 404);
  assert.doesNotMatch(await internalDocument.text(), /需求评审|BASE_SHA|PR 负责人/);

  const weighted = await (await get("/docs", { "accept-language": "en;q=0.4, ja;q=0.9" })).text();
  assert.match(weighted, /<html lang="ja"/);
  const unknownLang = await (await get("/docs?lang=de", { "accept-language": "fr-FR" })).text();
  assert.match(unknownLang, /<html lang="fr"/, "不支持的 lang 参数回落到 Accept-Language");

  // Exercise the actual Worker entry point with both legacy and canonical URLs.
  const assistantNames = {
    zh: "站内 AI 助手指南", en: "Built-in AI assistant guide",
    fr: "Guide de l’assistant IA intégré", ja: "内蔵 AI アシスタントガイド",
  };
  const referenceDisclosure = {
    zh: { question: /参考文档/, results: /其他匹配笔记的标题和正文片段/, model: /云端模型/ },
    en: { question: /reference documents/i, results: /titles and excerpts from other matching notes/i, model: /cloud model/i },
    fr: { question: /références/, results: /titres et des extraits d’autres notes/, model: /modèle cloud/i },
    ja: { question: /参考文書/, results: /他のノートのタイトルと本文の抜粋/, model: /クラウドモデル/ },
  };
  let assistantRequests = 0;
  for (const suffix of ["", "/case"]) {
    const canonicalPath = `/docs/ai-assistant${suffix}`;
    const legacyPath = `/docs/ai-optimization${suffix}`;
    for (const locale of [null, "zh", "en", "fr", "ja"]) {
      const query = locale ? `?lang=${locale}&utm_source=guide` : "?utm_source=guide";
      for (const variant of [legacyPath, `${legacyPath}/`, `${legacyPath.toUpperCase()}/`]) {
        for (const method of ["GET", "HEAD"]) {
          const response = await worker.fetch(new Request(`https://koinote.app${variant}${query}`, { method }), env());
          assert.equal(response.status, 301, `${method} ${variant}`);
          assert.equal(response.headers.get("location"), `https://koinote.app${canonicalPath}${query}`);
          if (method === "HEAD") assert.equal(await response.text(), "");
          assistantRequests++;
        }
      }
      const response = await get(`${canonicalPath}${query}`);
      assert.equal(response.status, 200);
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const activeLocale = locale ?? "en";
      const guide = copy[activeLocale].aiGuide;
      const canonical = `https://koinote.app${canonicalPath}${locale ? `?lang=${locale}` : ""}`;
      assert.equal(doc.querySelector('link[rel="canonical"]').getAttribute("href"), canonical);
      assert.equal(doc.querySelector('meta[property="og:url"]').getAttribute("content"), canonical);
      assert.equal(doc.querySelectorAll('link[rel="alternate"]').length, 5);
      for (const alternate of doc.querySelectorAll('link[rel="alternate"]')) {
        assert.equal(new URL(alternate.getAttribute("href")).pathname, canonicalPath);
      }
      const meta = copy.publicPageMeta(suffix ? "aiCase" : "aiGuide", copy[activeLocale], activeLocale);
      assert.equal(doc.title, meta.title);
      assert.equal(doc.querySelector('meta[name="description"]').getAttribute("content"), meta.description);
      assert.equal(doc.querySelector('meta[property="og:title"]').getAttribute("content"), meta.title);
      assert.equal(doc.querySelector('meta[property="og:description"]').getAttribute("content"), meta.description);
      assert.equal(doc.querySelector('meta[name="twitter:title"]').getAttribute("content"), meta.title);
      if (!suffix) {
        assert.equal(doc.querySelector("h1").textContent, assistantNames[activeLocale]);
        assert.equal(doc.title, `${assistantNames[activeLocale]} — Koinote`);
        for (const item of guide.checks) assert.ok(doc.body.textContent.includes(item.desc));
        for (const faq of guide.faqs) assert.ok(doc.body.textContent.includes(faq.answer));
        const disclosure = referenceDisclosure[activeLocale];
        const reference = [...doc.querySelectorAll("[data-public-faq] details")].find(item => disclosure.question.test(item.querySelector("summary h2")?.textContent));
        const answer = reference?.querySelector("p")?.textContent ?? "";
        assert.match(answer, disclosure.results, `${activeLocale} 参考文档 FAQ 应说明其他匹配笔记的标题和正文片段也可能随搜索结果返回`);
        assert.match(answer, disclosure.model, `${activeLocale} 参考文档 FAQ 应说明云端模型会处理这些内容`);
        assert.ok(doc.body.textContent.includes("Koi AI"));
        assert.ok(doc.body.textContent.includes("20 credits"));
        assert.ok(doc.body.textContent.includes("GEO"));
        assert.ok([...doc.querySelectorAll("a")].some((a) => a.getAttribute("href").startsWith("/docs/ai-assistant/case")));
        const pricingLink = [...doc.querySelectorAll("main a")].find((a) => a.textContent === guide.pricingCta);
        assert.equal(pricingLink?.getAttribute("href"), locale ? `/pricing?lang=${locale}` : "/pricing");
      } else {
        assert.equal(doc.querySelector("h1").textContent, guide.caseOriginalTitle);
        assert.ok(doc.body.textContent.includes(guide.caseOriginalDescription));
      }
      for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
        assert.doesNotMatch(script.textContent, /\/docs\/ai-optimization/);
      }
      const breadcrumb = JSON.parse(doc.getElementById("koinote-page-structured-data").textContent);
      assert.equal(breadcrumb["@type"], "BreadcrumbList");
      assert.equal(breadcrumb.itemListElement.at(-1).item, canonical);
      for (const crumb of breadcrumb.itemListElement) {
        assert.equal(new URL(crumb.item).search, locale ? `?lang=${locale}` : "");
      }
      const head = await worker.fetch(new Request(`https://koinote.app${canonicalPath}${query}`, { method: "HEAD" }), env());
      assert.equal(head.status, 200);
      assert.equal(await head.text(), "");
      assistantRequests += 2;
    }
  }
  assert.doesNotMatch(sitemapXml, /\/docs\/ai-optimization/);
  for (const unknown of ["/docs/ai-assistant/private", "/docs/ai-optimization/private"]) {
    assert.equal((await get(unknown)).status, 404);
  }
  for (const path of ["/internal-docs/ai-assistant-public-naming-and-guide.md"]) {
    const response = await get(path);
    assert.doesNotMatch(await response.text(), /bb994c21-91aa-4ce6-b8fb-932e69d86e5e|工作流交接状态|PR 负责人/);
  }
  console.log(`AI assistant Worker checks passed (${assistantRequests} GET/HEAD requests, four locales, redirects, metadata and isolation)`);

  // AppShell 管理语言链接，助手页面只更新和清理自己的结构化数据。
  const previousDocument = globalThis.document;
  try {
    const { document } = parseHTML('<html><head><link rel="alternate" hreflang="en" href="https://koinote.app/docs?lang=en"><script id="koinote-page-structured-data" type="application/ld+json">{"old":true}</script></head><body></body></html>');
    globalThis.document = document;
    const alternate = document.querySelector('link[rel="alternate"]');
    let cleanup = () => {};
    for (const locale of ["zh", "en", "fr", "ja"]) {
      for (const target of ["aiGuide", "aiCase", "aiGuide"]) {
        cleanup();
        const path = `/docs/ai-assistant${target === "aiCase" ? "/case" : ""}`;
        const canonical = `https://koinote.app${path}?lang=${locale}`;
        cleanup = copy.syncAIAssistantStructuredData(target, copy[locale], locale, canonical);
        const scripts = document.querySelectorAll('script[type="application/ld+json"]');
        assert.equal(scripts.length, 1);
        const data = JSON.parse(scripts[0].textContent);
        assert.equal(data.itemListElement.at(-1).item, canonical);
        assert.ok(data.itemListElement.every((crumb) => new URL(crumb.item).search === `?lang=${locale}`));
      }
    }
    cleanup();
    assert.deepEqual([...document.querySelectorAll('link[rel="alternate"]')], [alternate]);
    assert.equal(document.querySelectorAll('script[type="application/ld+json"]').length, 0);
  } finally {
    globalThis.document = previousDocument;
  }
  console.log("AI assistant DOM metadata checks passed (12 transitions, cleanup and four locales)");

  // 案例页：正文是页面实际显示的审阅前原文
  const caseHTML = await (await get("/docs/ai-assistant/case?lang=zh")).text();
  assert.match(caseHTML, /<title>站内 AI 助手历史案例原文 · 烧了一千刀的在线 markdown，开源了 — Koinote<\/title>/);
  assert.match(caseHTML, /<h1>烧了一千刀的在线 markdown，开源了<\/h1>/);
  assert.match(caseHTML, /<img src="https:\/\/koinote\.app\/images\/cases\/ai-optimization\/reader-response\.png" alt="" loading="lazy">/);
  assert.match(caseHTML, /<img src="\/docs\/ai-assistant-editor-themes\.png" alt="" loading="lazy">/);
  assert.match(caseHTML, /<code>claude<\/code>/);
  assert.match(caseHTML, /"name":"站内 AI 助手指南","item":"https:\/\/koinote\.app\/docs\/ai-assistant\?lang=zh"/);

  // 更新日志：渲染真实版本条目，不再只有标题
  const changelogHTML = await (await get("/changelog?lang=zh")).text();
  const changelogMarkdown = readFileSync(new URL("../CHANGELOG.zh.md", import.meta.url), "utf8");
  const latest = /^## \[(\d+\.\d+\.\d+)\]/m.exec(changelogMarkdown)[1];
  assert.ok(changelogHTML.includes(`<h2>v${latest}</h2>`), "缺少最新版本");
  assert.match(changelogHTML, /<h3>(修复|改进|新增)<\/h3><ul><li>/);
  assert.ok((changelogHTML.match(/<section><h2>v/g) ?? []).length <= 8, "最多渲染 8 个版本");
  const unreleased = changelogMarkdown.split(/^## /m).find((section) => section.startsWith("[Unreleased]")) ?? "";
  assert.equal(/<h2>即将发布<\/h2>/.test(changelogHTML), /^- .+/m.test(unreleased), "Unreleased 有条目时渲染，为空时隐藏");
  assert.match(changelogHTML, /CHANGELOG\.zh\.md/);
  const enChangelog = await (await get("/changelog?lang=en")).text();
  assert.match(enChangelog, /<h3>(Fixed|Changed|Added)<\/h3>/);
  assert.doesNotMatch(enChangelog, /<h3>(修复|改进|新增)<\/h3>/);

  // 公开仓库：后端数据要转义，替换模式 $& 不能被展开
  const hub = await (await get("/repositories?lang=en")).text();
  assert.ok(hub.includes('<a href="/repositories/7">Writer &lt;Skill&gt;</a> — Edits $&amp; drafts'));
  assert.doesNotMatch(hub, /repositories\/(8|9)"/);
  const repository = await get("/repositories/7?lang=zh");
  assert.equal(repository.status, 200);
  assert.equal(repository.headers.get("x-robots-tag"), "noindex");
  const repositoryHTML = await repository.text();
  assert.match(repositoryHTML, /<meta name="robots" content="noindex" data-repository-robots>/);
  assert.match(repositoryHTML, /<title>Writer &lt;Skill&gt; — Skills\/Agent Hub — Koinote<\/title>/);
  assert.match(repositoryHTML, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
  assert.match(repositoryHTML, /许可证: MIT/);
  assert.match(repositoryHTML, /<li>SKILL\.md<\/li>/);
  assert.equal(repository.headers.get("vary"), null, "显式 lang 的仓库页内容固定");
  // 参数只控制 UI；GET/HEAD 的索引策略与登录态无关。
  for (const query of ["", "?lang=en", "?lang=fr", "?lang=ja", "?lang=de", "?file=SKILL.md", "?file=docs%2Fguide%20zh.md&lang=zh", "?lang=ja&file=&source=system&installKoi=true"]) {
    for (const method of ["GET", "HEAD"]) {
      for (const cookie of ["", "session=test-viewer"]) {
        const response = await worker.fetch(new Request(`https://koinote.app/repositories/7${query}`, { method, headers: { cookie } }), env());
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("x-robots-tag"), "noindex");
        const html = await response.text();
        if (method === "HEAD") {
          assert.equal(html, "");
        } else {
          assert.equal((html.match(/name="robots"/g) ?? []).length, 1);
          assert.match(html, /<meta name="robots" content="noindex" data-repository-robots>/);
          assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
          assert.match(html, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
          assert.match(html, /<li>SKILL\.md<\/li>/);
        }
      }
    }
  }
  const directoryVariants = [
    ["", false], ["utm_source=newsletter&gclid=test", false],
    ["q=writing", true], ["q=", true], ["q=%7B%22text%22%3A%22x%22%7D", true],
    ["source=system", true], ["source=invalid", true], ["category=research", true],
    ["koiInstallable=true", true], ["koiInstallable=false", true],
    ["page=2", true], ["cursor=next", true], ["cursor=", true],
    ["q=a&q=b&source=community&category=writing&koiInstallable=true&page=2&cursor=next&utm_source=test", true],
  ];
  for (const language of ["", "zh", "en", "fr", "ja", "de"]) {
    const validLanguage = ["zh", "en", "fr", "ja"].includes(language);
    const canonical = `https://koinote.app/repositories${validLanguage ? `?lang=${language}` : ""}`;
    for (const [variant, noindex] of directoryVariants) {
      const query = [language && `lang=${language}`, variant].filter(Boolean).join("&");
      for (const method of ["GET", "HEAD"]) {
        const directory = await worker.fetch(new Request(`https://koinote.app/repositories${query ? `?${query}` : ""}`, { method }), env());
        assert.equal(directory.status, 200, query);
        assert.equal(directory.headers.get("x-robots-tag"), noindex ? "noindex,follow" : null, query);
        const html = await directory.text();
        if (method === "HEAD") { assert.equal(html, ""); continue; }
        const document = checkDirectoryCopy(html, validLanguage ? language : "en");
        assert.equal(document.querySelector('link[rel="canonical"]').href, canonical, query);
        assert.equal(document.querySelector('meta[property="og:url"]').content, canonical, query);
        assert.equal(document.querySelectorAll('meta[name="robots"]').length, noindex ? 1 : 0, query);
        assert.equal(document.querySelector('meta[data-repository-directory-robots]')?.content, noindex ? "noindex,follow" : undefined);
      }
    }
  }
  assert.doesNotMatch(robotsText, /Disallow:.*repositories|Disallow:.*file/);
  // 同号模拟数据只验证路由策略；这些生产仓库的状态由上线后验收。
  for (const id of [224, 530, 130, 168, 117]) {
    const response = await get(`/repositories/${id}?file=SKILL.md`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
    assert.ok((await response.text()).includes(`<link rel="canonical" href="https://koinote.app/repositories/${id}">`));
  }
  const negotiatedRepository = await get("/repositories/7", { "accept-language": "ja" });
  assert.equal(negotiatedRepository.headers.get("vary"), "Accept-Language");
  assert.match(await negotiatedRepository.text(), /<html lang="ja"/);
  const missingRepository = await get("/repositories/404");
  assert.equal(missingRepository.status, 404);
  assert.equal(missingRepository.headers.get("x-robots-tag"), "noindex");
  assert.match(await missingRepository.text(), /<html\b[^>]*\bdata-page-not-found\b/);
  assert.equal((await get("/repositories/400")).status, 404, "后端判为非法的 ID 不能成为软 404");
  assert.equal((await get("/repositories/0")).status, 404);
  const zeroPadded = await get("/repositories/0007?lang=en");
  assert.equal(zeroPadded.status, 301);
  assert.equal(zeroPadded.headers.get("location"), "https://koinote.app/repositories/7?lang=en");

  for (const path of ["/repositories/404?file=SKILL.md", "/repositories/400?lang=zh", "/repositories/0", "/repositories/invalid"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request(`https://koinote.app${path}`, { method }), env());
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("x-robots-tag"), "noindex");
      const html = await response.text();
      if (method === "HEAD") assert.equal(html, "");
      else assert.doesNotMatch(html, /rel="canonical"/);
    }
  }
  const normalized = await get("/Repositories/0007/?file=SKILL.md&lang=fr");
  assert.equal(normalized.status, 301);
  assert.equal(normalized.headers.get("location"), "https://koinote.app/repositories/7?file=SKILL.md&lang=fr");
  const destination = await get(new URL(normalized.headers.get("location")).pathname + new URL(normalized.headers.get("location")).search);
  assert.equal(destination.status, 200);
  assert.equal(destination.headers.get("x-robots-tag"), "noindex");

  for (const [locale, language] of Object.entries(languages)) {
    const { document } = parseHTML(await (await get(`/?lang=${locale}`)).text());
    const trust = document.getElementById("home-trust");
    assert.deepEqual([...trust.querySelectorAll("[data-home-agent]")].map((item) => item.textContent),
      ["Codex", "Claude Code", "OpenCode", "OpenClaw", "WorkBuddy"]);
    assert.equal(trust.querySelector("p").textContent, copy[locale].home.mcp.agents);
    for (const [key, count] of Object.entries({ verifiedUsers: 12345, documents: 0 })) {
      assert.equal(trust.querySelector(`[data-home-count="${key}"]`).textContent,
        `${new Intl.NumberFormat(language).format(count)} ${copy[locale].home.counts[key]}`);
    }
    assert.deepEqual(JSON.parse(document.getElementById("koinote-home-stats").textContent), { verifiedUsers: 12345, documents: 0 });
    assert.ok(document.querySelector(".seo-static").textContent.indexOf(trust.textContent) <
      document.querySelector(".seo-static").textContent.indexOf(copy[locale].home.features[0].title));
  }
  for (const [response, expected] of [
    [() => Response.json({ verifiedUsers: "12345", documents: 7, private: "hidden" }), { documents: 7 }],
    [() => Response.json({ verifiedUsers: -1, documents: 1.5 }), {}],
    [() => Response.json({ verifiedUsers: 100 }, { status: 503 }), {}],
    [() => new Response("broken JSON"), {}],
    [() => { throw new Error("backend unavailable"); }, {}],
  ]) {
    homeStatsReply = response;
    const result = await get("/");
    assert.equal(result.status, 200);
    const { document } = parseHTML(await result.text());
    assert.deepEqual(JSON.parse(document.getElementById("koinote-home-stats").textContent), expected);
    assert.deepEqual([...document.querySelectorAll("[data-home-count]")].map((item) => item.getAttribute("data-home-count")), Object.keys(expected));
    assert.equal(document.querySelectorAll("#home-trust [data-home-agent]").length, 5);
  }

  // 静态页 HEAD 跳过正文回源，sitemap 仍核对当前资格。
  backendCalls = 0;
  homeStatsCalls = 0;
  for (const path of ["/", "/pricing", "/repositories", "/sitemap.xml"]) {
    await worker.fetch(new Request(`https://koinote.app${path}`, { method: "HEAD" }), env());
  }
  assert.equal(backendCalls, 1, "仅 sitemap HEAD 需要读取最新资格");
  assert.equal(homeStatsCalls, 0, "首页 HEAD 跳过统计回源");
  // 价格在 isolate 内缓存：同一后端的第二次渲染不再请求
  await get("/pricing?lang=en");
  backendCalls = 0;
  assert.match(await (await get("/pricing?lang=zh")).text(), /2 GB 云端存储/);
  assert.equal(backendCalls, 0, "价格应命中缓存");

  // 后端不可用时退回普通 SPA，不写错误状态
  let offlineSitemapCalls = 0;
  globalThis.fetch = async () => { offlineSitemapCalls++; throw new Error("backend down"); };
  assert.equal(await (await get("/sitemap.xml")).text(), sitemapXml);
  assert.equal(offlineSitemapCalls, 1, "资格回源故障时 sitemap 保留公开静态页面清单");
  // 换一个后端地址，绕开上面的价格缓存
  const offlinePricing = await (
    await worker.fetch(new Request("https://koinote.app/pricing?lang=zh"), env({ BACKEND_URL: "https://down.example" }))
  ).text();
  assert.match(offlinePricing, /500 MB 云端存储/, "后端不可用时用与前端相同的兜底容量");
  assert.match(offlinePricing, /10 GB 云端存储/);
  // 后端挂起：超时后照常出页面，不会一直等
  globalThis.fetch = (_input, init) =>
    new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal.reason)));
  // Node 里 AbortSignal.timeout 的定时器不占事件循环，没有别的定时器时进程会提前退出
  const keepAlive = setTimeout(() => {}, 10_000);
  const started = Date.now();
  const hanging = await worker.fetch(new Request("https://koinote.app/repositories"), env({ BACKEND_URL: "https://slow.example" }));
  clearTimeout(keepAlive);
  assert.equal(hanging.status, 200);
  assert.ok(Date.now() - started < 2500, `后端挂起时等了 ${Date.now() - started}ms`);
  checkDirectoryCopy(await hanging.text(), "en");
  for (const failure of [
    async () => { throw new Error("backend down"); },
    async () => new Response("unavailable", { status: 503 }),
    async () => new Response("not JSON"),
    async () => Response.json({}),
  ]) {
    globalThis.fetch = failure;
    for (const locale of ["zh", "en", "fr", "ja"]) {
      const response = await get(`/repositories?lang=${locale}&q=writing`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-robots-tag"), "noindex,follow");
      checkDirectoryCopy(await response.text(), locale);
    }
  }
  globalThis.fetch = async () => { throw new Error("backend down"); };
  const fallback = await get("/repositories/7");
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("cache-control"), "no-store, no-transform");
  assert.equal(fallback.headers.get("x-robots-tag"), "noindex");
  const fallbackHTML = await fallback.text();
  assert.match(fallbackHTML, /<div id="root"><\/div>/);
  assert.match(fallbackHTML, /<meta name="robots" content="noindex" data-repository-robots>/);
  assert.match(fallbackHTML, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
  for (const backendFailure of [
    async () => { throw new Error("backend down"); },
    async () => new Response("unavailable", { status: 503 }),
    async () => Response.json({ repository: { name: null } }),
    async () => new Response("invalid json", { headers: { "content-type": "application/json" } }),
    (_input, init) => new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason))),
  ]) {
    globalThis.fetch = backendFailure;
    const timer = setTimeout(() => {}, 15_000);
    try {
      for (const method of ["GET", "HEAD"]) {
        const sitemapResponse = await worker.fetch(new Request("https://koinote.app/sitemap.xml", { method }), env());
        assert.equal(sitemapResponse.headers.get("cache-control"), "no-store");
        assert.equal(await sitemapResponse.text(), method === "HEAD" ? "" : sitemapXml);
        const response = await worker.fetch(new Request("https://koinote.app/repositories/7?file=SKILL.md&lang=zh", { method }), env());
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("x-robots-tag"), "noindex");
        assert.equal(response.headers.get("cache-control"), "no-store, no-transform");
        const html = await response.text();
        if (method === "HEAD") assert.equal(html, "");
        else {
          assert.match(html, /<meta name="robots" content="noindex" data-repository-robots>/);
          assert.match(html, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
          assert.match(html, /<div id="root"><\/div>/);
        }
      }
    } finally {
      clearTimeout(timer);
    }
  }
  globalThis.fetch = async () => { throw new Error("backend down"); };

  // 渲染中途抛错：退回原样的静态资源，而不是整页 500
  let shellCalls = 0;
  const flaky = env({
    ASSETS: {
      fetch: async () => {
        shellCalls++;
        if (shellCalls === 1) throw new Error("asset fetch failed");
        return new Response(shell, { headers: { "content-type": "text/html" } });
      },
    },
  });
  const recovered = await worker.fetch(new Request("https://koinote.app/docs"), flaky);
  assert.equal(recovered.status, 200);
  assert.match(await recovered.text(), /<div id="root"><\/div>/);

  // SEO 抛错后的仓库回退也要覆盖旧 ETag 和 HEAD。
  for (const method of ["GET", "HEAD"]) {
    let attempts = 0;
    const recoveredRepository = await worker.fetch(new Request("https://koinote.app/repositories/7?file=SKILL.md&lang=zh", {
      method, headers: { "if-none-match": '"shell"' },
    }), env({
      ASSETS: { fetch: async (request) => {
        attempts++;
        if (attempts === 1) throw new Error("asset fetch failed");
        assert.equal(request.headers.get("if-none-match"), null);
        assert.equal(request.method, "GET");
        return new Response(shell, { headers: { "content-type": "text/html", etag: '"shell"' } });
      } },
    }));
    assert.equal(attempts, 2);
    assert.equal(recoveredRepository.status, 200);
    assert.equal(recoveredRepository.headers.get("x-robots-tag"), "noindex");
    assert.equal(recoveredRepository.headers.get("cache-control"), "no-store, no-transform");
    assert.equal(recoveredRepository.headers.get("etag"), null);
    const html = await recoveredRepository.text();
    if (method === "HEAD") assert.equal(html, "");
    else {
      assert.equal((html.match(/name="robots"/g) ?? []).length, 1);
      assert.match(html, /<meta name="robots" content="noindex" data-repository-robots>/);
      assert.match(html, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
    }
  }

  // ASSETS 成功返回响应后，读取 HTML 流仍可能失败。
  globalThis.fetch = async () => Response.json({ repository: { name: "Writer", files: [] } });
  let bodyAttempts = 0;
  const brokenContent = await worker.fetch(new Request("https://koinote.app/repositories/7?file=SKILL.md"), env({
    ASSETS: { fetch: async () => {
      bodyAttempts++;
      const body = bodyAttempts === 1
        ? new ReadableStream({ start(controller) { controller.error(new Error("asset body failed")); } })
        : shell;
      return new Response(body, { headers: { "content-type": "text/html" } });
    } },
  }));
  assert.equal(bodyAttempts, 2);
  assert.equal(brokenContent.status, 200);
  assert.equal(brokenContent.headers.get("x-robots-tag"), "noindex");
  assert.equal(brokenContent.headers.get("cache-control"), "no-store, no-transform");
  const brokenHTML = await brokenContent.text();
  assert.match(brokenHTML, /<meta name="robots" content="noindex" data-repository-robots>/);
  assert.match(brokenHTML, /<link rel="canonical" href="https:\/\/koinote\.app\/repositories\/7">/);
  globalThis.fetch = async () => { throw new Error("backend down"); };

  // 应用页 noindex，未知路径真正 404，静态资源原样
  for (const path of ["/editor", "/editor/abc", "/settings", "/login", "/space/settings", "/share/not-a-token"]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("x-robots-tag"), "noindex", path);
  }
  // 爬虫带旧 ETag 复查以前的软 404：必须拿到 404，而不是 304
  const revalidated = await get("/old-soft-404", { "if-none-match": '"shell"' });
  assert.equal(revalidated.status, 404);
  // 真实静态文件的条件请求仍然 304，浏览器缓存不受影响
  const cachedAsset = await get("/assets/index.js", { "if-none-match": '"shell"' });
  assert.equal(cachedAsset.status, 304);
  const missing = await get("/nonexistent-xyz", { "accept-language": "fr-FR" });
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("x-robots-tag"), "noindex");
  const missingHTML = await missing.text();
  assert.match(missingHTML, /<div id="root"><main class="seo-static"><h1>Page introuvable<\/h1>/, "404 仍给 SPA 外壳，并带本地化说明");
  assert.match(missingHTML, /<title>Page introuvable — Koinote<\/title>/);
  assert.match(missingHTML, /<html lang="fr"/);
  assert.doesNotMatch(missingHTML, /rel="canonical"|og:title/, "404 不该带 canonical 或分享卡片");
  assert.equal(missing.headers.get("vary"), "Accept-Language");
  assert.equal((await get("/nope?lang=ja")).headers.get("vary"), null, "显式 lang 的 404 内容固定");
  const missingAsset = await get("/missing-image.png");
  assert.equal(missingAsset.status, 404, "不存在的静态文件不能回 200 的 HTML");
  const script = await get("/assets/index.js");
  assert.equal(script.status, 200);
  assert.equal(script.headers.get("x-robots-tag"), null);
  assert.doesNotMatch(script.headers.get("cache-control") ?? "", /immutable/);
  for (const path of ["/assets/index-M4n2K6p_.js", "/assets/style-M4n2K6p_.css"]) {
    for (const method of ["GET", "HEAD"]) {
      const hashed = await worker.fetch(new Request(`https://koinote.app${path}`, { method }), env());
      assert.equal(hashed.headers.get("cache-control"), "public, max-age=31536000, immutable");
    }
  }
  const hashedCached = await get("/assets/index-M4n2K6p_.js", { "if-none-match": '"shell"' });
  assert.equal(hashedCached.headers.get("cache-control"), "public, max-age=31536000, immutable");
  const requestedWithCredentials = await get("/assets/index-M4n2K6p_.js", { authorization: "fixture", range: "bytes=0-2" });
  assert.doesNotMatch(requestedWithCredentials.headers.get("cache-control") ?? "", /immutable/);
  const fallbackHTMLAsset = await worker.fetch(new Request("https://koinote.app/assets/missing-M4n2K6p_.js"), env({
    ASSETS: { fetch: async () => new Response("<!doctype html>", { headers: { "content-type": "text/html" } }) },
  }));
  assert.doesNotMatch(fallbackHTMLAsset.headers.get("cache-control") ?? "", /immutable/);


  // 大小写：前端路由不区分大小写，Worker 不能把能打开的页面判成 404
  const upper = await get("/Pricing?lang=ja");
  assert.equal(upper.status, 301);
  assert.equal(upper.headers.get("location"), "https://koinote.app/pricing?lang=ja");
  const upperSlash = await get("/Docs/MCP/");
  assert.equal(upperSlash.headers.get("location"), "https://koinote.app/docs/mcp");
  const upperEditor = await get("/Editor/AbC");
  assert.equal(upperEditor.status, 200, "应用页参数可能区分大小写，不改写、不判 404");
  assert.equal(upperEditor.headers.get("x-robots-tag"), "noindex");

  // 尾斜杠统一到规范地址
  const slash = await get("/pricing/?lang=fr");
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get("location"), "https://koinote.app/pricing?lang=fr");

  // HEAD 不带正文
  const head = await worker.fetch(new Request("https://koinote.app/pricing", { method: "HEAD" }), env());
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");

  // 公开页的 CSP 仍然生效（安全头在出口统一加）
  const csp = zhPricing.headers.get("content-security-policy") ?? "";
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline'[^;]*;\s*worker-src|script-src[^;]*unsafe-inline/, "script-src 不能放开 unsafe-inline");

  // 语言守卫：内联脚本的哈希必须与 CSP 里放行的一致，否则浏览器直接拒绝执行
  const guardHash = `sha256-${createHash("sha256").update(SEO_GUARD_SCRIPT).digest("base64")}`;
  assert.equal(SEO_GUARD_SCRIPT_HASH, guardHash, "seoGuard.ts 改了脚本却没更新哈希");
  assert.ok(csp.includes(`'${guardHash}'`), "CSP 没有放行守卫脚本");
  assert.ok(zhHTML.includes(`<script>${SEO_GUARD_SCRIPT}</script>`));
  assert.match(zhHTML, /<html lang="zh-CN" data-seo-locale="zh"/);
  assert.ok(zhHTML.indexOf("<script>") < zhHTML.indexOf('<main class="seo-static">'), "守卫要在静态正文之前执行");
  assert.match(missingHTML, /data-seo-locale="fr"/);
  assert.ok(missingHTML.includes(`<script>${SEO_GUARD_SCRIPT}</script>`));

  // 守卫逻辑：按 localStorage 与 ?lang 决定是否隐藏静态正文
  const runGuard = (pageLocale, stored, search) => {
    const classes = new Set();
    const sandbox = {
      document: {
        documentElement: {
          getAttribute: (name) => (name === "data-seo-locale" ? pageLocale : null),
          classList: { add: (name) => classes.add(name) },
        },
      },
      window: { localStorage: { getItem: () => stored } },
      location: { search },
    };
    new Function("document", "window", "location", SEO_GUARD_SCRIPT)(sandbox.document, sandbox.window, sandbox.location);
    return classes.has("seo-locale-mismatch");
  };
  assert.equal(runGuard("zh", "en", ""), true, "存过英文、正文是中文：先藏起来");
  assert.equal(runGuard("zh", "zh", ""), false);
  assert.equal(runGuard("zh", null, ""), false, "没存过偏好时前端按浏览器语言，与 Accept-Language 一致");
  assert.equal(runGuard("ja", "en", "?lang=ja"), false, "显式 ?lang 时前端用参数，不会换语言");
  assert.equal(runGuard("zh", "de", ""), false, "存的是不支持的语言时前端不会用它");
} finally {
  globalThis.fetch = originalFetch;
}

// 路由表与 SEO 分类同步：main.tsx 新增路由却没在 seo.ts 登记，会被当成 404。
// 直接调用 Worker 用的 classifyPath，而不是用正则比对源码文本。
const main = readFileSync(new URL("../spa/src/main.tsx", import.meta.url), "utf8");
const routePaths = [...main.matchAll(/path: "(\/[^"]*)"/g)].map((match) => match[1]);
assert.ok(routePaths.length > 20, "没读到路由表");
for (const path of routePaths) {
  // 动态段换成合法样例：仓库 ID 是正整数，其余随便一个片段
  const sample = path.replace(/\$[A-Za-z]+/g, path.startsWith("/repositories/") ? "7" : "x");
  assert.ok(classifyPath(sample), `路由 ${path} 没有在 worker/seo.ts 或 seoMeta.ts 中登记`);
  assert.ok(classifyPath(sample.toUpperCase()), `路由 ${path} 的大写写法会被判成 404`);
}
// editor 的子路由 $docId 挂在 /editor 下
assert.ok(classifyPath("/editor/doc-1"));
assert.equal(classifyPath("/definitely-not-a-route"), null);

console.log("SEO checks passed");

await import("./_check_pricing.mjs");
await import("./_check_faq_page.mjs");
