import type { Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import { createAutoLayoutOperations } from '../editing/addAutoLayout.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import type { Editor } from './types.ts'

/**
 * Adding auto layout to the selection.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @param commit - Applies a batch of operations.
 * @returns The action that wraps the selection in a layout frame, or starts a layout on a frame.
 */
export const useAutoLayout = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>,
  commit: Editor['commit']
): Pick<Editor, 'addAutoLayout'> => ({
  addAutoLayout: () => {
    if (!document.value) return
    const change = createAutoLayoutOperations(
      document.value,
      selection.value,
      createNodeId('frame')
    )
    if (commit(change.operations)) selection.value = change.selection
  }
})
