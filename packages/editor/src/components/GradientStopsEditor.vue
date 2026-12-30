<script setup lang="ts">
import type { Gradient } from '@designo/core'
import { Minus } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  MAX_GRADIENT_STOPS,
  MIN_GRADIENT_STOPS,
  addStopAt,
  moveStop,
  readStopPercent,
  removeStop
} from '../editing/gradientStops.ts'
import { keepAlpha, withStopColor } from '../editing/effectProperties.ts'

const props = defineProps<{ gradient: Gradient }>()
const emit = defineEmits<{ update: [gradient: Gradient] }>()

const HEX_COLOR = /^#[\da-f]{6}$/i
const PERCENT = 100
const KEY_STEP = 0.01
// A handle pulled this far above or below the bar is dropped, which removes it.
const REMOVE_DISTANCE_PIXELS = 48

const selectedIndex = ref(0)
// While a handle is dragged the bar follows it; the document takes one change when it is let go.
const dragged = ref<Gradient | null>(null)
const track = ref<HTMLElement | null>(null)

const shown = computed(() => dragged.value ?? props.gradient)
const canRemove = computed(() => props.gradient.stops.length > MIN_GRADIENT_STOPS)
const canAdd = computed(() => props.gradient.stops.length < MAX_GRADIENT_STOPS)

const barBackground = computed(
  () =>
    `linear-gradient(90deg, ${shown.value.stops
      .map((stop) => `${stop.color} ${stop.offset * PERCENT}%`)
      .join(', ')})`
)

const offsetAt = (clientX: number): number => {
  const box = track.value?.getBoundingClientRect()
  return box && box.width > 0 ? (clientX - box.left) / box.width : 0
}

const selectedStopIndex = computed(() =>
  Math.min(selectedIndex.value, props.gradient.stops.length - 1)
)

const addAt = (offset: number): void => {
  const change = addStopAt(props.gradient, offset)
  if (!change) return
  selectedIndex.value = change.selectedIndex
  emit('update', change.gradient)
}

const addFromBar = (event: PointerEvent): void => {
  if (event.target === event.currentTarget) addAt(offsetAt(event.clientX))
}

const addInMiddleOfLargestGap = (): void => {
  const gaps = props.gradient.stops.slice(1).map((stop, index) => ({
    start: props.gradient.stops[index]?.offset ?? 0,
    size: stop.offset - (props.gradient.stops[index]?.offset ?? 0)
  }))
  const widest = gaps.reduce(
    (best, gap) => (gap.size > best.size ? gap : best),
    gaps[0] ?? { start: 0, size: 1 }
  )
  addAt(widest.start + widest.size / 2)
}

// Capture keeps the moves coming when the finger leaves the handle; a pointer that is already
// gone (a synthetic one, in a test) cannot be captured and the drag still works on the handle.
const capturePointer = (event: PointerEvent): void => {
  try {
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  } catch {
    // Nothing to capture.
  }
}

const startDrag = (index: number, event: PointerEvent): void => {
  selectedIndex.value = index
  dragged.value = props.gradient
  capturePointer(event)
}

const drag = (index: number, event: PointerEvent): void => {
  if (dragged.value) dragged.value = moveStop(props.gradient, index, offsetAt(event.clientX))
}

const isFarFromBar = (event: PointerEvent): boolean => {
  const box = track.value?.getBoundingClientRect()
  return !!box && Math.abs(event.clientY - (box.top + box.height / 2)) > REMOVE_DISTANCE_PIXELS
}

const endDrag = (index: number, event: PointerEvent): void => {
  const result = dragged.value
  dragged.value = null
  if (!result) return
  const removed =
    isFarFromBar(event) && canRemove.value ? removeStop(props.gradient, index) : undefined
  if (removed) {
    selectedIndex.value = 0
    emit('update', removed)
  } else if (result !== props.gradient) emit('update', result)
}

const moveWithKeys = (index: number, event: KeyboardEvent): void => {
  const step = event.key === 'ArrowLeft' ? -KEY_STEP : event.key === 'ArrowRight' ? KEY_STEP : 0
  const stop = props.gradient.stops[index]
  if (step === 0 || !stop) return
  event.preventDefault()
  emit('update', moveStop(props.gradient, index, stop.offset + step))
}

const updatePercent = (index: number, event: Event): void => {
  const offset = readStopPercent((event.target as HTMLInputElement).value)
  if (offset !== undefined) emit('update', moveStop(props.gradient, index, offset))
}

const updateColor = (index: number, event: Event): void => {
  const color = (event.target as HTMLInputElement).value.trim()
  const previous = props.gradient.stops[index]
  if (!HEX_COLOR.test(color) || !previous) return
  emit(
    'update',
    withStopColor(props.gradient, index, keepAlpha(previous.color, color.toLowerCase()))
  )
}

const remove = (index: number): void => {
  const removed = removeStop(props.gradient, index)
  if (removed) emit('update', removed)
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="px-3">
      <div
        ref="track"
        data-testid="gradient-bar"
        class="border-border relative h-6 touch-none rounded-md border"
        :style="{ background: barBackground }"
        @pointerdown="addFromBar"
      >
        <button
          v-for="(stop, index) in shown.stops"
          :key="index"
          type="button"
          role="slider"
          :aria-label="`Gradient stop ${index + 1}`"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(stop.offset * PERCENT)"
          class="absolute top-full flex size-8 -translate-x-1/2 touch-none items-start justify-center outline-none"
          :style="{ left: `${stop.offset * PERCENT}%` }"
          @pointerdown.stop="startDrag(index, $event)"
          @pointermove="drag(index, $event)"
          @pointerup="endDrag(index, $event)"
          @pointercancel="dragged = null"
          @keydown="moveWithKeys(index, $event)"
          @focus="selectedIndex = index"
        >
          <span
            class="mt-1 size-4 rounded-full border-2 border-white shadow ring-1 ring-black/30"
            :class="index === selectedStopIndex ? 'ring-2 ring-blue-500' : ''"
            :style="{ background: stop.color }"
          />
        </button>
      </div>
    </div>
    <div class="mt-7 flex flex-col gap-1">
      <div
        v-for="(stop, index) in gradient.stops"
        :key="index"
        class="flex items-center gap-1.5 rounded-md p-0.5"
        :class="index === selectedStopIndex ? 'bg-accent' : 'bg-muted/50'"
        @pointerdown="selectedIndex = index"
      >
        <Input
          type="number"
          min="0"
          max="100"
          :aria-label="`Gradient stop ${index + 1} position`"
          :model-value="Math.round(stop.offset * PERCENT)"
          class="h-8 w-14 shrink-0 text-xs tabular-nums"
          @change="updatePercent(index, $event)"
        />
        <Input
          type="color"
          :aria-label="`Gradient stop ${index + 1} colour`"
          :model-value="stop.color.slice(0, 7)"
          class="h-8 min-w-0 flex-1"
          @change="updateColor(index, $event)"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          :aria-label="`Remove gradient stop ${index + 1}`"
          :disabled="!canRemove"
          @click="remove(index)"
        >
          <Minus />
        </Button>
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="justify-start text-xs"
        :disabled="!canAdd"
        @click="addInMiddleOfLargestGap"
      >
        Add stop
      </Button>
    </div>
  </div>
</template>
