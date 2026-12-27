import { ref } from 'vue'
import type { Editor } from './types.ts'

type SnappingActions = Pick<Editor, 'snapEnabled' | 'toggleSnapping'>

/**
 * Whether a drag pulls a layer into line. The view only, so it is neither in the file nor in the
 * undo history.
 * @returns The setting and the action that flips it.
 */
export const useSnapping = (): SnappingActions => {
  const snapEnabled = ref(true)
  return {
    snapEnabled,
    toggleSnapping: () => {
      snapEnabled.value = !snapEnabled.value
    }
  }
}
