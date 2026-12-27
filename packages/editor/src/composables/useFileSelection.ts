import { ref } from 'vue'
import { toggleInSelection } from '../editing/selection.ts'
import { useFilesStore } from '../stores/files.ts'

/**
 * Ticking several files in the files list to duplicate or delete them together.
 * @returns The ticked ids, the toggle and the two actions; deleting asks first.
 */
export const useFileSelection = () => {
  const files = useFilesStore()
  const tickedIds = ref<string[]>([])
  const isDeleteOpen = ref(false)

  const toggle = (fileId: string): void => {
    tickedIds.value = toggleInSelection(tickedIds.value, fileId)
  }
  const clear = (): void => {
    tickedIds.value = []
  }
  // One after the other, so the copies keep the order they were ticked in.
  const runOnTicked = async (action: (fileId: string) => Promise<unknown>): Promise<void> => {
    const ids = [...tickedIds.value]
    clear()
    await ids.reduce<Promise<unknown>>(
      (previous, id) => previous.then(() => action(id)),
      Promise.resolve()
    )
  }

  return {
    tickedIds,
    toggle,
    clear,
    isDeleteOpen,
    duplicateTicked: () => runOnTicked((id) => files.duplicateFile(id)),
    deleteTicked: async () => {
      isDeleteOpen.value = false
      await runOnTicked((id) => files.deleteFile(id))
    }
  }
}
