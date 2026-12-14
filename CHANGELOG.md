# Changelog

Notable user-facing changes to Koinote are recorded here. The project follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Read a direct answer on whether Koinote supports MCP for AI note-taking, including setup, compatible clients, and how it differs from Notion and Obsidian, on the new /questions/mcp-ai-notes page. (2026-12-13)
- See verified account and non-trashed document totals when available, plus compatible MCP clients, near the top of the home page. (2026-12-12)
- Browse every common question in one place on the new /faq page, which gathers the home page and pricing page answers and is linked from both. (2026-12-12)
- The Agent files row in the footer now also links to /llms.txt and /llms-full.txt, so the public documentation is one click away in plain text. (2026-12-12)
- Compare Koinote with Notion, Obsidian and Logseq on pricing, MCP and agent access, local versus cloud use, and export formats. The comparison pages are linked from the home page and pricing page. (2026-12-12)
- Read the entire public documentation as one plain-text file at /llms-full.txt, for agents and other tools that prefer a single source. (2026-12-12)
- Set up Koinote with Codex, Claude Code, OpenCode or OpenClaw using the new /agents.md guide, and install the Koinote skill from /SKILL.md; both are linked from the home page and footer. (2026-12-12)
- Find short answers about MCP setup, membership, templates, export, version history, the desktop app and WeChat drafts on the new /questions index and its eleven pages. (2026-12-11)
- Start from five free Markdown templates—meeting notes, daily note, weekly review, task list and table—with complete examples, in-browser editing, layout preview, Markdown copy and a one-click start in Koinote. (2026-12-11)
- Choose the right macOS (Apple Silicon or Intel) or Windows x64 installer, verify its SHA-256 checksum, or continue in the browser from the new /download page. (2026-12-10)
- Follow the new WeChat formatting guide, with editor screenshots and a copy-ready HTML workflow for publishing to WeChat. (2026-12-10)
- Explore the expanded MCP knowledge center with setup guides for Codex, Claude Code, OpenCode and OpenClaw, tool and permission details, and a public /llms.txt index. (2026-11-29)
- The home page now shows all five free Markdown templates with a one-line summary and a direct link to each template, plus a link to browse every template. (2026-12-12)

### Changed

- Frequently asked questions now use the same collapsible list on the home page, MCP guide, AI assistant guide, pricing page and /faq. The first answer starts open, and every other answer expands by click or keyboard. (2026-12-12)
- The footer is now split into four balanced columns, with documentation and agent entry files in their own column and consistent section headings. (2026-12-12)
- The pricing page now shows the free and lifetime plans as equal-height cards with both benefit lists expanded, labels the lifetime plan as recommended until it is active, and keeps a single currency selector. Its cinnabar buttons include a darker background for the lifetime upgrade link in dark mode to make the white text easier to read. (2026-12-14)
- The home page now highlights free sign-up as its only primary button; login, the sample writing and download actions use secondary styles, and the explanatory small print is easier to read. (2026-12-12)
- Open the Pricing page directly from the desktop or mobile navigation. (2026-12-12)
- Authors can now allow or stop readers from copying a shared document into their own Koinote. Signed-in readers with full access can copy only while the author allows it, and password-protected shares keep their password. (2026-12-10)
- Search now appears first on the mobile Hub, which also adds task-based Skill collections for revision, research notes and product decisions. (2026-12-10)
- Public pages load only the selected language dictionary and cache fingerprinted scripts and styles, so first visits download less code. (2026-12-10)
- The home page and MCP guide now answer common questions about the product, free and lifetime access, setup and permissions, with matching question-and-answer data for search results. (2026-12-08)
- Hub skill details can show the repository's usage notes, and only entries that pass the quality check are opened to search indexing. (2026-12-05)
- The in-app AI assistant is now presented as the built-in AI assistant on public pages and guides—still called Koi AI in the app—and its guide has moved to /docs/ai-assistant. (2026-12-04)
- The home page now presents Koinote as a personal AI knowledge-document library for Markdown writing and organization, with MCP access that lets agents search, read and edit documents, and removes the outdated bring-your-own image host claim. (2026-11-30)
- The pricing page now shows localized prices and free and lifetime benefits directly in the initial HTML, with clearer limits and credit rules; the outdated personal LLM channel FAQ was corrected. (2026-11-29)
- The Hub directory now explains its sources, categories, Clone/Fork and installation requirements in all four languages, and distinguishes tasks by use case. (2026-11-29)

### Fixed

- Opening an internal page from the footer or header now starts at the top instead of keeping the previous page's scroll position; in-page links still jump to their section, and switching language no longer scrolls back to the top. (2026-12-12)
- The pricing page no longer shifts while prices load on slow connections; space is reserved before the response arrives. (2026-12-10)
- Language-specific links such as /?lang=en now point search engines and shared links to the matching localized page instead of the default page. (2026-12-01)

## [1.1.29] - 2026-11-23

### Added

- Imports keep running when you switch pages and can resume after an interruption without creating already-imported documents again. An import stops automatically if the signed-in account changes, so nothing is written to another account.

### Changed

- Images removed while editing are kept for 30 minutes, so undo or pasting them again restores them. When saving keeps failing, the editor shows the reason.
- Each account has a limit on cloud documents (10,000 by default, including trash) and folders (1,000 by default), with guidance on cleaning up when it is reached. The desktop app defers only the affected items and keeps syncing other changes.
- A busy shared page now shows a retry prompt instead of reporting that the content does not exist.

