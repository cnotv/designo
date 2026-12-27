import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import { getGuideBoxes } from '../editing/rulerGuides.ts'
import type { RulerGuides } from '../editing/types.ts'
import type { EditorStore } from '../stores/types.ts'

const NO_GUIDES: RulerGuides = { x: [], y: [] }

// Guides and the rulers are a habit of this browser, so they are kept here and not in the file.
const rulersVisible = useLocalStorage('designo.rulers', false)
const storedGuides = useLocalStorage<Record<string, RulerGuides>>('designo.ruler-guides', {})

const isNumberList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'number')

/**
 * The rulers on the canvas edges and the guides dragged out of them, for the page on show. The
 * all pages view has none, because its coordinates are not a page's own.
 * @param editor - The editor state.
 * @returns Whether the rulers show, the page's guides, how to change them and what drags snap to.
 */
export const useRulerGuides = (editor: EditorStore) => {
  const key = computed(() =>
    editor.document && !editor.isAllPages
      ? `${editor.document.id}:${editor.document.rootId}`
      : undefined
  )
  const guides = computed<RulerGuides>(() => {
    const stored = key.value === undefined ? undefined : storedGuides.value[key.value]
    return stored && isNumberList(stored.x) && isNumberList(stored.y) ? stored : NO_GUIDES
  })
  const setGuides = (next: RulerGuides): void => {
    if (key.value !== undefined) storedGuides.value = { ...storedGuides.value, [key.value]: next }
  }
  const lines = computed(() => (rulersVisible.value ? getGuideBoxes(guides.value) : []))
  return {
    rulersVisible,
    guides,
    setGuides,
    lines,
    canUse: computed(() => key.value !== undefined)
  }
}
