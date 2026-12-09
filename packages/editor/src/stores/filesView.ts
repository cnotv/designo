import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'
import { nextTick, ref } from 'vue'
import { filesViewLink, isFilesViewSearch } from '../editing/fileLinks.ts'

/** Whether the files view covers the editor. It is in the address, so Back closes it. */
export const useFilesViewStore = defineStore('filesView', () => {
  const isOpen = ref(isFilesViewSearch(window.location.search))
  useEventListener(window, 'popstate', () => {
    isOpen.value = isFilesViewSearch(window.location.search)
  })
  const show = (open: boolean, method: 'pushState' | 'replaceState'): void => {
    if (open === isOpen.value) return
    isOpen.value = open
    window.history[method](window.history.state, '', filesViewLink(window.location.href, open))
  }
  return {
    isOpen,
    open: () => show(true, 'pushState'),
    close: () => show(false, 'pushState'),
    // Opening a file pushes its own address once watchers run, still carrying this view; that new
    // entry then drops the view, so Back from the file returns here.
    closeIntoFile: async (selectFile: () => void): Promise<void> => {
      isOpen.value = false
      selectFile()
      await nextTick()
      window.history.replaceState(
        window.history.state,
        '',
        filesViewLink(window.location.href, false)
      )
    }
  }
})