### Fixed

- On desktop, clearing the image cache no longer removes original images that the cloud has not yet confirmed, and images whose upload period expired are uploaded again from the local original.
- Desktop sync no longer treats early uploaded images as missing or uploads them again.
- Local backups of unsaved drafts are kept per account: signing out clears only that account's backups, and switching accounts no longer shows the previous account's cached content.
- A failed image upload releases the storage it reserved, and uploaded images stay visible during backend maintenance.

## [1.1.28] - 2026-11-17

### Added

- Apply an image generated by Koi AI as the article cover, with approval based on conversation permissions and undo support. Applying an existing image does not generate it again or charge image-generation Credits again; conversation model usage is billed separately.

### Changed

- Include generated-image details in follow-up context so Koi AI can identify the image to use as a cover.

### Fixed

- Preserve the generated image's aspect ratio when applying a cover and preparing a WeChat draft.
- Keep publication previews compatible with existing receipts so repeated confirmations reuse the same send result and charge.

## [1.1.27] - 2026-11-16

### Added

- Koi AI can generate, edit, enable and disable article GEO hidden summaries, with approval based on conversation permissions and undo support. Draft generation uses usage-based Credits; rejection or undo does not refund generation costs.
- Prepare publication previews for WeChat drafts, X Articles and custom channels in chat. Review saved content, destination and cost before confirming a send. WeChat only saves drafts.

### Changed

- Improve discovery of installed Skills and selection for writing tasks such as title suggestions, with better task stability for larger Skill libraries.

## [1.1.26] - 2026-11-14

### Added

- Koi AI can explain Koinote features and where to find them, and recommend Skills using public Hub descriptions and current compatibility, with links to installation previews and Skill management.

### Changed

- Execution records now appear above replies, with refined collapsible cards, Skill labels and a step timeline. Consecutive matching actions and statuses show a repeat count; failures and retries remain separate.
- Skill recommendation links open inside the app. Installation explains how to enable automatic Skill use when it is off, so new tasks can load Skills as needed.

## [1.1.25] - 2026-11-14

### Added

- Each Koi AI turn keeps a collapsible execution record after completion, including steps, failures, retries and loaded Skills, with earlier steps available for longer records.
- Skill records explain that loading does not guarantee every rule was followed and remain visible beside article change proposals.

### Fixed

- Improve internal parsing of existing task constraints in follow-up conversations to reduce format-check failures, with clearer error messages.

## [1.1.24] - 2026-11-14

### Changed

- Koi AI supports nine reviewed, independent writing Skills from dbskill, preserving their original instructions and reference files. Skills requiring local scripts, local file access or external credentials remain restricted.
- Installation previews explain unavailable Skills and prevent selecting incompatible ones. Hub installability badges, filters and counts now follow the same current compatibility rules.

### Fixed

- Adding a README or other attachments no longer removes reviewed dependency restrictions. These restrictions cover local imports, cached confirmations, existing installations and new tasks; running tasks retain their snapshots.
- Sensitive files are isolated by Skill package, so an unsuitable package no longer blocks independent Skills in the same collection.

## [1.1.23] - 2026-11-13

### Changed

- Hub adds an “Installable in Koi AI” filter that works with search, source and category filters, while continuing to prioritize writing, knowledge management and research Skills.
- Identical Skill copies from the same repository are grouped for preview and installation, with clearer installation status, supported entry points and availability explanations.
- Skill availability reflects compatibility rule changes while running tasks retain their pinned versions. Temporarily unavailable Skills can also be switched off.

### Fixed

- Fixed duplicate storage quota charges for previously installed copies of the same Skill.
- Temporary GitHub check failures preserve existing results. Repositories awaiting confirmation show a clear status and can be checked again after recovery.

## [1.1.22] - 2026-11-13

### Changed

- Koi AI can generate article covers with in-chat previews and downloads. Each successful image costs 20 additional Credits, billed separately from text usage, and does not replace the article cover automatically.
- Combined image and writing requests retain both results, with clearer slow-generation, retry and billing status messages.
- Older clients receive installation guidance for GitHub link entries, and repository discovery re-evaluates previously skipped sources under the link collection policy.

## [1.1.21] - 2026-11-13

### Changed

- Hub supports GitHub link entries. Installation fetches and previews Skills from GitHub before saving them to your private cloud Skill library.
- System mirrors with publicly accessible sources become links. Installed Skills are preserved and can check GitHub for updates.

## [1.1.20] - 2026-11-12

### Changed

- Hub prioritizes verified repositories containing at least one installable Skill and marks them as installable in Koi AI. Uninstalled entries now clearly say “Install to Koi AI”.
- Automatic discovery prioritizes writing, knowledge management and research Skills and categorizes repositories by use. If an upstream update is no longer installable, the saved version is retained with an explanation.

### Fixed

- Fixed missing or repeated repositories during pagination when compatibility results change. Skill collections are analyzed faster, reducing waits and timeouts.

## [1.1.19] - 2026-11-12

### Changed

- Refined Skill installation previews with collapsed licenses and an always-visible confirmation button. Hub repositories group Clone, Fork and sync actions in one menu and display operation progress.
- Hub Skill entries show installed status and partial installation counts. Settings and status failures can be retried, and signing in resumes the installation preview.

