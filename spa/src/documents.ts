import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback } from "react";
import {
  createDocument,
  createFolder,
  createShare,
  deleteTreeItems,
  listTrashedDocuments,
  permanentlyDeleteDocument,
  deleteFolder,
  getDocument,
  getEditorTabs,
  listDocuments,
  listFolders,
  moveDocument,
  moveTreeItems,
  reorderDocuments,
  moveFolder,
  putEditorTabs,
  renameFolder,
  revokeShare,
  restoreTrashedDocument,
  trashDocument,
  updateDocument,
  type Document,
  type DocumentShare,
  type DocumentSummary,
  type EditorTabs,
  type Folder,
  type ShareAccess,
  type TreeMutationItem,
} from "./api";
import { REMOTE_UPDATE_INTERVAL_MS } from "./remoteUpdates";

// 列表与单篇分开缓存：列表频繁失效（标题/时间会变），单篇按 docId 各自独立。
const LIST_KEY = ["documents"] as const;
const docKey = (docId: string) => ["document", docId] as const;

type MutationBatchState = {
  depth: number;
  pending: boolean;
};

const mutationBatchStates = new WeakMap<QueryClient, MutationBatchState>();

function mutationBatchState(queryClient: QueryClient): MutationBatchState {
  const existing = mutationBatchStates.get(queryClient);
  if (existing) return existing;
  const created = { depth: 0, pending: false };
  mutationBatchStates.set(queryClient, created);
  return created;
}

function invalidateList(queryClient: ReturnType<typeof useQueryClient>) {
  const batch = mutationBatchStates.get(queryClient);
  if (batch && batch.depth > 0) {
    batch.pending = true;
    return;
  }
  void queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

function invalidateFoldersAndList(queryClient: ReturnType<typeof useQueryClient>) {
  const batch = mutationBatchStates.get(queryClient);
  if (batch && batch.depth > 0) {
    batch.pending = true;
    return;
  }
  void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
  void queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

export function useDocumentMutationBatch() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    const batch = mutationBatchState(queryClient);
    batch.depth += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      batch.depth = Math.max(0, batch.depth - 1);
      if (batch.depth === 0 && batch.pending) {
        batch.pending = false;
        void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
        void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      }
    };
  }, [queryClient]);
}

export function useDocumentList(
  enabled: boolean,
): UseQueryResult<DocumentSummary[]> {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: async () => (await listDocuments()).documents,
    enabled,
    retry: false,
    refetchInterval: REMOTE_UPDATE_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useDocument(docId: string | undefined) {
  return useQuery({
    queryKey: docKey(docId ?? ""),
    queryFn: async () => (await getDocument(docId!)).document,
    enabled: Boolean(docId),
    retry: false,
    // 编辑器内自带防抖保存，重新聚焦时不要拉取覆盖正在编辑的内容
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params?: {
      title?: string;
      content?: string;
      theme?: string;
      folderId?: string | null;
    }) => createDocument(params),
    onSuccess: ({ document }) => {
      queryClient.setQueryData(docKey(document.docId), document);
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      // 建在文件夹里的话，文件夹树上的归属也变了
      void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
    },
  });
}

export function useTrashDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: string | { docId: string; discardUnsynced?: boolean }) =>
      typeof variables === "string"
        ? trashDocument(variables)
        : trashDocument(variables.docId, { discardUnsynced: variables.discardUnsynced }),
    onSuccess: (_result, variables) => {
      const docId = typeof variables === "string" ? variables : variables.docId;
      queryClient.removeQueries({ queryKey: docKey(docId) });
      invalidateList(queryClient);
    },
  });
}

const TRASH_KEY = ["documents-trash"] as const;

export function useTrashedDocumentList(enabled: boolean) {
  return useQuery({
    queryKey: TRASH_KEY,
    queryFn: async () => (await listTrashedDocuments()).documents,
    enabled,
    retry: false,
  });
}

export function useRestoreTrashedDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) => restoreTrashedDocument(docId),
    onSuccess: ({ document }) => {
      queryClient.setQueryData(docKey(document.docId), document);
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
    },
  });
}

export function usePermanentlyDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      docId,
      confirmation,
    }: {
      docId: string;
      confirmation: string;
    }) => permanentlyDeleteDocument(docId, confirmation),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
      void queryClient.invalidateQueries({ queryKey: ["storage-usage"] });
    },
  });
}

// 保存走 mutation 但不自动失效列表：编辑中每次防抖保存都刷列表会太吵。
// 由调用方在标题变化时按需刷新。
export function useSaveDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      docId,
      title,
      content,
      theme,
      coverMode,
      coverRatio,
      coverImageSource,
      coverPrompt,
      expectedRevision,
      forceVersion,
    }: {
      docId: string;
      title: string;
      content: string;
      theme?: string;
      coverMode?: string;
      coverRatio?: string;
      coverImageSource?: string;
      coverPrompt?: string;
      expectedRevision: number;
      forceVersion?: boolean;
    }) =>
      updateDocument(docId, {
        title,
        content,
        theme,
        coverMode: coverMode as import("./api").WechatCoverMode | undefined,
        coverRatio,
        coverImageSource,
        coverPrompt,
        expectedRevision,
        forceVersion,
      }),
    onSuccess: ({ document }) => {
      queryClient.setQueryData(docKey(document.docId), document);
    },
  });
}

