import type { Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import { parentLayerId, steppedLayerId, type LayerStep } from '../editing/layerStepping.ts'
import type { Editor } from './types.ts'

/**
 * Moving the selection through the layers without the pointer.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @returns The actions that step to the next, previous and parent layer.
 */
export const useLayerStepping = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>
): Pick<Editor, 'selectSteppedLayer' | 'selectParentLayer' | 'canSelectParentLayer'> => {
  return {
    selectSteppedLayer: (step: LayerStep) => {
      if (!document.value) return
      const next = steppedLayerId(document.value, selection.value[0], step)
      if (next !== undefined) selection.value = [next]
    },
    selectParentLayer: () => {
      const current = selection.value[0]
      const parent =
        document.value && current !== undefined ? parentLayerId(document.value, current) : undefined
      if (parent !== undefined) selection.value = [parent]
    },
    canSelectParentLayer: () => {
      const current = selection.value[0]
      return Boolean(
        document.value && current !== undefined && parentLayerId(document.value, current)
      )
    }
  }
}