### Fixed

- Disabled installations now count toward installed status. Slow or failed status requests no longer block previews, and Skills are analyzed only after installation permission is confirmed.

## [1.1.18] - 2026-11-12

### Changed

- Migration confirmation now re-reads only selected Skills and reports repository scan timeouts. Delayed installation responses can be checked or safely retried, and closing the window does not interrupt an installation in progress.

### Fixed

- Large legacy repositories no longer needlessly slow down installation of a selected Skill, and an uncertain server response no longer leaves the dialog waiting indefinitely.

## [1.1.17] - 2026-11-12

### Added

- Accounts included in the rollout can preview and install Koi Skills from folders, GitHub or Hub, manage and update them in My Space → Koi AI, or choose to migrate their legacy library. Installation, updates and enabling require lifetime membership.
- Filter the Skill library by source and state. Installation previews show licenses, compatibility and specific validation issues, with direct links to settings and installation.

### Changed

- Bottom-panel chat and the article sidebar can load enabled, compatible Skills as needed. Each task uses a fixed version; article changes still go through review.
- Signing in from Hub retains the selected file, filters and page anchor before opening the installation preview. Repositories without a Skill entry explain why installation is unavailable.

### Fixed

- Article polishing continues through editing and review instead of ending after an execution plan.
- Canceling folder selection preserves the existing selection without reporting an empty folder.

## [1.1.16] - 2026-11-11

### Changed

- Sign-in returns to the requested in-app page, preserving query parameters and section anchors on web and desktop.

### Fixed

- Desktop authorization returns to valid destinations instead of always opening the editor; invalid targets fall back safely.

## [1.1.15] - 2026-11-11

### Changed

- Koi AI in My Space now uses the app logo, with light and dark theme support.
- View balance and usage expands total balance, reserved credits, available credits, recent activity and top-ups on the same page.

### Fixed

- Switching accounts no longer briefly shows the previous account's Credits balance in the balance card.

## [1.1.14] - 2026-11-11

### Changed

- Koi AI settings now use a compact service overview and clearly explained permission cards, with improved mobile and dark-mode layouts.
- Default permissions show saving progress and allow retrying failed changes. GitHub token editing opens on demand, and canceling clears the draft.

## [1.1.13] - 2026-11-10

### Added

- My Space now includes Koi AI settings for platform service configuration, default permissions for new sessions, GitHub credentials and a shortcut to Credits.

### Fixed

- GitHub credentials show clear membership requirements and separate loading, saving and removal errors. Failed loads can be retried, and switching accounts clears the previous account's credential state.

## [1.1.12] - 2026-11-10

### Added

- GitHub-backed Skills/Agent Hub repositories can refresh in one click and before Fork/Clone. Archived, disabled or unavailable upstreams are marked while their last usable snapshot stays accessible; personal forks and edits are preserved.

### Changed

- Koi AI clears the composer immediately when Enter or Send submits a message. Failed sends restore the original text, while later responses preserve any new draft typed during sending.

### Fixed

- Forks recheck cloud sync before creating a copy. Disabling sync during preparation prevents a new copy and shows how to enable sync again.
- Public archives are read anonymously at a fixed SHA without consuming the shared anonymous REST API quota. Archive rejections no longer blame saved tokens or repeat GitHub checks. Fork credential and license notices remain visible after navigation and can be dismissed.
- Public repositories download new archives anonymously at a fixed SHA, preventing contents made private during refresh from reaching public snapshots. Unreadable credentials fall back to public access for sync, Fork and Clone with a reminder to save credentials again. Publication license mismatches are distinguished from upstream license changes.
- Fork/Clone can use the saved public version when upstream license or identity checks reject an update. Operations and downloads detect republication at the same file revision to prevent license mismatches. Private-source notices also apply correctly to unpublished personal copies.
- Fork/Clone now prepares snapshots from the server’s current upstream state, so stale page status cannot skip updates or block saved copies. Independent copies explain why sync is unavailable; license and source identity errors, Fork confirmations and private upstream notices are clearer.
- Fork/Clone reuse prepared snapshots instead of checking GitHub twice, and manual sync preserves uncertain request IDs. Authenticated missing-source responses are confirmed anonymously before marking an upstream unavailable; public update and personal-fork notices now match the behavior.
- Late repository sync, Fork and Clone responses no longer affect a different repository or account after navigation, open an old download dialog, or redirect to an earlier operation's result.
- GitHub refreshes now share bounded concurrency and coalesce overlapping requests for the same repository. Rejected saved tokens can fall back to anonymous access for public repositories instead of blocking sync, Fork or Clone.
- Personal copies that do not need upstream updates skip refresh before credential or legacy GitHub identity checks. Clone retries reject replaced snapshots without increasing the clone count.
- Clone conflicts reload the current snapshot for a successful retry, including archived sources and ordinary shared repositories. Personal refreshes recheck cloud sync before committing, and concurrent Fork retries return the original completed copy despite upstream changes or failures.

## [1.1.11] - 2026-11-07

### Changed

- Koi starts and resumes tasks more promptly. Messages stay visible while they are being sent, including when the article panel refreshes.
- Replies arriving in a background tab preserve the scroll position of the conversation you are reading.
- GitHub imports distinguish temporary outages from unavailable repositories and show when to retry. Automatic repository discovery retries brief search failures, and completed updates remain successful if cleanup times out.

