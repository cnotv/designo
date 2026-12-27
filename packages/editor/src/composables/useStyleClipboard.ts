import { computed, ref, type Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import { copyStyle, createPasteStyleOperations } from '../editing/styleClipboard.ts'
import type { StyleClipboard } from '../editing/types.ts'
import type { Editor } from './types.ts'

type StyleActions = Pick<Editor, 'copyStyle' | 'pasteStyle' | 'canPasteStyle'>

/**
 * Copying the look of the first selected layer and pasting it onto the selection, one undo step.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @param commit - Applies a batch of operations.
 * @returns The copy and paste actions, and whether a style is held.
 */
export const useStyleClipboard = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>,
  commit: Editor['commit']
): StyleActions => {
  const held = ref<StyleClipboard>()
  return {
    canPasteStyle: computed(() => held.value !== undefined),
    copyStyle: () => {
      const [first] = selection.value
      if (document.value && first !== undefined) held.value = copyStyle(document.value, first)
    },
    pasteStyle: () => {
      if (document.value && held.value)
        commit(createPasteStyleOperations(document.value, selection.value, held.value))
    }
  }
}
