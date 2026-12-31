import type { DesignDocument, DesignOperation } from '@designo/core'
import type { DocumentSummary, FilesPage, FilesPageRequest } from '@designo/storage'
import { pageDocumentSummaries } from '@designo/storage/filesPage'
import {
  documentSummaryListSchema,
  filesPageSchema,
  storedDocumentSchema
} from '@designo/storage/schemas'
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { z } from 'zod'
import { isAccessRefusal } from '../editing/accessGate.ts'
import { serverLibraries } from '../lib/libraries.ts'
import { thumbnailPath } from '../editing/fileLinks.ts'
import {
  folderOperationFor,
  moveSummaryToFolder,
  nextUntitledFileName,
  renameOperationFor,
  renameSummary
} from '../editing/fileNames.ts'
import { isJsonEqual } from '@designo/sync'
import { useRouteStore } from '../stores/route.ts'
import { createDemoFiles } from './demoFiles.ts'
import { useLiveFile } from './useLiveFile.ts'
import type { DesignoFiles, LiveFile } from './types.ts'

// The file list is polled; the open file is live over the sync server, and polled only when the
// live connection is down.
const POLL_INTERVAL_MILLISECONDS = 1000

const MISSING_LINKED_FILE = 'This link names a file that does not exist'

const errorBodySchema = z.object({ error: z.string() })
const createdFileSchema = z.object({ fileId: z.string() })

const isJsonResponse = (response: Response): boolean =>
  response.ok && (response.headers.get('Content-Type') ?? '').includes('application/json')

// A static host answers /api/files with a 404 or its own page. A dropped connection or a 5xx is the
// server restarting, which must not swap the real files for the samples.
const isServerAbsent = (response: Response): boolean =>
  response.status === 404 || (response.ok && !isJsonResponse(response))

const classifyListResponse = (
  response: Response | undefined
): 'unreachable' | 'absent' | 'listed' => {
  if (!response) return 'unreachable'
  if (isServerAbsent(response)) return 'absent'
  return isJsonResponse(response) ? 'listed' : 'unreachable'
}

const readError = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => undefined)
  const parsed = errorBodySchema.safeParse(body)
  return parsed.success ? parsed.data.error : `Request failed (${response.status})`
}

const deleteFileRequest = (fileId: string): Promise<Response | undefined> =>
  fetch(`/api/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }).catch(() => undefined)

const failureMessage = (response: Response | undefined): Promise<string> =>
  response ? readError(response) : Promise.resolve('The Designo server is not answering')

const postOperationsRequest = (
  fileId: string,
  operations: readonly DesignOperation[]
): Promise<Response | undefined> =>
  fetch(`/api/files/${encodeURIComponent(fileId)}/operations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operations })
  }).catch(() => undefined)

const postOperations = async (
  fileId: string,
  operations: readonly DesignOperation[],
  state: {
    lastDocumentJson: Ref<string>
    saveError: Ref<string | undefined>
    refusedAccess: (response: Response | undefined) => boolean
  }
): Promise<void> => {
  const response = await postOperationsRequest(fileId, operations)
  if (!response?.ok) {
    // Show the file as the server has it, since this edit did not land.
    state.lastDocumentJson.value = ''
    if (state.refusedAccess(response)) return
    state.saveError.value = await failureMessage(response)
    return
  }
  state.saveError.value = undefined
}

// True when the open file is live and took the batch, which then needs no request of its own.
const saveThroughLiveFile = (
  live: LiveFile,
  operations: readonly DesignOperation[],
  state: { saveError: Ref<string | undefined>; activeDocument: Ref<DesignDocument | undefined> }
): boolean => {
  const result = live.apply(operations)
  if (!result) return false
  state.saveError.value = result.ok ? undefined : result.error
  // Someone else's change got in first; show the file as it is now.
  if (!result.ok) state.activeDocument.value = live.current() ?? state.activeDocument.value
  return true
}

const showLiveDocument = (
  activeDocument: Ref<DesignDocument | undefined>,
  document: DesignDocument
): void => {
  // The live copy echoes this tab's own edits, which the editor has already shown.
  if (!isJsonEqual(activeDocument.value, document)) activeDocument.value = document
}

