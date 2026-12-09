import { computed, ref } from 'vue'
import { fileLink } from '../editing/fileLinks.ts'
import { useFilesStore } from '../stores/files.ts'

const COPIED_MARK_MILLISECONDS = 1500

/**
 * Renaming, copying a link to and deleting a file from a list of files. Deleting asks first: it
 * names the file to delete, and `confirmDelete` removes it.
 * @returns The state each action shows and the actions.
 */
export const useFileActions = () => {
  const files = useFilesStore()

  const renamingId = ref<string>()
  const draftName = ref('')
  const startRename = (summary: { id: string; name: string }): void => {
    renamingId.value = summary.id
    draftName.value = summary.name
  }
  const finishRename = (): void => {
    const fileId = renamingId.value
    renamingId.value = undefined
    if (fileId) files.renameFile(fileId, draftName.value)
  }

  const copiedId = ref<string>()
  // A page served over plain HTTP from another machine has no clipboard, so the link is shown instead.
  const copyLink = async (fileId: string): Promise<void> => {
    const link = fileLink(window.location.href, fileId)
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      files.reportError(`Copy this link: ${link}`)
      return
    }
    copiedId.value = fileId
    setTimeout(() => (copiedId.value = undefined), COPIED_MARK_MILLISECONDS)
  }

  const fileToDelete = ref<{ id: string; name: string }>()
  const isDeleteOpen = computed({
    get: () => fileToDelete.value !== undefined,
    set: (open: boolean) => {
      if (!open) fileToDelete.value = undefined
    }
  })
  const confirmDelete = (): void => {
    const target = fileToDelete.value
    fileToDelete.value = undefined
    if (target) void files.deleteFile(target.id)
  }

  return {
    renamingId,
    draftName,
    startRename,
    finishRename,
    copiedId,
    copyLink,
    fileToDelete,
    isDeleteOpen,
    confirmDelete
  }
}
