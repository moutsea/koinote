import { recordBrowserGrowthAction } from "../browserAnalytics";
import { authEntryHref } from "../loginRedirect";
import { shareCopy } from "../shareCopy";
import { shareRegistrationHref } from "../registrationAttribution";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Copy, Eye, FileText, LoaderCircle, Lock, LogIn } from "lucide-react";
import {
  ApiError,
  getSharedDocument,
  getShareCopyPermission,
  verifySharePassword,
  type SharedDocument,
} from "../api";
import { createEditorExtensions } from "../components/editor/extensions";
import {
  THEME_SCOPE,
  shareContentClass,
  themeToCSS,
} from "../components/editor/themeCss";
import { interpolate, useI18n, type Locale } from "../i18n";
import { PageContainer } from "../components/PageContainer";
import { InkSeal } from "../components/Ink";
import { useSession, type SessionSnapshot } from "../auth";
import { copySharedDocument } from "../documentTransfer";
import { normalizeLegacyImageAdjacentHeadings } from "../components/editor/markdownImage";
import { notFoundTitle } from "../seoMeta";

const DATE_LOCALE: Record<Locale, string> = {
  en: "en-US",
  zh: "zh-CN",
  fr: "fr-FR",
  ja: "ja-JP",
};

export function SharePage() {
  const { t } = useI18n();
  const params = useParams({ strict: false }) as { token?: string };
  const token = params.token;
  const session = useSession();
  const viewerKey = session.data?.user?.authUserId ?? "guest";

  if (session.isPending) {
    return <Centered>{t.editor.loading}</Centered>;
  }

  // 身份变化时销毁旧阅读视图，也丢弃口令解锁状态和未完成的解锁回调。
  return (
    <ShareReader
      key={`${token}:${viewerKey}`}
      token={token}
      viewerKey={viewerKey}
      revocationVersion={session.data?.revocationVersion ?? 0}
    />
  );
}

function ShareReader({ token, viewerKey, revocationVersion }: {
  token?: string;
  viewerKey: string;
  revocationVersion: number;
}) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  // 口令验证成功后的正文放在本地，优先于查询结果
  const [unlocked, setUnlocked] = useState<{
    document: SharedDocument;
    revocationVersion: number;
  } | null>(null);
  const currentUnlock = unlocked && (
    unlocked.document.isPreview || unlocked.revocationVersion === revocationVersion
  ) ? unlocked.document : null;

  useEffect(() => {
    if (unlocked && !currentUnlock) setUnlocked(null);
  }, [unlocked, currentUnlock]);

  function acceptUnlock(document: SharedDocument) {
    const latest = queryClient.getQueryData<SessionSnapshot>(["session"]);
    if (
      (latest?.user?.authUserId ?? "guest") !== viewerKey ||
      (latest?.revocationVersion ?? 0) !== revocationVersion
    ) return;
    setUnlocked({ document, revocationVersion });
  }

  const query = useQuery({
    queryKey: ["share", token ?? "", viewerKey],
    queryFn: () => getSharedDocument(token!),
    enabled: Boolean(token),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const shared = currentUnlock ?? query.data?.document;
  const needsPassword = !currentUnlock && query.data?.requiresPassword === true;
  const missing = !query.isLoading && (query.isError
    ? query.error instanceof ApiError && query.error.status === 404
    : !shared && !needsPassword);

  // AppShell 不管本页标题（见 seoMeta.pageOwnsMeta），打开成功时由 SharedView 设置。
  // 链接失效时也要换掉，否则站内点进来的会一直挂着上一页的标题
  useEffect(() => {
    if (missing) document.title = notFoundTitle(t);
    else if (query.isError) document.title = `${t.errors.share_unavailable} — Koinote`;
  }, [missing, query.isError, t]);

  if (query.isLoading) {
    return <Centered>{t.editor.loading}</Centered>;
  }

  if (query.isError || (!shared && !needsPassword)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-24 text-center">
        <FileText className="h-10 w-10" style={{ color: "var(--ink-faint)" }} />
        <p role={missing ? undefined : "alert"} className="text-sm" style={{ color: "var(--ink-mid)" }}>
          {missing ? t.editor.sharedNotFound :
            (query.error instanceof ApiError && query.error.code && t.errors[query.error.code]) || t.errors.share_unavailable}
        </p>
        {!missing && <button
          type="button"
          disabled={query.isFetching}
          onClick={() => { void query.refetch(); }}
          className="rounded-full px-4 py-2 text-sm font-medium disabled:opacity-60"
          style={{ background: "var(--cinnabar-soft)", color: "var(--cinnabar)" }}
        >{t.common.retry}</button>}
        <Link
          to="/"
          className="text-sm font-medium hover:underline"
          style={{ color: "var(--cinnabar)" }}
        >
          {t.editor.sharedOpenApp}
        </Link>
      </div>
    );
  }

  if (needsPassword && token) {
    return <PasswordGate key={revocationVersion} token={token} onUnlock={acceptUnlock} />;
  }

  if (!shared) {
    return <Centered>{t.editor.loading}</Centered>;
  }

  return <SharedView key={`${token}:${viewerKey}:${shared.isPreview}`} token={token!} shared={shared} />;
}