### Security

- Shared system repositories require explicit public visibility from GitHub before their contents can be imported or refreshed.

## [1.1.10] - 2026-11-04

### Changed

- The article sidebar groups each revision with its preview and undo action. Start with a shortcut to polish wording, check spelling or tighten the opening.
- Koi submits one complete revision for each editing request and finishes when you approve it. A theme change no longer blocks approval or undo. If the title or body has changed, Koi protects the newer edits.
- Longer tasks can keep paging through documents. When a run reaches its limit, Koi reports the changes already applied and flags the remaining work as unverified.

## [1.1.9] - 2026-11-03

### Added

- Use Koi AI to edit the current article with other documents as references. Preview changes and undo them when needed.
- Open Koi from the document organization menu, edit the suggested instruction and send it. Review proposed moves, approve them and undo applied moves.

## [1.1.8] - 2026-10-26

### Changed

- AI optimization, organization and GEO summaries now use administrator-managed platform channels with the existing credits rules. Personal LLM channel settings have been removed from the client.
- Article optimization and GEO summary requests explicitly confirm platform credit usage, preventing older clients from silently switching from personal channels and charging credits. Upgrade the client to continue using these features.

### Added

- The web admin console now manages text and image channels, including models, endpoints and encrypted API keys. Saved settings apply to new requests immediately.

### Fixed

- Admin settings no longer show stale values when saving overlaps with a refresh. Channels with unreadable credentials can still be disabled or recovered by replacing the key.

## [1.1.7] - 2026-10-25

### Added

- Find and replace in the current document body with Cmd+R on macOS or Ctrl+R on Windows. Replace one match or all matches, including with empty text; the document title is kept unchanged.
- Replacement preserves surrounding formatting and supports undo and redo. The current match stays on the same text when earlier matches are added or removed, including overlapping matches and large documents.

### Fixed

- WeChat draft sync no longer caps the number of article images. Images are processed in batches, so articles with more than 20 images are no longer rejected by Koinote's previous limit.

## [1.1.6] - 2026-10-15

### Changed

- Deleting a folder now deletes its subfolders too and moves the documents inside to trash. Restored documents return to the deleted folder's parent. The confirmation states how many documents are affected.
- AI organization now removes folders it leaves empty, along with ancestors that become empty, and restores them on undo. Unrelated empty folders are kept.

### Fixed

- After applying or undoing AI organization, the dialog shows the result with Done and New run instead of returning to "Generate preview".
- On desktop, deleting documents with changes not yet synced to the cloud first syncs them; if that is not possible (offline or sync failing), it explains what would be lost and asks for confirmation instead of silently dropping new documents or edits.
- Desktop sync no longer gets stuck when a deleted document was edited on another device; the latest version moves to trash.

## [1.1.5] - 2026-10-14

### Added

- AI organization opens with a document tree to pick exactly which documents to organize. Folders select everything inside them; unorganized documents and documents in automatic date or activity folders are picked by default, including previously organized ones.

### Fixed

- AI organization no longer keeps automatic date or activity folders. They are never offered as destinations: new topics the model nests inside them are created outside instead, and suggestions that only keep a document in such a folder need manual review. Emptied folders are removed on apply and restored on undo.

## [1.1.4] - 2026-10-14

### Changed

- AI organization previews now show the cleanup of empty automatic date folders and explain removal on apply and restoration on undo.

### Fixed

- AI organization previews and application now remove empty automatic date folders, with the original structure restored on undo. Manual or repurposed topic folders and folders containing excluded or trashed articles are preserved. Existing previews gain cleanup without regeneration.

## [1.1.3] - 2026-10-14

### Added

- Desktop release announcements now offer an Upgrade now button that opens the update flow directly. The button only appears for a newer release on supported desktop clients; pending clicks are retained while the updater loads, and manual checks join an ongoing background check.

### Fixed

- AI organization now distinguishes automatic date/activity folders from topic classifications, so earlier automatic filing no longer serves as a confirmed example that encourages retaining the old destination.

## [1.1.2] - 2026-10-14

### Changed

- AI organization now previews the resulting folder tree with search, collapsible folders, whole-row dragging between folders, sibling reordering and new subfolders. Up/down buttons also support keyboard and touch interaction.
- Expand articles in the tree to edit tags, choose destinations and inspect suggestions. Collapsible tag management supports bulk additions, removals, renaming and merging for checked articles. Changes are saved when the preview is applied.

### Fixed

- Sidebar reordering and ordinal renumbering no longer block undoing folders and tags. Position restoration compares relative order and preserves subsequent manual changes.
- Applying a preview checks only the relative order of unchecked anchors and reports a conflict when those anchors change. Order-only changes no longer update article activity timestamps.
- Preview edits use functional state updates, and reordering buttons retain keyboard focus.

## [1.1.1] - 2026-10-14

### Changed

- AI organization now allows at most two requests per batch and increases the output allowance after truncation. Timeouts, three consecutive batches without valid suggestions, or a failure rate of at least half after six batches preserve a partial preview; unfinished items stay unchecked, and only valid suggestions are billed.
- AI organization is now an option alongside the existing strategies in the Organize documents menu, restoring the single sidebar entry.

