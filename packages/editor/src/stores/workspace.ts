import { getActivePinia, type StoreGeneric } from 'pinia'
import { useCanvasInteractionStore } from './canvasInteraction.ts'
import { useEditorStore } from './editor.ts'
import { useExportStore } from './export.ts'
import { useFilesStore } from './files.ts'
import { useLibrariesStore } from './libraries.ts'

// Their polling, watchers and listeners stop, and their state goes too, because Pinia would
// otherwise fill the next stores of the same id with it.
const disposeStores = (createStores: () => StoreGeneric[]): void => {
  const pinia = getActivePinia()
  if (!pinia) return
  const stores = createStores()
  const storeIds = new Set<string>(stores.map((store) => store.$id))
  stores.forEach((store) => store.$dispose())
  pinia.state.value = Object.fromEntries(
    Object.entries(pinia.state.value).filter(([storeId]) => !storeIds.has(storeId))
  )
}

const editorStores = (): StoreGeneric[] => [
  useLibrariesStore(),
  useExportStore(),
  useCanvasInteractionStore(),
  useEditorStore()
]

/**
 * Ends the editor's stores when it closes for the files list: the open file's copy, its history,
 * selection and export state leave memory, and the next file starts clean.
 */
export const disposeEditorStores = (): void => {
  disposeStores(editorStores)
}

/**
 * Ends the files store when the workspace closes, as on a sign-out, so the next account never sees
 * the files of the one that left. The editor's stores have ended with the editor before it.
 */
export const disposeFilesStore = (): void => {
  disposeStores(() => [useFilesStore()])
}

/** Ends every store of the workspace, the editor's and the files list's. */
export const disposeWorkspaceStores = (): void => {
  disposeEditorStores()
  disposeFilesStore()
}
