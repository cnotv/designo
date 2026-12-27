import type { Ref } from 'vue'
import type { DesignDocument } from '@designo/core'
import { createFlipOperations } from '../editing/flip.ts'
import type { Editor } from './types.ts'
import { useIsolation } from './useIsolation.ts'
import { useSnapping } from './useSnapping.ts'
import { useStyleClipboard } from './useStyleClipboard.ts'

/**
 * What the editor does to how the selected layers look: copying and pasting a style, flipping, and
 * isolating one on the canvas, and whether a drag snaps.
 * @param document - The shown document.
 * @param selection - The selected layer ids.
 * @param commit - Applies a batch of operations.
 * @returns The actions.
 */
export const useSelectionLook = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>,
  commit: Editor['commit']
): Pick<
  Editor,
  | 'copyStyle'
  | 'pasteStyle'
  | 'canPasteStyle'
  | 'flipSelection'
  | 'isolatedId'
  | 'isolateSelection'
  | 'exitIsolation'
  | 'snapEnabled'
  | 'toggleSnapping'
> => ({
  ...useStyleClipboard(document, selection, commit),
  ...useIsolation(document, selection),
  ...useSnapping(),
  flipSelection: (axis) => {
    if (document.value) commit(createFlipOperations(document.value, selection.value, axis))
  }
})