// A refusal is not an error to show in the editor: the sign-in screens take over.
const flagRefusal =
  (accessRefused: Ref<boolean>) =>
  (response: Response | undefined): boolean => {
    if (!response || !isAccessRefusal(response.status)) return false
    accessRefused.value = true
    return true
  }

const createServerFile = async (
  handlers: {
    documentSummaries: Ref<DocumentSummary[]>
    saveError: Ref<string | undefined>
    refusedAccess: (response: Response | undefined) => boolean
  },
  requestedName: string | undefined,
  copyOf?: string,
  version?: string
): Promise<string | undefined> => {
  const name =
    requestedName ?? nextUntitledFileName(handlers.documentSummaries.value.map((file) => file.name))
  const response = await fetch('/api/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, copyOf, version })
  }).catch(() => undefined)
  if (handlers.refusedAccess(response)) return undefined
  if (!response?.ok) {
    handlers.saveError.value = await failureMessage(response)
    return undefined
  }
  const { fileId } = createdFileSchema.parse(await response.json())
  // Listed at once so it can be opened straight away; the next poll brings the server's list.
  handlers.documentSummaries.value = [
    ...handlers.documentSummaries.value,
    { id: fileId, name, nodeCount: 1, updatedAt: Date.now() }
  ]
  handlers.saveError.value = undefined
  return fileId
}

type FileHandlers = Parameters<typeof renameFileIn>[0] & Parameters<typeof createServerFile>[0]

const createFileIn = async (handlers: FileHandlers, name?: string): Promise<string | undefined> =>
  handlers.isDemo.value ? handlers.demo.create(name) : createServerFile(handlers, name)

// The copy is listed beside the original, which stays open.
const duplicateFileIn = async (
  handlers: FileHandlers,
  fileId: string
): Promise<string | undefined> => {
  const original = handlers.documentSummaries.value.find((summary) => summary.id === fileId)
  if (!original) return undefined
  const name = `${original.name} copy`
  return handlers.isDemo.value
    ? handlers.demo.duplicate(fileId, name)
    : createServerFile(handlers, name, fileId)
}

// An earlier version opens as a new file beside the original, which keeps what it holds.
const restoreVersionIn = async (
  handlers: FileHandlers,
  fileId: string,
  versionId: string
): Promise<string | undefined> => {
  const original = handlers.documentSummaries.value.find((summary) => summary.id === fileId)
  return original
    ? createServerFile(handlers, `${original.name} (earlier version)`, fileId, versionId)
    : undefined
}

const copyActions = (
  handlers: FileHandlers
): Pick<DesignoFiles, 'duplicateFile' | 'restoreVersion'> => ({
  duplicateFile: (fileId) => duplicateFileIn(handlers, fileId),
  restoreVersion: (fileId, versionId) => restoreVersionIn(handlers, fileId, versionId)
})

// The list shows the new name at once; the open file picks it up from the server.
const renameFileIn = (
  handlers: {
    documentSummaries: Ref<DocumentSummary[]>
    isDemo: Ref<boolean>
    demo: ReturnType<typeof createDemoFiles>
    queueSave: (fileId: string, operations: readonly DesignOperation[]) => void
  },
  fileId: string,
  typedName: string
): void => {
  const { documentSummaries } = handlers
  const current = documentSummaries.value.find((summary) => summary.id === fileId)
  const operation = current && renameOperationFor(current.name, typedName)
  if (!operation) return
  if (handlers.isDemo.value) handlers.demo.rename(fileId, operation)
  documentSummaries.value = renameSummary(documentSummaries.value, fileId, operation.name)
  handlers.queueSave(fileId, [operation])
}

