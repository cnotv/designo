import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fileIdFromAddress, fileLink, filesListLink } from '../editing/fileLinks.ts'

const fileIdOfPage = (): string | undefined =>
  fileIdFromAddress(window.location.pathname, window.location.search)

/**
 * Which page shows: the files list, or one file in the editor. It is the address, `/files` or
 * `/files/<id>`, so a file can be linked to and Back and Forward move between them.
 */
export const useRouteStore = defineStore('route', () => {
  const fileId = ref(fileIdOfPage())
  useEventListener(window, 'popstate', () => {
    fileId.value = fileIdOfPage()
  })
  const go = (next: string | undefined, method: 'pushState' | 'replaceState'): void => {
    if (next === fileId.value) return
    fileId.value = next
    const href = next ? fileLink(window.location.href, next) : filesListLink(window.location.href)
    window.history[method](null, '', href)
  }
  return {
    fileId,
    openFile: (next: string): void => go(next, 'pushState'),
    openList: (): void => go(undefined, 'pushState'),
    // A link to a file that is gone lands on the list, without a history entry to come back to.
    leaveMissingFile: (): void => go(undefined, 'replaceState')
  }
})