function PasswordGate({
  token,
  onUnlock,
}: {
  token: string;
  onUnlock: (doc: SharedDocument) => void;
}) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await verifySharePassword(token, password);
      onUnlock(result.document);
    } catch (err) {
      if (err instanceof ApiError) {
        setError((err.code && t.errors[err.code]) || err.message);
      } else {
        setError(t.auth.requestFailed);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <form onSubmit={submit} className="w-full max-w-sm text-center">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl"
          style={{
            background: "var(--cinnabar-soft)",
            color: "var(--cinnabar)",
          }}
        >
          <Lock className="h-5 w-5" />
        </div>
        <p className="mt-4 text-sm" style={{ color: "var(--ink-mid)" }}>
          {t.editor.sharedPasswordPrompt}
        </p>

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          autoFocus
          aria-label={t.editor.sharePasswordPlaceholder}
          className="mt-4 w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:border-[var(--cinnabar)] focus:ring-2 focus:ring-[var(--cinnabar-soft)]"
          style={{
            borderColor: "var(--ink-line)",
            background: "var(--ink-paper-soft)",
            color: "var(--ink-black)",
          }}
        />

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || password === ""}
          className="mt-4 w-full rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          style={{ background: "var(--cinnabar)" }}
        >
          {busy ? t.auth.processing : t.editor.sharedPasswordSubmit}
        </button>
      </form>
    </div>
  );
}