### Fixed

- AI organization previews distinguish rejected requests, rate limits, and provider unavailability, with troubleshooting guidance. Only status codes are displayed, never raw provider error contents.
- AI organization preserves other results when a batch is rejected by content or request limits (400/413/422), without charging platform credits for that batch. New retries for empty OpenAI responses are limited to organization, preserving other AI features’ request counts.
- Document organization now accepts a single complete JSON result wrapped in explanatory text, including citations and Markdown links, retries malformed batches and preserves other batches when a retry fails. Affected documents keep their original folders and tags and remain unchecked for review; failed attempts do not consume platform credits. Deletion checks also run before the provider's internal retries.

## [1.1.0] - 2026-10-14

### Added

- One-click content organization proposes folders and tags in an editable result preview, skips previously organized documents by default, supports explicit reorganization, and preserves article content and covers. Undo skips later changes and lists affected titles; batches with no valid suggestions cost no platform credits. Desktop clients sync before analysis and cache tags for offline display.

### Changed

- AI title suggestions now draw on the article body, compare distinct angles with the original and include source-checked quotes plus concrete tradeoffs. High scores no longer suppress alternatives; long articles use bounded, distributed samples and suggestions stay in the existing review panel.

### Fixed

- Invalid or duplicate AI title candidates are now discarded individually, preserving valid alternatives and allowing body and structure reviews to complete even when all title candidates are rejected.
- Applying AI optimization suggestions now preserves the article's current cover image, mode, ratio and prompt, including individual suggestions, Apply all and repeated requests, so subsequent edits no longer save a cleared cover.
- Skills/Agent Hub discovery now has five daily execution windows to retry missed or interrupted runs. Actual imports continue past the first 100 candidates toward the daily limit of 20, resume from saved results and retain existing safety and license checks; previews remain limited to 100 candidates.

## [1.0.0] - 2026-10-12

Koinote 1.0.0 is the first stable release for the web and macOS / Windows clients.

### Added

- Skills/Agent Hub adds public Clone, member-only private Fork, Stars and GitHub imports with original attribution and licenses. System repositories use private R2 storage, refresh daily and discover up to 20 new popular Skills repositories per day. Updates check repository identity, licenses and sensitive content; failures preserve the previous snapshot and support retries.
- Development/AI configuration sync now includes DeepSeek Harness under Coding agents, scanning default `.dsh` settings and profiles; credentials restore with owner-only access on macOS/Linux, while skills and AGENTS.md belong to the separate repository.
- Skills/Agent and configuration sync menus now offer Copy for AI Agent with the MCP endpoint, read-only credentials and local merge instructions; configuration handoff uses a temporary credential scoped to one snapshot revision without sharing the migration password.
- Local restore for Skills/Agent and development configurations maps known configuration locations across Windows, macOS and Linux, previews destinations and rejects path conflicts before writing; existing backups work without re-uploading.
- Skills/Agent repository MCP now includes history browsing, revision restoration and storage queries, supports uploads up to 5 MiB and bounded chunked file reads, and uses a separate connection configuration alongside document MCP.
- My Space now separates Skills/Agent repositories from encrypted development/AI configuration snapshots, with one-click local uploads, file selection and previews, sensitive-data filtering, and confirmation before restoring local files.
- My Space settings now let you allocate extra Agent repository capacity directly from personal storage, apply changes immediately, and reclaim unused capacity. Account storage details show the reserved allocation, while existing files and history remain protected.
- Publishing now supports per-account switches for WeChat, Zhihu, and X, plus custom HTTPS API platforms with a documented JSON contract; the retired Juejin destination is no longer offered.
- Documents can save default, article-image, or AI covers with custom ratios and reuse them when syncing to X, Feishu, and WeChat. Switching documents restores the previous reading position. AI generation also accepts a previewable, replaceable reference image without saving it to the article.
- Added Shift/Ctrl multi-selection, keyboard navigation, and bulk move/delete to the document tree. Added editor tab actions for closing related tabs and creating a new document.

### Changed

- AI optimization improves the existing title assessment, paragraph edits and structure analysis with reader fit, reasons to click, opening continuity and promise delivery. Whole-article findings guide concrete edits for weak relevance, missing logical connections and empty phrasing. Paragraph editing shares chunk calls with proofreading, preserves author voice and labels title scores as editorial judgments.
- Unlocked configuration revisions can be synced again on the same page without re-entering the password; refreshing or changing the cloud revision requires unlocking again. The public repository directory is now named Skills/Agent Hub. Skills/Agent Hub adds topic navigation, system/community filters, full-directory search and 12 repositories per page. Compact cards emphasize purpose and authors, with horizontal topic navigation on mobile and a README-first detail page. Markdown previews use GitHub-style headings, tables, task lists and highlighted code, safely render embedded HTML, and resolve snapshot-relative links and images. A source view remains available. Hub filters survive detail-page navigation and reloads; withdrawing and republishing keeps the selected repository category. Hub search handles malformed URL parameters safely, and failed refreshes reload the current list instead of fetching the next page. My Space places the Skills/Agent Hub button beside Settings; the New repository menu offers Create directly and Import from GitHub, including for an empty repository list.
- Enabling Skills/Agent repositories no longer requires a token. Repository tokens live in My Space settings, separately from document MCP tokens; Copy for AI Agent guides you there only when a usable read/write token is missing. Skills/Agent file contents, retained history, public snapshots and GitHub imports now use private Cloudflare R2 storage; existing content migrates after upload and integrity verification. PostgreSQL retains metadata and permissions, and Forks retain independent references. Move curated GitHub Skills repositories into an independently owned system catalog, excluding them from administrators’ personal quotas and slots while preserving original attribution and public URLs. Admins can list, withdraw and republish system entries.
- Desktop sync checks cloud updates at startup, on reconnection and window focus, and every 30 seconds while visible. Only local changes trigger uploads; unchanged or failed background checks stay quiet, and hidden windows do not poll.
- Updating an older development/AI configuration snapshot removes Agent files such as `CLAUDE.md` and `.claude/skills/*` from that snapshot. Export those files or upload them to an Agent repository before updating; local files remain unchanged.
- WeChat draft sync reuses uploaded article images by account and image content, reducing repeat-sync and retry delays without changing image quality or covers. Existing clients need no update.

