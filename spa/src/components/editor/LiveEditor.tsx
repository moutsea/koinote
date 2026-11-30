import { recordFeatureGateHit } from "../../activationGateAnalytics";
import { AGENT_DOCUMENT_CHANGED, setAgentFocus } from "../../agentContext";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useQueryClient } from "@tanstack/react-query";
import { History, RefreshCw } from "lucide-react";
import { Logo } from "../Logo";
import { getDocument, getRemoteDocument } from "../../api";
import { DESKTOP_SYNC_EVENT, isDesktopRuntime } from "../../desktop/runtime";
import type { DesktopSyncSummary } from "../../desktop/offlineStore";
import MarkdownEditor from "./MarkdownEditor";
import { useDocument } from "../../documents";
import type { DocPatch, DocumentSaver } from "./useDocumentSaver";
import { ConflictDialog } from "./ConflictDialog";
import { VersionHistoryDialog } from "./VersionHistoryDialog";
import { useI18n } from "../../i18n";
import { decideRemoteDocumentUpdate } from "../../remoteUpdates";
import { ArticleAgentPanel } from "./ArticleAgentPanel";
import { useDesktopMenuActions } from "../../desktop/menu";
import { isDesktopLocalImageURL, replaceDesktopLocalImageURLs } from "../../desktop/offlineImagesCore";
import { normalizeLegacyImageAdjacentHeadings } from "./markdownImage";
import { DocumentCoverDialog } from "./DocumentCoverDialog";

type EditorViewportRestorePoint = {
  scrollTop: number;
  scrollLeft: number;
};

/**
 * 挂载池里的一个编辑器实例。
 *
 * 单独抽成组件是因为每个实例都要自己调 useDocument —— hook 不能在循环里调，
 * 页面层没法为 N 个 docId 各取一份数据。
 *
 * 非当前实例用 display:none 藏起来而不是卸载：这正是多开的意义所在，切回来时
 * 撕销历史、光标位置都还在。代价是滚动位置 —— display:none 之后部分浏览器会把
 * scrollTop 归零，滚动位置由 MarkdownEditor 按文档记录并恢复。
 */