// The list shows the file in its folder at once; the open file picks it up from the server.
const moveFileToFolderIn = (
  handlers: Parameters<typeof renameFileIn>[0],
  fileId: string,
  typedFolder: string
): void => {
  const { documentSummaries } = handlers
  const current = documentSummaries.value.find((summary) => summary.id === fileId)
  const operation = current && folderOperationFor(current.folder, typedFolder)
  if (!operation) return
  if (handlers.isDemo.value) handlers.demo.rename(fileId, operation)
  documentSummaries.value = moveSummaryToFolder(documentSummaries.value, fileId, operation.folder)
  handlers.queueSave(fileId, [operation])
}

// The file goes from the server first, so a failed delete leaves the list as it was.
const deleteFileIn = async (
  state: {
    isDemo: Ref<boolean>
    demo: ReturnType<typeof createDemoFiles>
    saveError: Ref<string | undefined>
    refusedAccess: (response: Response | undefined) => boolean
    selectedFileId: Ref<string | undefined>
    activeDocument: Ref<DesignDocument | undefined>
    refresh: () => Promise<void>
  },
  fileId: string
): Promise<void> => {
  const response = state.isDemo.value ? undefined : await deleteFileRequest(fileId)
  if (state.isDemo.value) state.demo.remove(fileId)
  if (state.isDemo.value || state.refusedAccess(response)) return
  state.saveError.value = response?.ok ? undefined : await failureMessage(response)
  if (!response?.ok) return
  if (state.selectedFileId.value === fileId) {
    state.selectedFileId.value = undefined
    state.activeDocument.value = undefined
  }
  await state.refresh()
}

// Opens the file the address names, once there is a list to find it in, and releases it when the
// address goes back to the list. A file that is not listed sends the address to the list.
const followRoute = (state: {
  hasList: Ref<boolean>
  documentSummaries: Ref<DocumentSummary[]>
  selectedFileId: Ref<string | undefined>
  saveError: Ref<string | undefined>
  selectFile: (fileId: string) => void
  closeFile: () => void
  includeNewFiles: () => void
}): (() => void) => {
  const route = useRouteStore()
  const follow = (): void => {
    if (!state.hasList.value) return
    state.includeNewFiles()
    const fileId = route.fileId
    if (!fileId) {
      if (state.selectedFileId.value) state.closeFile()
      return
    }
    if (fileId === state.selectedFileId.value) return
    if (!state.documentSummaries.value.some((summary) => summary.id === fileId)) {
      state.saveError.value = MISSING_LINKED_FILE
      route.leaveMissingFile()
      return
    }
    if (state.saveError.value === MISSING_LINKED_FILE) state.saveError.value = undefined
    state.selectFile(fileId)
  }
  watch(() => [route.fileId, route.isChat], follow)
  return follow
}

// The files list holds no file: the document, its live connection and its last copy go.
const closeFileIn = (state: {
  isDemo: Ref<boolean>
  demo: ReturnType<typeof createDemoFiles>
  selectedFileId: Ref<string | undefined>
  activeDocument: Ref<DesignDocument | undefined>
  lastDocumentJson: Ref<string>
  localEditGeneration: Ref<number>
}): void => {
  if (state.isDemo.value) state.demo.close()
  state.selectedFileId.value = undefined
  state.activeDocument.value = undefined
  state.lastDocumentJson.value = ''
  // A poll already on its way would bring the file back.
  state.localEditGeneration.value += 1
}

const requestFile = (fileId: string): Promise<Response | undefined> =>
  fetch(`/api/files/${encodeURIComponent(fileId)}`).catch(() => undefined)

// A link names its file, so it is asked for at once, beside the list rather than after it: the list
// reads every file in the data directory and can take seconds on a cold server. Opening a file
// then reads only the file, since the poll keeps the list fresh. A response body can
// be read once, so the first open of that file takes it and later opens ask again.
const requestLinkedFileOnce = (): ((
  fileId: string
) => Promise<Response | undefined> | undefined) => {
  const linkedFileId = useRouteStore().fileId
  const early = ref(linkedFileId ? requestFile(linkedFileId) : undefined)
  return (fileId) => {
    const taken = fileId === linkedFileId ? early.value : undefined
    early.value = undefined
    return taken
  }
}