### Fixed

- Fixed local configuration restore for HOME aliases, Windows path casing and external configuration roots, preserved valid Unix filenames and prevented case-folded remapping; all configuration writes start private and paths are checked before creating directories.
- AI sync no longer copies existing long-lived repository tokens; configuration grants can be revoked and follow account/desktop session invalidation, unavailable clipboards offer manual copying, and large envelopes require whole downloads.
- Fixed DeepSeek Harness sync to exclude its actual `storages` runtime directory and record Unix `0600` credential permissions in downloaded and encrypted ZIPs, so extraction preserves the permissions Harness requires.
- Hardened local sync: detect multiline cookie credentials, reject Unicode-equivalent destination paths, retry clipboard writes without issuing new credentials, refresh metadata after unlocking, and bound repository transfer batches while preserving special ZIP entry names.
- Fixed shifting buttons and unclear upload status during Skills/Agent sync, and false sensitive-content warnings for cookie-clearing examples in Cloudflare skills.
- Browser history restore now asks for explicit confirmation before restoring sensitive content and displays failures, including revision conflicts. MCP file updates also retain repository and revision audit details. OpenClaw setup now saves environment references before probing the connection.
- Repository restores now reject sensitive historical content for Agent tokens, complete MCP replacements require explicit `replaceAll`, oversized requests return 413, and Claude Code/OpenClaw configurations preserve environment references instead of storing tokens.
- When token creation reaches the limit, explain that document MCP and Agent repository tokens share 20 active slots and link to the other token settings page.
- Desktop sync now preserves document moves made during a cloud refresh, retries failed startup syncs on reconnection, and honors manual sync requests received while an automatic sync is running. Desktop sign-in now recovers interrupted refresh attempts, prevents concurrent profile updates and delayed requests from replacing credentials, and offers retry guidance when the system credential store is unavailable. Signed-out users can still access login and local mode while offline or during server outages. Old access tokens now expire within 60 seconds of rotation; account mismatches offer reauthorization while preserving local documents.
- Custom platform sync now omits the optional cover field when no cover is set, avoiding empty-URL validation failures. API sync sends the title separately without adding it to Markdown or HTML bodies, preventing duplicate titles downstream.
- Covers selected in WeChat draft settings now persist with the article. Failed saves reuse uploaded images on retry, and desktop cleanup preserves images still referenced by covers, article bodies, or conflict snapshots after sync.
- Fixed WeChat draft timeouts for image-heavy articles with bounded parallel uploads, gateway heartbeats, and relay connections that expire only when idle. Existing clients remain compatible.
- Fixed missing titles after cover load failures, stale default-cover titles, duplicate X cover images in article bodies, stale WeChat draft covers, and Feishu cover failures blocking body sync. Cover metadata now has size and storage quota limits.
- Batched tree mutations now share document revision checks and preserve image reclamation during permanent cleanup.

## [0.7.0] - 2026-09-01

### Added

- Lifetime members can bind up to five verified WeChat Official Accounts, choose a default, and save formatted articles to the selected account's draft box. Covers can use the Koinote default, an article image, or an AI-generated image at 20 credits per successful generation.
- Added member-only AI optimization with Git-style title/body diffs, individual or bulk apply/dismiss actions, a 0–100 title score, and model-requested alternatives when the score is below 60. Reviews separate editorial changes from AST-validated Markdown layout changes and score hierarchy, readability, emphasis, rhythm, modules, and mobile presentation.
- Lifetime membership now grants 1,000 credits. Built-in reviews cost 1 credit per 2,000 actual tokens, with Stripe packs of 3,000, 10,000, and 30,000 credits.
- Added encrypted BYOK channels for OpenAI-compatible and Anthropic Messages APIs; BYOK reviews do not consume credits.
- Added smart date-based and activity-based organization for documents outside manually managed folders, with adaptive month/week grouping and confirmation before bulk moves.
- Added an administrator server-status dashboard for host CPU, memory, load, disk, uptime, and network throughput, using read-only host metrics in production.
- Added a localized 15-template gallery when creating documents: five offline-ready templates are free, including todo lists and flexible tables, while Lifetime members unlock ten advanced templates including daily and weekly reports, OKR, KPI, writing, product, research, and technical workflows.
- Added in-document search with `Cmd+F` on macOS and `Ctrl+F` on Windows/Linux, highlighted matches, result counts, and wraparound previous/next navigation.
- Added localized native desktop menus, a shortcut reference dialog, quick document opening, global search, tab navigation, numbered tab selection, document creation/closing, manual save, and panel toggles.
- Added a member-only AI-generated hidden GEO summary for WeChat exports. Summaries are saved per document, remain editable and reusable, warn when the article changes, and clearly disclose the platform-policy risk before use.

