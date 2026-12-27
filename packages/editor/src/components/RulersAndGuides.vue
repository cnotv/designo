<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRulerGuides } from '../composables/useRulerGuides.ts'
import { addGuide, getRulerTicks, moveGuide, removeGuide } from '../editing/rulerGuides.ts'
import { useEditorStore } from '../stores/editor.ts'

type Axis = 'x' | 'y'
interface GuideDrag {
  axis: Axis
  // Where the guide was before the drag, or undefined for one pulled out of a ruler.
  from: number | undefined
  position: number
}

const RULER_SIZE = 20
const editor = useEditorStore()
const { rulersVisible, guides, setGuides, canUse } = useRulerGuides(editor)

const root = ref<HTMLElement>()
const drag = ref<GuideDrag>()

const isShown = computed(() => rulersVisible.value && canUse.value)
const horizontalTicks = computed(() =>
  getRulerTicks(editor.viewport.offsetX, editor.viewport.scale, editor.canvasSize.width)
)
const verticalTicks = computed(() =>
  getRulerTicks(editor.viewport.offsetY, editor.viewport.scale, editor.canvasSize.height)
)

const screenOf = (axis: Axis, world: number): number =>
  world * editor.viewport.scale + (axis === 'x' ? editor.viewport.offsetX : editor.viewport.offsetY)

// Guides with the one being dragged shown where it is now, the rest where they are.
const shownGuides = computed(() =>
  (['x', 'y'] as const).flatMap((axis) => {
    const placed = guides.value[axis].filter(
      (position) => !(drag.value?.axis === axis && drag.value.from === position)
    )
    const dragged = drag.value?.axis === axis ? [drag.value.position] : []
    return [...placed, ...dragged].map((position) => ({
      axis,
      position,
      screen: screenOf(axis, position),
      isDragged: drag.value?.axis === axis && drag.value.position === position
    }))
  })
)

const pointerWorld = (event: PointerEvent, axis: Axis): number => {
  const box = root.value?.getBoundingClientRect()
  const screen = axis === 'x' ? event.clientX - (box?.left ?? 0) : event.clientY - (box?.top ?? 0)
  const offset = axis === 'x' ? editor.viewport.offsetX : editor.viewport.offsetY
  return (screen - offset) / editor.viewport.scale
}

const isOverRuler = (event: PointerEvent, axis: Axis): boolean => {
  const box = root.value?.getBoundingClientRect()
  const screen = axis === 'x' ? event.clientX - (box?.left ?? 0) : event.clientY - (box?.top ?? 0)
  return screen < RULER_SIZE
}

const startDrag = (event: PointerEvent, axis: Axis, from: number | undefined): void => {
  if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId)
  drag.value = { axis, from, position: Math.round(pointerWorld(event, axis)) }
}
const moveDrag = (event: PointerEvent): void => {
  const current = drag.value
  if (current) drag.value = { ...current, position: Math.round(pointerWorld(event, current.axis)) }
}
// Letting go over the ruler it came from takes the guide back; anywhere else drops it there.
const endDrag = (event: PointerEvent): void => {
  const current = drag.value
  drag.value = undefined
  if (!current) return
  const { axis, from, position } = current
  if (isOverRuler(event, axis)) {
    setGuides(from === undefined ? guides.value : removeGuide(guides.value, axis, from))
  } else {
    setGuides(
      from === undefined
        ? addGuide(guides.value, axis, position)
        : moveGuide(guides.value, axis, from, position)
    )
  }
}
const cancelDrag = (): void => {
  drag.value = undefined
}
</script>

<template>
  <div v-if="isShown" ref="root" class="pointer-events-none absolute inset-0 z-10 overflow-hidden">
    <div
      v-for="guide in shownGuides"
      :key="`${guide.axis}-${guide.position}-${guide.isDragged}`"
      class="pointer-events-auto absolute touch-none"
      :class="
        guide.axis === 'x'
          ? 'inset-y-0 w-3 -translate-x-1/2 cursor-ew-resize'
          : 'inset-x-0 h-3 -translate-y-1/2 cursor-ns-resize'
      "
      :style="guide.axis === 'x' ? { left: `${guide.screen}px` } : { top: `${guide.screen}px` }"
      data-testid="guide"
      :data-axis="guide.axis"
      :data-position="guide.position"
      @pointerdown.stop="startDrag($event, guide.axis, guide.position)"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
    >
      <span
        class="bg-cyan-600 absolute"
        :class="guide.axis === 'x' ? 'inset-y-0 left-1/2 w-px' : 'inset-x-0 top-1/2 h-px'"
      />
      <span
        v-if="guide.isDragged"
        class="absolute rounded-sm bg-cyan-700 px-1.5 py-0.5 text-xs text-white"
        :class="guide.axis === 'x' ? 'top-7 left-2' : 'top-2 left-7'"
        role="status"
      >
        {{ guide.axis }} {{ guide.position }}
      </span>
    </div>
    <div
      class="bg-muted text-muted-foreground pointer-events-auto absolute top-0 right-0 left-5 h-5 touch-none cursor-ns-resize border-b text-[10px]"
      data-testid="ruler-top"
      @pointerdown.stop="startDrag($event, 'y', undefined)"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
    >
      <span
        v-for="tick in horizontalTicks"
        :key="tick.value"
        class="pointer-events-none absolute top-0 h-full border-l pl-1 leading-5"
        :style="{ left: `${tick.position}px` }"
        >{{ tick.value }}</span
      >
    </div>
    <div
      class="bg-muted text-muted-foreground pointer-events-auto absolute top-5 bottom-0 left-0 w-5 touch-none cursor-ew-resize border-r text-[10px]"
      data-testid="ruler-left"
      @pointerdown.stop="startDrag($event, 'x', undefined)"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
    >
      <span
        v-for="tick in verticalTicks"
        :key="tick.value"
        class="pointer-events-none absolute left-0 w-full border-t pt-0.5 text-center [writing-mode:vertical-rl]"
        :style="{ top: `${tick.position - RULER_SIZE}px` }"
        >{{ tick.value }}</span
      >
    </div>
    <div class="bg-muted pointer-events-none absolute top-0 left-0 size-5 border-r border-b" />
  </div>
</template>