// Shows the open file as the server has it, unless a local edit came after the request began.
const refreshOpenFile = async (
  fileId: string,
  generationAtStart: number,
  state: {
    refusedAccess: (response: Response | undefined) => boolean
    lastDocumentJson: Ref<string>
    localEditGeneration: Ref<number>
    activeDocument: Ref<DesignDocument | undefined>
  },
  earlyResponse?: Promise<Response | undefined>
): Promise<void> => {
  const response = await (earlyResponse ?? requestFile(fileId))
  if (!response || state.refusedAccess(response) || !response.ok) return
  const documentJson = await response.text()
  if (documentJson === state.lastDocumentJson.value) return
  if (generationAtStart !== state.localEditGeneration.value) return
  state.lastDocumentJson.value = documentJson
  state.activeDocument.value = storedDocumentSchema.parse(JSON.parse(documentJson))
}

const fetchServerFilesPage = async (
  request: FilesPageRequest,
  refusedAccess: (response: Response | undefined) => boolean
): Promise<FilesPage | undefined> => {
  const query = new URLSearchParams({
    page: String(request.page),
    pageSize: String(request.pageSize),
    sort: request.sort,
    query: request.query
  })
  // A folder's list has the address the editor shows it at, under the API's own root.
  const path =
    request.folder === undefined
      ? '/api/files'
      : `/api/folders/${encodeURIComponent(request.folder)}/files`
  const response = await fetch(`${path}?${query}`).catch(() => undefined)
  if (refusedAccess(response) || !response?.ok) return undefined
  return filesPageSchema.parse(await response.json())
}

// The files view: pages of the list and pictures of the files, from the server or the samples.
const browseFiles = (state: {
  isDemo: Ref<boolean>
  documentSummaries: Ref<DocumentSummary[]>
  demo: { thumbnailUrl: (fileId: string) => string | undefined }
  refusedAccess: (response: Response | undefined) => boolean
}): Pick<DesignoFiles, 'fetchFilesPage' | 'thumbnailUrl'> => ({
  fetchFilesPage: (request) =>
    state.isDemo.value
      ? Promise.resolve(pageDocumentSummaries(state.documentSummaries.value, request))
      : fetchServerFilesPage(request, state.refusedAccess),
  thumbnailUrl: (summary) =>
    state.isDemo.value ? state.demo.thumbnailUrl(summary.id) : thumbnailPath(summary)
})

// Loads now and polls until the store is disposed; a poll waits for the saves before it.
// A poll still running skips the next one: on a slow server they would otherwise pile up.
const followServer = (refresh: () => Promise<void>, pendingSave: Ref<Promise<void>>): void => {
  const isPolling = ref(false)
  const pollTimer = setInterval(() => {
    if (isPolling.value) return
    isPolling.value = true
    void pendingSave.value
      .then(refresh)
      .catch(() => undefined)
      .finally(() => {
        isPolling.value = false
      })
  }, POLL_INTERVAL_MILLISECONDS)
  onScopeDispose(() => clearInterval(pollTimer))
  void refresh()
}

/**
 * Loads the files from the Designo server, follows changes and saves edits. Without a server,
 * as on a static host, it falls back to a bundled sample that edits stay local to.
 * It is the files store's setup, so it starts loading at once and stops when the store is disposed.
 * @returns The file list, the open file, and ways to switch files and save. `accessRefused` turns
 * true when the server answers 401 or 403, which means the visitor has signed out or lost access;
 * the app goes back to its sign-in screens rather than failing quietly.
 */