### Changed

- AI optimization now closes after submission and continues as a persisted background task. A title and six-dimension diagnosis wave feeds a second wave of whole-document developmental editing and body-chunk review, with at most three concurrent model calls. Each stage persists progress and partial results, validation retries only the failed subtask, and users can run a focused second-pass deep analysis for any structural dimension. The added whole-document context can increase built-in-model input-token usage compared with the previous review pipeline; charges continue to use provider-reported actual tokens.
- AI optimization results now remain available when the article changes during a review, with a warning that suggestions may not reflect the latest version. Suggestions whose source text still matches can be applied individually, while one conflict no longer invalidates the entire review.
- WeChat export now tunes page padding, paragraph rhythm, line and letter spacing, and heading/body sizes for mobile reading while preserving the default font and each theme's visual identity.

### Fixed

- Stripe webhooks now acknowledge events belonging to other applications on a shared account, including events created with a different Stripe API release train, while preserving strict Koinote checkout verification.
- Improved Word export with explicit A4 typography, heading hierarchy, nested lists, real hyperlinks, styled quotes and code blocks, bounded images with captions, stable tables, and page numbers instead of relying on Word defaults.
- Kept headings immediately after block images separate across repeated Markdown saves, and repaired legacy escaped headings when documents open.
- PDF export now uses one clear action and saves a paginated, searchable PDF directly to the chosen file on desktop; a dedicated print snapshot prevents long documents from being clipped to the editor viewport and keeps document layout separate from application chrome.
- Desktop Bearer sessions can now load and manage AI settings, BYOK channels, credits, reviews, and credit checkout instead of being rejected by the desktop endpoint scope.
- Credits checkout now uses a live-mode Stripe Product, and deployments reject test/live Product mismatches before they reach users.
- Credits checkout now supports the same USD, CNY, EUR, and JPY choices as membership, allowing Stripe to expose eligible local methods such as WeChat Pay for CNY.
- AI optimization changes now reconcile the desktop revision and remote snapshot after apply, preventing a successful review from leaving the client in a false sync-error state.
- Replacing a pending desktop image with its uploaded URL now preserves the editor scroll position instead of jumping upward.
- Desktop sharing now syncs the current draft first and immediately persists the returned share state locally, so enabling or revoking a share no longer appears to do nothing.
- Desktop shortcuts and native menu accelerators no longer act on documents behind modal dialogs; save conflicts now replace the AI optimization panel with the visible conflict resolver.
- Desktop sync now queues a follow-up pass when edits arrive during an active image-upload sync, avoiding delayed save or sync errors after successful uploads.
- Desktop save failures now distinguish revision conflicts from offline or network errors, retain retryable drafts without silently restoring stale backups, and expose clearer accessible status feedback.
- Sync updates, image uploads, and tab switches now preserve cursor and scroll positions without rebuilding unaffected editor content, including after an editor tab is remounted.
- Native export menu actions now run the selected format directly, and `Cmd/Ctrl+/` toggles the shortcut reference closed instead of only opening it.
- Desktop document and folder drag-and-drop now works across WKWebView and WebView2 by disabling Tauri's native file-drop handler that intercepted HTML5 target events, which also restores drag-to-upload for images. Tree payloads no longer insert JSON into the editor, external files dropped outside the editor cannot navigate the app away, unknown payloads are rejected before moving anything, cross-window targets highlight correctly, and cancelled drags no longer leave stale state.
- `Cmd/Ctrl+W` and new-document shortcuts now work while the editor body is focused without firing inside form fields or through modal dialogs.

## [0.6.0] - 2026-08-17

### Added

- Added multilingual in-app announcements: every release automatically highlights user-facing upgrades, while administrators can publish manual notices translated server-side into English, Chinese, Japanese, and French.
- Added a fully local desktop mode with no account, password-derived encryption for documents, folders, and images, and a hard network block. After signing in, users can verify the local password and copy a detached snapshot into normal account documents.
- Added a Tauri 2 macOS / Windows alpha with PKCE system-browser sign-in, OS-keychain tokens, local-first SQLite documents and images, deferred uploads, a bounded image cache, and conflict recovery.
- Added a website download entry backed by GitHub Releases for macOS Apple Silicon, macOS Intel, and Windows x64 installers.
- Added signed desktop auto-updates with startup checks, a manual action, progress, and restart-to-install support.
- Desktop clients now check for updates every six hours, retry transient failures after 30 minutes, and catch up when the app returns to the foreground or reconnects.
- Added foreground remote-change detection for web and desktop: clean documents update automatically, while concurrent local drafts trigger an explicit conflict prompt.
- Added encrypted six-hour PostgreSQL backups to private R2 with retention, health checks, alerts, and a documented recovery drill.
- Added self-service account deletion with detached Stripe records still visible to administrators, privacy-preserving MCP activity logs, and bounded line-by-line version diffs against current or retained versions.

### Changed

