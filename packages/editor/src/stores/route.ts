import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  CHAT_PATH,
  fileIdFromAddress,
  fileLink,
  filesListLink,
  isChatPath,
  pageViewFromSearch,
  pageViewLink
} from '../editing/fileLinks.ts'
import type { PageView } from '../editing/types.ts'

const fileIdOfPage = (): string | undefined =>
  fileIdFromAddress(window.location.pathname, window.location.search)

/**
 * Which page shows: the files list, one file in the editor, or the AI chat. It is the address,
 * `/files`, `/files/<id>` or `/chat`, so each can be linked to and Back and Forward move between
 * them. Moving between them stays in the page, so a chat that is working goes on working.
 */
export const useRouteStore = defineStore('route', () => {
  const fileId = ref(fileIdOfPage())
  const isChat = ref(isChatPath(window.location.pathname))
  // The page or all pages of the open file, as `?page=` names it.
  const pageView = ref<PageView | undefined>(pageViewFromSearch(window.location.search))
  useEventListener(window, 'popstate', () => {
    fileId.value = fileIdOfPage()
    isChat.value = isChatPath(window.location.pathname)
    pageView.value = pageViewFromSearch(window.location.search)
  })
  const go = (next: string | undefined, method: 'pushState' | 'replaceState'): void => {
    if (next === fileId.value && !isChat.value) return
    fileId.value = next
    isChat.value = false
    pageView.value = undefined
    const href = next ? fileLink(window.location.href, next) : filesListLink(window.location.href)
    window.history[method](null, '', href)
  }
  const openChat = (): void => {
    if (isChat.value) return
    fileId.value = undefined
    isChat.value = true
    window.history.pushState(null, '', new URL(CHAT_PATH, window.location.href).href)
  }
  // Switching pages replaces the address rather than adding to the history, so Back leaves the file.
  const showPageView = (view: PageView): void => {
    pageView.value = view
    window.history.replaceState(null, '', pageViewLink(window.location.href, view))
  }
  return {
    fileId,
    isChat,
    pageView,
    showPageView,
    openChat,
    openFile: (next: string): void => go(next, 'pushState'),
    openList: (): void => go(undefined, 'pushState'),
    // A link to a file that is gone lands on the list, without a history entry to come back to.
    leaveMissingFile: (): void => go(undefined, 'replaceState')
  }
})