export const useDesignoFiles = (): DesignoFiles => {
  const documentSummaries = ref<DocumentSummary[]>([])
  const selectedFileId = ref<string>()
  const activeDocument = ref<DesignDocument>()
  const isDemo = ref(false)
  const isReconnecting = ref(false)
  const saveError = ref<string>()
  const accessRefused = ref(false)
  const lastDocumentJson = ref('')
  // Bumped by every local edit: a poll that started before an edit would show the file without it.
  const localEditGeneration = ref(0)
  const pendingSave = ref<Promise<void>>(Promise.resolve())
  const hasList = ref(false)
  const demo = createDemoFiles({ documentSummaries, selectedFileId, activeDocument })
  const isServerReachable = computed(() => !isDemo.value)
  const live = useLiveFile(selectedFileId, isServerReachable, (document) =>
    showLiveDocument(activeDocument, document)
  )
  const refusedAccess = flagRefusal(accessRefused)
  const openFileState = { refusedAccess, lastDocumentJson, localEditGeneration, activeDocument }
  // False when this round has no open file to load: a refusal, the sample, or the files list.
  const refreshList = async (): Promise<boolean> => {
    const listResponse = await fetch('/api/files').catch(() => undefined)
    if (refusedAccess(listResponse)) return false
    const answer = classifyListResponse(listResponse)
    isReconnecting.value = answer === 'unreachable'
    // The next poll tries again, with the files already on screen kept as they are.
    if (!listResponse || answer === 'unreachable') return false
    if (answer === 'absent') {
      isDemo.value = true
      demo.start()
    } else documentSummaries.value = documentSummaryListSchema.parse(await listResponse.json())
    hasList.value = true
    followAddress()
    return !isDemo.value && selectedFileId.value !== undefined
  }

  const takeLinkedFile = requestLinkedFileOnce()
  const refresh = async (): Promise<void> => {
    if (isDemo.value) return
    const generationAtStart = localEditGeneration.value
    const hasOpenFile = await refreshList()
    if (hasOpenFile && selectedFileId.value && !live.isLive.value) {
      await refreshOpenFile(selectedFileId.value, generationAtStart, openFileState)
    }
  }

  // Saves run one after another so the server applies batches in the order they were made.
  const queueSave = (fileId: string | undefined, operations: readonly DesignOperation[]): void => {
    localEditGeneration.value += 1
    if (isDemo.value || !fileId) return
    const savedLive = { saveError, activeDocument }
    if (fileId === selectedFileId.value && saveThroughLiveFile(live, operations, savedLive)) return
    pendingSave.value = pendingSave.value.then(() =>
      postOperations(fileId, operations, { lastDocumentJson, saveError, refusedAccess })
    )
  }

  const selectFile = (fileId: string): void => {
    if (isDemo.value) demo.select(fileId)
    else {
      selectedFileId.value = fileId
      lastDocumentJson.value = ''
      void refreshOpenFile(fileId, localEditGeneration.value, openFileState, takeLinkedFile(fileId))
    }
  }

  const closeFile = (): void => closeFileIn({ ...openFileState, isDemo, demo, selectedFileId })

  const followAddress = followRoute({
    hasList,
    documentSummaries,
    selectedFileId,
    saveError,
    selectFile,
    closeFile,
    // The chat may have made files in this tab since the demo list was read.
    includeNewFiles: () => (isDemo.value ? demo.includeNewChatDocuments() : undefined)
  })
  const handlers = { documentSummaries, saveError, refusedAccess, isDemo, demo, queueSave }
  const deletion = { ...handlers, selectedFileId, activeDocument, refresh }
  followServer(refresh, pendingSave)

  return {
    documentSummaries,
    selectedFileId,
    activeDocument,
    isDemo,
    isReconnecting,
    saveError,
    accessRefused,
    libraries: () => (isDemo.value ? demo.libraries : serverLibraries),
    reportError: (message: string) => {
      saveError.value = message
    },
    selectFile: (fileId: string) => useRouteStore().openFile(fileId),
    createFile: (name?: string) => createFileIn(handlers, name),
    ...copyActions(handlers),
    renameFile: (fileId: string, typedName: string) => renameFileIn(handlers, fileId, typedName),
    moveFileToFolder: (fileId: string, typedFolder: string) =>
      moveFileToFolderIn(handlers, fileId, typedFolder),
    deleteFile: (fileId: string) => deleteFileIn(deletion, fileId),
    ...browseFiles({ isDemo, documentSummaries, demo, refusedAccess }),
    saveOperations: (operations: readonly DesignOperation[]) =>
      queueSave(selectedFileId.value, operations),
    isLive: live.isLive,
    presence: live.presence,
    updatePresence: live.updatePresence,
    presenceUser: live.presenceUser
  }
}