function SharedView({ shared, token }: { shared: SharedDocument; token: string }) {
  const { t, locale } = useI18n();
  const session = useSession();
  const navigate = useNavigate();
  const [copying, setCopying] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copyDisabled, setCopyDisabled] = useState(false);
  const copy = shareCopy[locale];
  const canCopy = shared.allowCopy === true && !copyDisabled;
  const returnPath = `${window.location.pathname}?lang=${locale}`;

  const extensions = useMemo(() => createEditorExtensions(""), []);
  const normalizedContent = useMemo(
    () => normalizeLegacyImageAdjacentHeadings(shared.content),
    [shared.content],
  );

  // 只读：editable 关掉，但仍用同一套扩展，
  // 这样代码高亮、公式、图片的呈现与编辑器完全一致。
  const editor = useEditor({
    extensions,
    editable: false,
    immediatelyRender: false,
    content: normalizedContent,
    editorProps: {
      attributes: { class: shareContentClass(shared.theme ?? "") },
    },
  });

  // 分享页要和作者编辑区一致：主题跟着文档一起下发
  const themeId = shared.theme ?? "";
  const themeCSS = themeToCSS(themeId);

  const updatedAt = shared.updatedAt
    ? new Date(shared.updatedAt).toLocaleDateString(DATE_LOCALE[locale])
    : "";

  // 不在卸载时恢复旧标题：路由切换时 AppShell 先为下一页设好标题，本页才卸载，
  // 恢复会把新标题覆盖回去。离开分享页后的标题由 AppShell 负责。
  useEffect(() => {
    document.title = `${shared.title.trim() || t.editor.untitled} — Koinote`;
  }, [shared.title, t.editor.untitled]);

  async function copyToMine() {
    const owner = session.data?.user?.authUserId;
    if (!owner || !canCopy || shared.isPreview || copying) return;
    setCopying(true);
    setCopyError(null);
    setCopyNotice(null);
    try {
      const permission = await getShareCopyPermission(token);
      if (!permission.allowCopy) {
        setCopyDisabled(true);
        setCopyError(copy.unavailable);
        return;
      }
      const result = await copySharedDocument({
        ...shared,
        content: normalizedContent,
      }, owner);
      recordBrowserGrowthAction("share_copy");
      setCopyNotice(t.editor.copiedToMine);
      await navigate({
        to: "/editor/$docId",
        params: { docId: result.document.docId },
      });
    } catch {
      setCopyError(t.editor.copyToMineFailed);
    } finally {
      setCopying(false);
    }
  }

  return (
    <PageContainer className="flex-1 py-10">
      <header
        className="mb-8 border-b pb-5"
        style={{ borderColor: "var(--ink-line)" }}
      >
        <h1
          className="kn-heading-cn text-2xl font-bold tracking-tight"
          style={{ color: "var(--ink-black)" }}
        >
          {shared.title.trim() || t.editor.untitled}
        </h1>
        <div
          className="mt-2 flex flex-wrap items-center gap-2 text-xs"
          style={{ color: "var(--ink-faint)" }}
        >
          {shared.ownerName && (
            <span>
              {interpolate(t.editor.sharedBy, { name: shared.ownerName })}
            </span>
          )}
          {shared.ownerName && updatedAt && <span aria-hidden>·</span>}
          {updatedAt && <span>{updatedAt}</span>}
          {(shared.ownerName || updatedAt) && <span aria-hidden>·</span>}
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {interpolate(t.editor.sharedViews, {
              count: new Intl.NumberFormat(DATE_LOCALE[locale]).format(
                shared.viewCount ?? 0,
              ),
            })}
          </span>
        </div>
      </header>

      {themeCSS && <style>{themeCSS}</style>}
      <div className={themeId ? THEME_SCOPE : undefined}>
        <EditorContent editor={editor} />
      </div>

      {shared.isPreview && (
        <section
          className="mt-10 rounded-xl border px-5 py-8 text-center sm:px-8"
          style={{
            borderColor: "var(--ink-line)",
            background: "var(--ink-paper-soft)",
          }}
        >
          <span
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: "var(--cinnabar-soft)", color: "var(--cinnabar)" }}
          >
            <Lock className="h-5 w-5" />
          </span>
          <h2 className="kn-heading-cn mt-4 text-lg font-semibold" style={{ color: "var(--ink-black)" }}>
            {t.editor.sharedPreviewTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6" style={{ color: "var(--ink-mid)" }}>
            {t.editor.sharedPreviewPrompt}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a
              href={shareRegistrationHref(window.location.pathname, locale)}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              style={{ background: "var(--cinnabar)" }}
            >
              {canCopy ? copy.signup : t.editor.sharedReadFull}
            </a>
            <a
              href={authEntryHref("login", locale, returnPath)}
              className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--ink-wash-strong)]"
              style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
            >
              <LogIn className="h-4 w-4" />
              {t.editor.sharedLoginToRead}
            </a>
          </div>
        </section>
      )}

      {/* 分享页自己收尾，不挂全站页脚（见 AppShell 的 FOOTERLESS_PREFIXES）：
          这是给外人读一篇文档的落地页，末尾塞一堆站内导航是喧宾夺主 */}
      <footer
        className="mt-12 flex flex-col items-center gap-3 border-t pt-5 text-center"
        style={{ borderColor: "var(--ink-line)" }}
      >
        <InkSeal className="h-8 px-0.5 text-[10px]" />
        {!shared.isPreview && session.data?.user && canCopy ? (
          <button
            type="button"
            onClick={() => void copyToMine()}
            disabled={copying}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            style={{ background: "var(--cinnabar)" }}
          >
            {copying ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copying ? t.editor.copyingToMine : t.editor.copyToMine}
          </button>
        ) : !shared.isPreview && !session.data?.user ? (
          <>
            <p
              className="max-w-md text-sm leading-6"
              style={{ color: "var(--ink-mid)" }}
            >
              {t.editor.sharedSignupPrompt}
            </p>
            <a
              href={shareRegistrationHref(window.location.pathname, locale)}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              style={{ background: "var(--cinnabar)" }}
            >
              {t.editor.sharedSignup}
            </a>
            {canCopy && <a
              href={authEntryHref("login", locale, returnPath)}
              className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--ink-wash-strong)]"
              style={{ borderColor: "var(--ink-line)", color: "var(--ink-strong)" }}
            >
              <Copy className="h-4 w-4" />
              {t.editor.loginToCopy}
            </a>}
          </>
        ) : null}
        {copyNotice && (
          <p
            role="status"
            className="text-xs"
            style={{ color: "var(--ink-mid)" }}
          >
            {copyNotice}
          </p>
        )}
        {copyError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {copyError}
          </p>
        )}
        <Link
          to="/"
          className="kn-ink-link text-xs font-medium transition"
          style={{ color: "var(--ink-faint)" }}
        >
          {t.editor.sharedOpenApp}
        </Link>
      </footer>
    </PageContainer>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex flex-1 items-center justify-center py-24 text-sm"
      style={{ color: "var(--ink-faint)" }}
    >
      {children}
    </div>
  );
}
