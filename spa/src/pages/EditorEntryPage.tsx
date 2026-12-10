import { lazy, Suspense, useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useSession } from "../auth";
import { isDesktopRuntime } from "../desktop/runtime";
import { useI18n } from "../i18n";
import { authEntryHref } from "../loginRedirect";

const EditorPage = lazy(() => import("./EditorPage").then((module) => ({ default: module.EditorPage })));

export function EditorEntryPage() {
  const { t } = useI18n();
  const pending = <p role="status" className="flex flex-1 items-center justify-center py-24 text-sm">{t.editor.loading}</p>;
  return (
    <Suspense fallback={pending}>
      {isDesktopRuntime() ? <EditorPage /> : <WebEditorEntry pending={pending} />}
    </Suspense>
  );
}

function WebEditorEntry({ pending }: { pending: React.ReactNode }) {
  const { t, locale } = useI18n();
  const session = useSession();
  const location = useRouterState({ select: (state) => state.location });
  const canOpen = Boolean(session.data?.user);
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => {
    if (canOpen) setHasOpened(true);
  }, [canOpen]);
  // Once open, let the editor handle session loss without remounting the workspace.
  if (canOpen || hasOpened) return <EditorPage />;
  if (session.isPending) return pending;
  const search = new URLSearchParams(location.searchStr);
  search.set("lang", locale);
  const redirectTo = `${location.pathname}?${search}${location.hash ? `#${location.hash}` : ""}`;
  const button = "rounded-full px-6 py-2.5 text-sm font-semibold hover:underline";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="text-lg font-medium">{session.isError ? t.auth.requestFailed : t.editor.loginRequired}</h1>
      {!session.isError && <p className="text-sm" style={{ color: "var(--ink-mid)" }}>{t.editor.loginRequiredHint}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {session.isError ? (
          <button type="button" className={button} onClick={() => void session.refetch()} disabled={session.isFetching}>
            {t.common.retry}
          </button>
        ) : (
          <>
            <a href={authEntryHref("login", locale, redirectTo)} className={`${button} bg-cinnabar-600 text-white`}>{t.editor.goLogin}</a>
            <a href={authEntryHref("register", locale, redirectTo)} className={button}>{t.home.ctaRegister}</a>
          </>
        )}
      </div>
    </div>
  );
}
