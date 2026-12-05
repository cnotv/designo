import type { Ref } from 'vue'
import type { Interaction, Point } from '../editing/types.ts'
import { pinchViewport } from '../editing/viewport.ts'
import type { EditorStore } from '../stores/types.ts'
import type { PinchGesture } from './types.ts'

/**
 * Turns a second finger on the canvas into a pinch. Whatever the first finger had started is
 * dropped, and the selection returns to what it was before that finger landed.
 * @param editor - The editor state.
 * @param interaction - The running drag, which the pinch replaces.
 * @returns What to call as pointers land, move and lift.
 */
export const usePinch = (
  editor: Pick<EditorStore, 'selection' | 'select' | 'viewport' | 'setViewport'>,
  interaction: Ref<Interaction>
): PinchGesture => {
  // In the order they landed.
  let pointers: readonly (readonly [number, Point])[] = []
  let selectionBefore: readonly string[] = []

  return {
    press: (pointerId, point) => {
      if (pointers.length === 0) selectionBefore = [...editor.selection]
      pointers = [...pointers.filter(([id]) => id !== pointerId), [pointerId, point]]
      const [first, second, third] = pointers
      if (!first || !second) return false
      if (third) return true
      // ponytail: a point the pen placed with the first finger stays; undo it if phones draw paths.
      editor.select(selectionBefore)
      interaction.value = {
        kind: 'pinching',
        pointerIds: [first[0], second[0]],
        startFingers: [first[1], second[1]],
        startViewport: editor.viewport
      }
      return true
    },
    move: (pointerId, point) => {
      if (!pointers.some(([id]) => id === pointerId)) return false
      pointers = pointers.map((entry) => (entry[0] === pointerId ? [pointerId, point] : entry))
      const state = interaction.value
      if (state.kind !== 'pinching') return false
      const positions = new Map(pointers)
      const [first, second] = state.pointerIds.map((id) => positions.get(id))
      if (first && second) {
        editor.setViewport(pinchViewport(state.startViewport, state.startFingers, [first, second]))
      }
      return true
    },
    lift: (pointerId) => {
      pointers = pointers.filter(([id]) => id !== pointerId)
      const state = interaction.value
      if (state.kind !== 'pinching') return false
      if (state.pointerIds.includes(pointerId)) interaction.value = { kind: 'idle' }
      return true
    }
  }
}
