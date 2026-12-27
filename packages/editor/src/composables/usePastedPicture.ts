import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isPictureType } from '../editing/images.ts'
import { useFilesStore } from '../stores/files.ts'
import type { EditorStore } from '../stores/types.ts'
import { useImageInsertion } from './useImageInsertion.ts'

/**
 * Pasting a picture from the system clipboard onto the page. Pressing the paste key cannot tell
 * what the clipboard holds, so the layers are pasted a moment later, unless the browser's paste
 * event arrived in between with a picture, which is placed instead.
 * @param editor - The editor.
 * @param isOwnedByAnotherElement - Whether the key or event belongs to a field or dialog.
 * @returns `pasteKeyPressed`, to call when Ctrl or Cmd V is pressed.
 */
export const usePastedPicture = (
  editor: EditorStore,
  isOwnedByAnotherElement: (target: EventTarget | null) => boolean
): { pasteKeyPressed: () => void } => {
  const files = useFilesStore()
  const { insertImageFile } = useImageInsertion(editor, files)
  const pictureArrived = ref(false)

  const onPaste = (event: ClipboardEvent): void => {
    // The demo has no picture store to keep a picture in.
    if (files.isDemo || isOwnedByAnotherElement(event.target)) return
    const picture = [...(event.clipboardData?.files ?? [])].find((file) => isPictureType(file.type))
    if (!picture) return
    event.preventDefault()
    pictureArrived.value = true
    void insertImageFile(picture)
  }

  onMounted(() => window.addEventListener('paste', onPaste))
  onBeforeUnmount(() => window.removeEventListener('paste', onPaste))

  return {
    pasteKeyPressed: () => {
      pictureArrived.value = false
      setTimeout(() => {
        if (!pictureArrived.value) editor.paste()
      }, 0)
    }
  }
}
