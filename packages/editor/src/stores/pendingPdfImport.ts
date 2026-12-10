import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

/**
 * A PDF chosen on the files list, waiting for the new file made for it to open in the editor,
 * which imports it there.
 */
export const usePendingPdfImportStore = defineStore('pendingPdfImport', () => ({
  file: shallowRef<File>()
}))