- The desktop client now opens to a focused local-first workspace with continue-writing, recent documents, quick actions, sync status, and offline availability instead of the website landing page.
- Markdown import validates large batches, decompresses ZIPs off-thread, compresses images over 10 MB, limits concurrency, and releases orphaned uploads after failures. The Terms now clarify Lifetime, fixed 10 GB storage, future AI eligibility, account deletion, and refund boundaries.
- macOS 26 builds now use a native Icon Composer asset; older macOS and Windows keep their normal fallback icons.

### Fixed

- In-app announcements no longer block service startup when bundled content is invalid, can be dismissed locally if read-state saving fails, and can be withdrawn by administrators without erasing release history. Optional translation configuration no longer blocks unrelated deployments.
- Pressing Enter to confirm a Chinese, Japanese, or Korean IME candidate in the document title no longer moves focus into the body; ordinary Enter keeps the existing title-to-body shortcut.
- Account deletion and Checkout cleanup now verify expired sessions with Stripe, preserving completed payments until their webhook is recorded. Local-mode imports stream through bounded staging batches and commit atomically, and user text containing `$` is no longer altered in account or version-history messages.
- Stripe Checkout now keeps one payable session per user and securely returns desktop payments through `koinote://`.
- Word/PDF exports use the same-origin image proxy; desktop image failures no longer block unrelated sync, errors are visible, cache origins are trusted, and exports include pending local images.
- Fixed desktop Admin and MCP-token requests being rejected by the desktop Bearer allowlist, restored the Docs and Pricing navigation, and routed web-only account-security actions to the system browser instead of letting them fail with 403. Copied invitation and document-share links now use the configured website URL instead of a Tauri-local address.
- Desktop trash now supports permanent deletion with one native confirmation, while the web keeps its typed-title safeguard; deleted local drafts and unreferenced offline images are cleaned up.
- macOS Apple Silicon and Intel release bundles now receive a complete ad-hoc signature and are
  verified from inside the generated DMG, preventing Gatekeeper from reporting a broken partial
  signature as a damaged application.
- Desktop release builds now validate and embed the complete updater public key before signing platform update artifacts.

## [0.5.0] - 2026-08-15

### Added

- Global title and body search with `⌘K` / `Ctrl+K`, result highlighting, and MCP search snippets.
- Markdown, folder, and ZIP import plus a re-importable full export containing documents and images.
- Richer sharing with OpenGraph previews, read counts, and “Copy to my Koinote.”
- Password recovery, password changes, session revocation, and a mobile document drawer.
- Public MCP, version-history, Pricing, and Changelog pages.

### Changed

- MCP tokens can be permanent or edited after creation; documentation now covers Codex, Claude Code,
  OpenCode, OpenClaw, WorkBuddy, and other Streamable HTTP clients.
- Publishing export now supports WeChat, Zhihu, and Juejin, while document history, trash, and Agent
  safety snapshots offer clearer recovery controls for lifetime members.
- Admin analytics now includes privacy-preserving funnels and D1/D7/D30 retention.

### Fixed

- OpenGraph metadata safely preserves `$` sequences in shared-document titles and summaries.

## [0.4.0] - 2026-08-13

### Added

- Lifetime members can let scoped MCP clients read and edit documents with revision conflict checks.
- Document history, recovery snapshots, trash, and restore flows protect browser and Agent edits.
- Stripe membership payments can trigger durable, privacy-conscious Feishu notifications.
- My Documents and Invite Friends now have dedicated account pages.

### Fixed

- Juejin exports include the document title, and WeChat exports preserve image captions and code-block decorations.
- Document versions protect referenced images, while quota updates remain safe during concurrent uploads and edits.
- Cloudflare Analytics uses a dataset compatible with the Free plan.

## [0.3.0] - 2026-08-12

### Added

- Multi-currency Stripe Checkout for a lifetime membership with 10 GB storage.
- Invitation links reward both users with 500 MB, capped at 5 GB per account.
- Storage usage, membership upgrades, and an administrator statistics dashboard.
- Optional Cloudflare Analytics for edge UV, PV, requests, and bandwidth.

### Changed

- Storage quotas now account for membership and invitation bonuses.
- Temporary WeChat formula images use a separate bounded quota and content-addressed reuse.

### Security

- Checkout fulfillment validates price, currency, product, owner, and `metadata.service=koinote`.
- OAuth redirects, invitation rewards, internal tokens, and Checkout creation received additional safeguards.

## [0.2.0] - 2026-08-11

### Added

- Verified email registration with one-time codes and Cloudflare Email Sending.
- Automated deployment with backend and Worker health checks.
- Per-user image storage accounting and quotas.

### Fixed

- Image cleanup rechecks live references, quota accounting reclaims deleted data, and transient image loads recover.
- Registration no longer consumes a verification code when account creation fails.

### Security

- Verification codes use HMAC storage, transactional consumption, rate limits, and request-size limits.

## [0.1.0] - 2026-08-10

### Added

- Initial open-source release of the React, TipTap, Go, PostgreSQL, and Cloudflare Worker application.
- WYSIWYG Markdown editing, folders, tabs, autosave, code highlighting, tables, tasks, and KaTeX.
- R2 image hosting, protected sharing, and Markdown, HTML, DOCX, PDF, print, and WeChat exports.
- Chinese, English, Japanese, and French interfaces with password, Google, and GitHub login.
