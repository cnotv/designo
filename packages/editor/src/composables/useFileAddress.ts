import { onScopeDispose, watch, type Ref } from 'vue'
import { fileIdFromSearch, fileLink } from '../editing/fileLinks.ts'

/**
 * Keeps the address bar naming the open file, so it can be copied and shared, and follows the
 * browser's back and forward buttons. Outside a browser it does nothing.
 * @param selectedFileId - The open file.
 * @param onNavigate - Hears which file back or forward landed on.
 * @returns The file the page was opened with, if its address named one.
 */
export const useFileAddress = (
  selectedFileId: Readonly<Ref<string | undefined>>,
  onNavigate: (fileId: string) => void
): string | undefined => {
  if (typeof window === 'undefined') return undefined

  const showInAddress = (fileId: string, method: 'pushState' | 'replaceState'): void => {
    if (fileIdFromSearch(window.location.search) === fileId) return
    window.history[method](null, '', fileLink(window.location.href, fileId))
  }

  // The first file, and the one that follows a deleted file, take the current history entry.
  watch(selectedFileId, (fileId, previousFileId) => {
    if (fileId) showInAddress(fileId, previousFileId ? 'pushState' : 'replaceState')
  })

  const followHistory = (): void => {
    const fileId = fileIdFromSearch(window.location.search)
    if (fileId && fileId !== selectedFileId.value) onNavigate(fileId)
    // A file that is gone leaves the open one, which the address then has to name again.
    if (selectedFileId.value && fileId !== selectedFileId.value) {
      showInAddress(selectedFileId.value, 'replaceState')
    }
  }
  window.addEventListener('popstate', followHistory)
  onScopeDispose(() => window.removeEventListener('popstate', followHistory))

  return fileIdFromSearch(window.location.search)
}
