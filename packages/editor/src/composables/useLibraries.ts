import {
  createImportOperation,
  getPage,
  type LibraryComponent,
  type LibrarySource
} from '@designo/core'
import type { LibraryFile, LibraryStatus } from '@designo/storage'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { createNodeId } from '../lib/nodeIds.ts'
import type { EditorStore, FilesStore } from '../stores/types.ts'
import type { Libraries } from './types.ts'

// A source changes in another file, which the open one never hears of, so it is asked about.
const STATUS_INTERVAL_MILLISECONDS = 5000

const useStatuses = (files: FilesStore) => {
  const statuses = ref<Readonly<Record<string, LibraryStatus>>>({})

  const refresh = async (): Promise<void> => {
    const document = files.activeDocument
    const links = document?.libraries
    const answered = links ? await files.libraries().statuses(links) : []
    // Another file may have been opened while the answer was on its way.
    if (files.activeDocument?.id !== document?.id) return
    statuses.value = Object.fromEntries(answered.map((status) => [status.componentId, status]))
  }

  // A failed check says nothing new, so the last answer stays until the next one.
  const check = (): void => void refresh().catch(() => undefined)
  const recorded = computed(() =>
    JSON.stringify([files.activeDocument?.id, files.activeDocument?.libraries])
  )
  watch(recorded, check, { immediate: true })
  const timer = setInterval(check, STATUS_INTERVAL_MILLISECONDS)
  onScopeDispose(() => clearInterval(timer))

  return statuses
}

const useOriginal = (files: FilesStore, editor: EditorStore) => {
  const wanted = ref<LibrarySource>()

  // The source file arrives after it is asked for; its component is shown once it is there.
  watch(
    () => [wanted.value, files.activeDocument] as const,
    ([source, document]) => {
      if (!source || document?.id !== source.fileId) return
      wanted.value = undefined
      const pageId = getPage(document, source.componentId)?.id
      if (pageId) editor.showNode({ pageId, nodeId: source.componentId })
    },
    { flush: 'post' }
  )

  return (source: LibrarySource): void => {
    wanted.value = source
    files.selectFile(source.fileId)
  }
}

/**
 * Components of other files: listing them, placing them, and keeping the copies up to date.
 * @param files - The files store, which knows where libraries come from.
 * @param editor - The editor store, which edits the open file.
 * @returns The listed files, the state of each copy and the actions on them.
 */
export const useLibraries = (files: FilesStore, editor: EditorStore): Libraries => {
  const listed = ref<LibraryFile[]>([])
  const error = ref<string>()
  const statuses = useStatuses(files)
  const openOriginal = useOriginal(files, editor)

  const attempt = async (work: () => Promise<void>): Promise<void> => {
    error.value = undefined
    await work().catch((failure: unknown) => {
      error.value = failure instanceof Error ? failure.message : 'The library is not answering'
    })
  }

  // Reads a component and hands it on, unless another file has been opened meanwhile.
  const withComponent = (
    source: LibrarySource,
    use: (component: LibraryComponent) => void
  ): Promise<void> =>
    attempt(async () => {
      const fileId = files.activeDocument?.id
      const component = await files.libraries().read(source)
      if (files.activeDocument?.id === fileId) use(component)
    })

  return {
    files: listed,
    statuses,
    error,
    load: () =>
      attempt(async () => {
        const all = await files.libraries().list()
        const openFileId = files.activeDocument?.id
        listed.value = all.filter((file) => file.accountId || file.fileId !== openFileId)
      }),
    insert: (source) => withComponent(source, editor.insertLibraryComponent),
    update: async (componentId) => {
      const link = files.activeDocument?.libraries?.[componentId]
      if (!link) return
      await withComponent(link.source, (component) => {
        const document = files.activeDocument
        if (document)
          editor.commit([createImportOperation(document, component, createNodeId('page'))])
      })
    },
    unlink: (componentId) => {
      editor.commit([{ kind: 'unlinkLibraryComponent', id: componentId }])
    },
    goToOriginal: (componentId) => {
      const source = files.activeDocument?.libraries?.[componentId]?.source
      if (source && !source.accountId) openOriginal(source)
    }
  }
}
