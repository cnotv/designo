import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  chatIdFromSearch,
  chatLink,
  fileIdFromAddress,
  fileLink,
  folderLink,
  folderSegmentFromAddress,
  filesListLink,
  isChatPath,
  pageViewFromSearch,
  pageViewLink
} from '../editing/fileLinks.ts'
import { layerFromSearch, withoutLayer } from '../editing/layerLinks.ts'
import type { PageView } from '../editing/types.ts'

const fileIdOfPage = (): string | undefined =>
  fileIdFromAddress(window.location.pathname, window.location.search)

/**
 * Which page shows: the files list, one file in the editor, or the AI chat. It is the address,
 * `/files`, `/folders/<folder>`, `/files/<id>` or `/chat`, so each can be linked to and Back and Forward move between
 * them. Moving between them stays in the page, so a chat that is working goes on working.
 */
export const useRouteStore = defineStore('route', () => {
  const fileId = ref(fileIdOfPage())
  const isChat = ref(isChatPath(window.location.pathname))
  // The folder the address shows, as its segment: `/folders/<folder>`, where `-` is no folder.
  const folder = ref(folderSegmentFromAddress(window.location.pathname))
  // The conversation the chat's address names, as `?chat=` gives it.
  const chatId = ref(chatIdFromSearch(window.location.search))
  // The page or all pages of the open file, as `?page=` names it.
  const pageView = ref<PageView | undefined>(pageViewFromSearch(window.location.search))
  // The layer a copied link points at, until the editor has gone to it.
  const layerId = ref<string | undefined>(layerFromSearch(window.location.search))
  const finishLayerLink = (): void => {
    layerId.value = undefined
    window.history.replaceState(null, '', withoutLayer(window.location.href))
  }
  useEventListener(window, 'popstate', () => {
    fileId.value = fileIdOfPage()
    folder.value = folderSegmentFromAddress(window.location.pathname)
    isChat.value = isChatPath(window.location.pathname)
    chatId.value = chatIdFromSearch(window.location.search)
    pageView.value = pageViewFromSearch(window.location.search)
  })
  const go = (next: string | undefined, method: 'pushState' | 'replaceState'): void => {
    if (next === fileId.value && !isChat.value && folder.value === undefined) return
    folder.value = undefined
    fileId.value = next
    isChat.value = false
    pageView.value = undefined
    const href = next ? fileLink(window.location.href, next) : filesListLink(window.location.href)
    window.history[method](null, '', href)
  }
  const openFolder = (segment: string): void => {
    if (segment === folder.value && fileId.value === undefined && !isChat.value) return
    fileId.value = undefined
    isChat.value = false
    pageView.value = undefined
    folder.value = segment
    window.history.pushState(null, '', folderLink(window.location.href, segment))
  }
  const openChat = (nextChatId?: string): void => {
    if (isChat.value && (nextChatId === undefined || nextChatId === chatId.value)) return
    fileId.value = undefined
    folder.value = undefined
    isChat.value = true
    chatId.value = nextChatId
    window.history.pushState(null, '', chatLink(window.location.href, nextChatId))
  }
  // The conversation picked in the chat names itself in the address, without a history entry.
  const showChat = (nextChatId: string): void => {
    chatId.value = nextChatId
    window.history.replaceState(null, '', chatLink(window.location.href, nextChatId))
  }
  // Switching pages replaces the address rather than adding to the history, so Back leaves the file.
  const showPageView = (view: PageView): void => {
    pageView.value = view
    window.history.replaceState(null, '', pageViewLink(window.location.href, view))
  }
  return {
    fileId,
    folder,
    openFolder,
    isChat,
    chatId,
    showChat,
    pageView,
    showPageView,
    layerId,
    finishLayerLink,
    openChat,
    openFile: (next: string): void => go(next, 'pushState'),
    openList: (): void => go(undefined, 'pushState'),
    // A link to a file that is gone lands on the list, without a history entry to come back to.
    leaveMissingFile: (): void => go(undefined, 'replaceState')
  }
})