export function LiveEditor({
  docId,
  remoteRevision,
  visible,
  historyAvailable,
  member,
  localMode,
  saver,
  onEditorReady,
  onTitleChange,
  leadingControls,
  trailingControls,
  outlineSlot,
  scrollStorageScope,
}: {
  docId: string;
  remoteRevision?: number;
  visible: boolean;
  historyAvailable: boolean;
  member: boolean;
  localMode: boolean;
  saver: DocumentSaver;
  /** 只有当前实例上报，否则大纲会跟到后台的某篇上 */
  onEditorReady?: (docId: string, editor: Editor | null) => void;
  onTitleChange?: (docId: string, title: string) => void;
  leadingControls?: React.ReactNode;
  trailingControls?: React.ReactNode;
  outlineSlot?: React.ReactNode;
  scrollStorageScope?: string;
}) {
  const doc = useDocument(docId);
  const queryClient = useQueryClient();
  const { t, locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const editorContentRef = useRef<string | null>(null);
  const editorViewportRestorePoint =
    useRef<EditorViewportRestorePoint | null>(null);
  const conflictPromptedRef = useRef(false);
  const [editorGeneration, setEditorGeneration] = useState(0);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [articleImagesVersion, setArticleImagesVersion] = useState(0);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [agentReviewOpen, setAgentReviewOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [seededDocId, setSeededDocId] = useState<string | null>(null);
  const [remoteUpdateAvailable, setRemoteUpdateAvailable] = useState(false);
  const [remoteUpdated, setRemoteUpdated] = useState(false);
  const remoteUpdatedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function openAgentReview() {
    recordFeatureGateHit("assistant", !member && !localMode);
    setAgentReviewOpen(true);
  }

  useDesktopMenuActions((action) => {
    if (!visible) return;
    if (action === "ai-optimize") {
      openAgentReview();
    }
    if (action === "version-history" && historyAvailable) {
      void openHistory();
    }
  });

  const handleEditorReady = useCallback(
    (editor: Editor | null) => {
      // 自己也留一份：AI 优化面板要用它在正文里标出建议位置。
      setEditorInstance(editor);
      if (visible) onEditorReady?.(docId, editor);
      const restorePoint = editorViewportRestorePoint.current;
      if (!editor || !restorePoint) return;
      editorViewportRestorePoint.current = null;
      window.requestAnimationFrame(() => {
        if (editor.isDestroyed) return;
        const restoreViewport = () => {
          const scrollContainer = scrollRef.current;
          if (!scrollContainer) return;
          scrollContainer.scrollTop = restorePoint.scrollTop;
          scrollContainer.scrollLeft = restorePoint.scrollLeft;
        };
        restoreViewport();
        window.requestAnimationFrame(restoreViewport);
      });
    },
    [docId, onEditorReady, visible],
  );

  const acceptLatestDocument = useCallback((document: NonNullable<typeof doc.data>) => {
    const normalizedContent = normalizeLegacyImageAdjacentHeadings(
      document.content,
    );
    const contentChanged =
      editorContentRef.current === null ||
      editorContentRef.current !== normalizedContent;
    if (contentChanged) {
      editorViewportRestorePoint.current = {
        scrollTop: scrollRef.current?.scrollTop ?? 0,
        scrollLeft: scrollRef.current?.scrollLeft ?? 0,
      };
    }
    saver.acceptRemote(docId, {
      title: document.title,
      content: document.content,
      theme: document.theme ?? "",
      coverMode: document.coverMode ?? "default",
      coverRatio: document.coverRatio ?? "2.35:1",
      coverImageSource: document.coverImageSource ?? "",
      coverPrompt: document.coverPrompt ?? "",
      revision: document.revision,
    });
    queryClient.setQueryData(["document", docId], document);
    onTitleChange?.(docId, document.title);
    setRemoteUpdateAvailable(false);
    if (remoteUpdatedTimer.current) clearTimeout(remoteUpdatedTimer.current);
    if (contentChanged) {
      setRemoteUpdated(true);
      remoteUpdatedTimer.current = setTimeout(() => setRemoteUpdated(false), 4_000);
      setEditorGeneration((value) => value + 1);
    } else {
      setRemoteUpdated(false);
    }
  }, [docId, onTitleChange, queryClient, saver]);

  const handleEditorChange = useCallback(
    (patch: DocPatch) => {
      if (patch.content !== undefined) editorContentRef.current = patch.content;
      saver.queue(docId, patch);
      if (patch.title !== undefined) onTitleChange?.(docId, patch.title);
    },
    [docId, onTitleChange, saver.queue],
  );

  const handleContentLoaded = useCallback((content: string) => {
    editorContentRef.current = content;
  }, []);

  const articleImages = useMemo(() => {
    if (!editorInstance) return [];
    const container = document.createElement("div");
    container.innerHTML = editorInstance.getHTML();
    return Array.from(container.querySelectorAll("img")).flatMap((image) => {
      const source = image.getAttribute("src")?.trim() ?? "";
      if (!source) return [];
      try {
        const normalized = new URL(source, window.location.origin).toString();
        if (!/^(?:https?:|data:)/i.test(normalized) && !isDesktopLocalImageURL(normalized)) return [];
        return [{ src: normalized, alt: image.getAttribute("alt")?.trim() ?? "" }];
      } catch {
        return [];
      }
    });
  }, [articleImagesVersion, editorInstance, editorGeneration, coverOpen]);

  useEffect(() => {
    if (!editorInstance || !coverOpen) return;
    const refreshArticleImages = () => {
      setArticleImagesVersion((version) => version + 1);
    };
    editorInstance.on("update", refreshArticleImages);
    return () => {
      editorInstance.off("update", refreshArticleImages);
    };
  }, [coverOpen, editorInstance]);

  const saveCover = useCallback<Parameters<typeof DocumentCoverDialog>[0]["onSave"]>(
    (next, signal) => saver.saveCover(docId, next, signal),
    [docId, saver.saveCover],
  );

  const handleImageSourceMapped = useCallback(
    (localURL: string, remoteURL: string) => {
      const currentContent = editorContentRef.current;
      if (currentContent !== null) {
        editorContentRef.current = replaceDesktopLocalImageURLs(
          currentContent,
          new Map([[localURL, remoteURL]]),
        );
      }
      saver.applyImageMapping(docId, localURL, remoteURL);
    },
    [docId, saver.applyImageMapping],
  );

  useEffect(() => () => {
    if (remoteUpdatedTimer.current) clearTimeout(remoteUpdatedTimer.current);
  }, []);

  useEffect(() => {
    if (!doc.data) return;
    saver.seed(docId, {
      title: doc.data.title,
      content: doc.data.content,
      theme: doc.data.theme ?? "",
      coverMode: doc.data.coverMode ?? "default",
      coverRatio: doc.data.coverRatio ?? "2.35:1",
      coverImageSource: doc.data.coverImageSource ?? "",
      coverPrompt: doc.data.coverPrompt ?? "",
      revision: doc.data.revision,
    });
    setSeededDocId(docId);
  }, [doc.data, docId, saver]);

  useEffect(() => {
    if (!isDesktopRuntime()) return;
    let disposed = false;
    const onDesktopSync = (event: Event) => {
      const summary = (event as CustomEvent<DesktopSyncSummary>).detail;
      if ((summary.state !== "idle" && summary.state !== "error") || saver.isDirty(docId)) return;
      void getDocument(docId).then(({ document }) => {
        if (disposed || saver.isDirty(docId)) return;
        const current = saver.peek(docId);
        if (current && document.revision < current.revision) return;
        if (
          current?.revision === document.revision &&
          current.title === document.title &&
          current.theme === document.theme &&
          current.content === document.content &&
          current.coverMode === (document.coverMode ?? "default") &&
          current.coverRatio === (document.coverRatio ?? "2.35:1") &&
          current.coverImageSource === (document.coverImageSource ?? "") &&
          current.coverPrompt === (document.coverPrompt ?? "")
        ) {
          return;
        }
        acceptLatestDocument(document);
      }).catch(() => undefined);
    };
    window.addEventListener(DESKTOP_SYNC_EVENT, onDesktopSync);
    return () => {
      disposed = true;
      window.removeEventListener(DESKTOP_SYNC_EVENT, onDesktopSync);
    };
  }, [acceptLatestDocument, docId, saver]);

  useEffect(() => {
    if (
      isDesktopRuntime() ||
      remoteRevision === undefined ||
      saver.isSaving(docId)
    ) {
      return;
    }
    const current = saver.peek(docId);
    const decision = decideRemoteDocumentUpdate(
      current?.revision ?? doc.data?.revision ?? 0,
      remoteRevision,
      saver.isDirty(docId),
    );
    if (decision === "unchanged") return;

    let disposed = false;
    void getDocument(docId).then(({ document }) => {
      if (disposed || saver.isSaving(docId)) return;
      const latest = saver.peek(docId);
      if (saver.isSaving(docId)) return;
      const latestDecision = decideRemoteDocumentUpdate(
        latest?.revision ?? doc.data?.revision ?? 0,
        document.revision,
        saver.isDirty(docId),
      );
      if (latestDecision === "prompt") {
        setRemoteUpdateAvailable(true);
      } else if (latestDecision === "apply") {
        acceptLatestDocument(document);
      }
    }).catch(() => undefined);
    return () => {
      disposed = true;
    };
  }, [acceptLatestDocument, doc.data?.revision, docId, remoteRevision, saver]);

  // 传给编辑器的 document 要合并未落库的改动，否则重新挂载会退回服务端那份，
  // 用户看到自己刚写的字消失
  // 不能只按 doc.data 做 memo：刷新后 seed 从 localStorage 恢复冲突草稿时，
  // 远端 query 不会变化，memo 会把草稿一直挡在编辑器外面。
  const pending = saver.peek(docId);
  const status = saver.status(docId);
  useEffect(() => {
    if (status !== "conflict") {
      conflictPromptedRef.current = false;
      return;
    }
    if (!visible || conflictPromptedRef.current) return;
    conflictPromptedRef.current = true;
    setConflictOpen(true);
  }, [status, visible]);
  const merged =
    doc.data && seededDocId === docId
      ? pending
        ? { ...doc.data, ...pending }
        : doc.data
      : null;

  const prepareAgentReview = useCallback(async () => {
    const saved = await saver.flush(docId);
    if (!saved && saver.status(docId) === "conflict") {
      setAgentReviewOpen(false);
      setConflictOpen(true);
    }
    if (!saved || !isDesktopRuntime()) return saved;
    const beforeSync = JSON.stringify(saver.peek(docId));
    const { desktopPrepareDocumentForRemoteMutation } = await import("../../desktop/offlineStore");
    const prepared = await desktopPrepareDocumentForRemoteMutation(docId);
    if (!prepared || saver.isDirty(docId) || saver.isSaving(docId) || JSON.stringify(saver.peek(docId)) !== beforeSync) return false;
    try {
      const { document } = await getDocument(docId);
      if (saver.isDirty(docId) || saver.isSaving(docId) || JSON.stringify(saver.peek(docId)) !== beforeSync || document.revision < (saver.peek(docId)?.revision ?? 0)) return false;
      acceptLatestDocument(document);
      return true;
    } catch {
      return false;
    }
  }, [acceptLatestDocument, docId, saver]);

  useEffect(() => {
    if (!visible || localMode || !member || !merged) return;
    return setAgentFocus({ docId, title: merged.title, path: `/documents/${docId}`, prepare: prepareAgentReview });
  }, [visible, localMode, member, docId, merged?.title, prepareAgentReview]);

  useEffect(() => {
    let disposed = false;
    const onAgentChange = (event: Event) => {
      const target = (event as CustomEvent<{ docId?: string }>).detail?.docId;
      if (target && target !== docId) return;
      const fingerprint = JSON.stringify(saver.peek(docId));
      const draftChanged = () => saver.isDirty(docId) || saver.isSaving(docId) ||
        JSON.stringify(saver.peek(docId)) !== fingerprint;
      const checkNewerRevision = async (remote: number) => {
        // SQLite and the cloud have independent revision counters.
        const base = isDesktopRuntime() ? (await getDocument(docId)).document.remoteRevision :
          saver.peek(docId)?.revision;
        if (!disposed && base !== undefined && remote > base) setRemoteUpdateAvailable(true);
      };
      void getRemoteDocument(docId).then(async ({ document: remote }) => {
        if (disposed) return;
        if (draftChanged()) return checkNewerRevision(remote.revision);
        let next = remote;
        if (isDesktopRuntime()) {
          const { desktopAcceptRemoteDocumentMutation } = await import("../../desktop/offlineStore");
          if (disposed) return;
          if (draftChanged()) return checkNewerRevision(remote.revision);
          try {
            next = (await desktopAcceptRemoteDocumentMutation(remote)).document;
          } catch (err) {
            if (err instanceof Error && err.message === "document_revision_conflict")
              await checkNewerRevision(remote.revision);
            return;
          }
        }
        if (disposed) return;
        if (draftChanged()) return checkNewerRevision(remote.revision);
        if (next.revision > (saver.peek(docId)?.revision ?? 0)) acceptLatestDocument(next);
      }).catch(() => undefined);
    };
    window.addEventListener(AGENT_DOCUMENT_CHANGED, onAgentChange);
    return () => { disposed = true; window.removeEventListener(AGENT_DOCUMENT_CHANGED, onAgentChange); };
  }, [docId, saver, acceptLatestDocument]);

  if (!merged) return null;

  async function openHistory() {
    const saved = await saver.flush(docId);
    if (!saved) {
      if (saver.status(docId) === "conflict") setConflictOpen(true);
      return;
    }
    setHistoryOpen(true);
  }

  function acceptDocument(next: NonNullable<typeof merged>) {
    queryClient.setQueryData(["document", docId], next);
    onTitleChange?.(docId, next.title);
    void queryClient.invalidateQueries({ queryKey: ["documents"] });
    saver.acceptRemote(docId, {
      title: next.title,
      content: next.content,
      theme: next.theme ?? "",
      coverMode: next.coverMode ?? "default",
      coverRatio: next.coverRatio ?? "2.35:1",
      coverImageSource: next.coverImageSource ?? "",
      coverPrompt: next.coverPrompt ?? "",
      revision: next.revision,
    });
    setRemoteUpdateAvailable(false);
    setRemoteUpdated(false);
    // 下面这行会换掉编辑器的 key，整个实例重建，滚动位置随之归零。落实一条 AI
    // 建议后跳回文章开头等于让用户重新找刚才读到哪 —— 先记下视口，重建后还原。
    editorViewportRestorePoint.current = {
      scrollTop: scrollRef.current?.scrollTop ?? 0,
      scrollLeft: scrollRef.current?.scrollLeft ?? 0,
    };
    setEditorGeneration((value) => value + 1);
  }

  return (
    <div className={visible ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
      {remoteUpdateAvailable && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b px-4 py-2 text-xs"
          style={{ borderColor: "var(--ink-line)", color: "var(--ink-mid)" }}
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          <span>{t.editor.remoteUpdateAvailable}</span>
          <button
            type="button"
            onClick={() => setConflictOpen(true)}
            className="ml-auto shrink-0 font-semibold hover:underline"
            style={{ color: "var(--cinnabar)" }}
          >
            {t.editor.reviewRemoteUpdate}
          </button>
        </div>
      )}
      {remoteUpdated && !remoteUpdateAvailable && (
        <div
          role="status"
          className="flex items-center gap-2 border-b px-4 py-2 text-xs"
          style={{ borderColor: "var(--ink-line)", color: "var(--ink-faint)" }}
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          {t.editor.remoteUpdated}
        </div>
      )}
      <MarkdownEditor
        key={`${docId}:${editorGeneration}`}
        document={merged}
        status={status}
        saveErrorCode={saver.errorCode(docId)}
        onChange={handleEditorChange}
        onContentLoaded={handleContentLoaded}
        onImageSourceMapped={handleImageSourceMapped}
        onFlush={() => void saver.flush(docId)}
        onEditorReady={handleEditorReady}
        onOpenCover={() => setCoverOpen(true)}
        scrollStorageScope={scrollStorageScope}
        scrollContainerRef={scrollRef}
        visible={visible}
        leadingControls={leadingControls}
        trailingControls={
          <>
            {status === "conflict" && (
              <button
                type="button"
                onClick={() => setConflictOpen(true)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                {t.editor.resolveConflict}
              </button>
            )}
            {historyAvailable && (
              <button
                type="button"
                onClick={() => void openHistory()}
                title={t.editor.history}
                aria-label={t.editor.history}
                className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-neutral-400 transition hover:bg-black/5 hover:text-neutral-700 dark:hover:bg-white/10 dark:hover:text-neutral-200"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.editor.history}</span>
              </button>
            )}
            <button
              type="button"
              onClick={openAgentReview}
              title="Koi AI"
              aria-label="Koi AI"
              className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-neutral-400 transition hover:bg-black/5 hover:text-neutral-700 dark:hover:bg-white/10 dark:hover:text-neutral-200"
            >
              <Logo className="h-4 w-4" />
              <span className="hidden sm:inline">Koi AI</span>
            </button>
            {trailingControls}
          </>
        }
        outlineSlot={outlineSlot}
      />
      {visible && coverOpen && (
        <DocumentCoverDialog
          title={merged.title}
          member={member}
          articleImages={articleImages}
          initial={{
            coverMode: merged.coverMode ?? "default",
            coverRatio: merged.coverRatio ?? "2.35:1",
            coverImageSource: merged.coverImageSource ?? "",
            coverPrompt: merged.coverPrompt ?? "",
          }}
          onSave={saveCover}
          onClose={() => setCoverOpen(false)}
        />
      )}
      {visible && conflictOpen && (
        <ConflictDialog
          docId={docId}
          local={saver.peek(docId)!}
          onAcceptRemote={(remote) => {
            acceptDocument(remote);
            setConflictOpen(false);
          }}
          onOverwrite={async (remoteRevision, patch) => {
            const saved = await saver.overwrite(docId, remoteRevision, patch);
            if (saved) {
              setRemoteUpdateAvailable(false);
              setRemoteUpdated(false);
              onTitleChange?.(docId, patch.title);
              void queryClient.invalidateQueries({ queryKey: ["documents"] });
              setConflictOpen(false);
              setEditorGeneration((value) => value + 1);
            }
            return saved;
          }}
          onClose={() => setConflictOpen(false)}
        />
      )}
      {visible && historyAvailable && historyOpen && (
        <VersionHistoryDialog
          document={merged}
          onRestore={(restored) => {
            acceptDocument(restored);
            setHistoryOpen(false);
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}
      {visible && agentReviewOpen && !conflictOpen && (
        <ArticleAgentPanel
          key={docId}
          docId={docId}
          title={merged.title}
          member={member}
          localMode={localMode}
          onPrepareReview={prepareAgentReview}
          onClose={() => setAgentReviewOpen(false)}
        />
      )}
    </div>
  );
}
