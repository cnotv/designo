import { defineStore } from 'pinia'
import { useLibraries } from '../composables/useLibraries.ts'
import { useEditorStore } from './editor.ts'
import { useFilesStore } from './files.ts'

/** Components of other files and the state of the open file's copies. */
export const useLibrariesStore = defineStore('libraries', () =>
  useLibraries(useFilesStore(), useEditorStore())
)