// ---------- 文件夹 ----------

const FOLDERS_KEY = ["folders"] as const;

export function useFolderList(enabled: boolean) {
  return useQuery({
    queryKey: FOLDERS_KEY,
    queryFn: listFolders,
    enabled,
    select: (data) => data.folders,
  });
}

/**
 * 文件夹的五种写操作共用一套失效逻辑。
 *
 * 移动、删除都会改到文档的归属（删文件夹时子项提到父级），所以文档列表也要失效 ——
 * 只失效 folders 的话侧栏里文档会留在原位，直到下次别的原因触发重取。
 */
function useFolderMutation<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      invalidateFoldersAndList(queryClient);
    },
  });
}

export function useCreateFolder() {
  return useFolderMutation(
    (args: { name: string; parentFolderId: string | null }) =>
      createFolder(args),
  );
}

export function useRenameFolder() {
  return useFolderMutation((args: { folderId: string; name: string }) =>
    renameFolder(args.folderId, args.name),
  );
}

// 删除文件夹会把其中文档移入回收站，回收站列表也要刷新。
export function useDeleteFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { folderId: string; discardUnsynced?: boolean }) =>
      deleteFolder(variables.folderId, { discardUnsynced: variables.discardUnsynced }),
    onSuccess: () => {
      invalidateFoldersAndList(queryClient);
      void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
    },
  });
}

export function useDeleteTreeItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { items: TreeMutationItem[]; discardUnsynced?: boolean }) =>
      deleteTreeItems(variables.items, { discardUnsynced: variables.discardUnsynced }),
    onSuccess: () => {
      invalidateFoldersAndList(queryClient);
      void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
    },
  });
}

export function useMoveFolder() {
  return useFolderMutation(
    (args: { folderId: string; parentFolderId: string | null }) =>
      moveFolder(args.folderId, args.parentFolderId),
  );
}

export function useMoveDocument() {
  return useFolderMutation((args: { docId: string; folderId: string | null }) =>
    moveDocument(args.docId, args.folderId),
  );
}

export function useMoveTreeItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ items, folderId }: { items: TreeMutationItem[]; folderId: string | null }) =>
      moveTreeItems(items, folderId),
    onSuccess: () => invalidateFoldersAndList(queryClient),
  });
}

export function useReorderDocuments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      docId: string;
      folderId: string | null;
      docIds: string[];
    }) => reorderDocuments(args.docId, { folderId: args.folderId, docIds: args.docIds }),
    onMutate: async ({ folderId, docIds }) => {
      await queryClient.cancelQueries({ queryKey: LIST_KEY });
      const previous = queryClient.getQueryData<DocumentSummary[]>(LIST_KEY);
      if (previous) {
        const ordered = docIds
          .map((docId, index) => {
            const document = previous.find((item) => item.docId === docId);
            return document ? { ...document, sortOrder: index } : null;
          })
          .filter((document): document is DocumentSummary => Boolean(document));
        let nextIndex = 0;
        queryClient.setQueryData<DocumentSummary[]>(LIST_KEY, (current) =>
          current?.map((document) => {
            if (document.folderId !== folderId) return document;
            return ordered[nextIndex++] ?? document;
          }),
        );
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(LIST_KEY, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

// ---------- 编辑器标签页 ----------

const TABS_KEY = ["editor-tabs"] as const;

/**
 * 服务端的标签组。只在进入编辑器时读一次用于恢复会话 ——
 * staleTime: Infinity 是必要的：之后的真相在客户端，重新拉取会把用户刚开的标签
 * 覆盖回旧状态。
 */
export function useEditorTabs(enabled: boolean) {
  return useQuery({
    queryKey: TABS_KEY,
    queryFn: getEditorTabs,
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * 同步标签组。
 *
 * 不做乐观更新也不失效缓存：客户端状态才是真相，服务端只是备份。回写缓存是为了
 * 同一会话内二次进入编辑器时不倒退。
 */
export function useSyncEditorTabs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: EditorTabs) => putEditorTabs(params),
    onSuccess: (result) => {
      queryClient.setQueryData(TABS_KEY, result);
    },
  });
}

// ---------- 分享 ----------

export function useCreateShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      docId,
      access,
      password,
      allowCopy,
    }: {
      docId: string;
      access: ShareAccess;
      password?: string;
      allowCopy?: boolean;
    }) => createShare(docId, { access, password, allowCopy }),
    onSuccess: ({ share }, { docId }) => {
      queryClient.setQueryData<Document>(docKey(docId), (document) =>
        document ? { ...document, share } : document,
      );
    },
  });
}

export function useRevokeShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) => revokeShare(docId),
    onSuccess: (_result, docId) => {
      queryClient.setQueryData<Document>(docKey(docId), (document) =>
        document ? { ...document, share: null } : document,
      );
    },
  });
}

// 供编辑器在标题变化后手动刷新侧边栏列表
export function useRefreshDocumentList() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

export type { Document, DocumentShare, DocumentSummary, Folder, ShareAccess };
