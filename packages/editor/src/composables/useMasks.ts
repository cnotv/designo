import type { Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import { createReleaseMaskOperations, createUseAsMaskOperations } from '../editing/masks.ts'
import type { Editor } from './types.ts'

/**
 * Using a layer as a mask, and letting it go.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @param commit - Applies a batch of operations.
 * @returns The two actions.
 */
export const useMasks = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>,
  commit: Editor['commit']
): Pick<Editor, 'useSelectionAsMask' | 'releaseMask'> => ({
  useSelectionAsMask: () => {
    if (document.value) commit(createUseAsMaskOperations(document.value, selection.value))
  },
  releaseMask: () => {
    if (document.value) commit(createReleaseMaskOperations(document.value, selection.value))
  }
})
