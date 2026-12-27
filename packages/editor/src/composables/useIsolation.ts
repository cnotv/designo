import { ref, type Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import type { Editor } from './types.ts'

type IsolationActions = Pick<Editor, 'isolatedId' | 'isolateSelection' | 'exitIsolation'>

/**
 * Showing one layer alone: the canvas draws the rest faintly. The view only, so it is neither in
 * the file nor in the undo history.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @returns The isolated layer and the actions that start and end isolation.
 */
export const useIsolation = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>
): IsolationActions => {
  const isolatedId = ref<string>()
  return {
    isolatedId,
    isolateSelection: () => {
      const [first] = selection.value
      if (first !== undefined && document.value?.nodes[first]) isolatedId.value = first
    },
    exitIsolation: () => {
      isolatedId.value = undefined
    }
  }
}
