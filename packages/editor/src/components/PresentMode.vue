<script setup lang="ts">
import { resolveMasters } from '@designo/core'
import { exportNodeToSvg } from '@designo/exporter'
import { onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { getFrameExportTargets, getFramePageIds } from '../editing/export.ts'
import { stepFrame, swipeDirection } from '../editing/present.ts'
import { loadDocumentImages } from '../composables/exportRendering.ts'
import { usePresent } from '../composables/usePresent.ts'
import { useEditorStore } from '../stores/editor.ts'

const editor = useEditorStore()
const { isPresenting, stopPresenting } = usePresent()

const index = ref(0)
const pictureUrl = ref<string>()
const frameCount = ref(0)

const showFrame = async (): Promise<void> => {
  const stored = editor.document
  if (!stored) return
  const document = resolveMasters(stored)
  const targets = getFrameExportTargets(document, getFramePageIds(document, editor.isAllPages))
  frameCount.value = targets.length
  const target = targets[index.value]
  if (!target) return
  const { getImageHref } = await loadDocumentImages(document)
  const svg = exportNodeToSvg(document, target.id, { getImageHref })
  // A picture in an img keeps the design's own scripts and styles out of the app.
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  const previous = pictureUrl.value
  pictureUrl.value = url
  if (previous) URL.revokeObjectURL(previous)
}

const step = (direction: 1 | -1): void => {
  index.value = stepFrame(index.value, frameCount.value, direction)
  void showFrame()
}

const handleKey = (event: KeyboardEvent): void => {
  const isEscape = event.key === 'Escape'
  const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : undefined
  if (!isEscape && direction === undefined) return
  // The editor's own shortcuts must not act on the layers behind the presentation.
  event.stopImmediatePropagation()
  event.preventDefault()
  if (isEscape) stopPresenting()
  else if (direction !== undefined) step(direction)
}

const swipeStart = ref<{ x: number; y: number }>()
const startSwipe = (event: PointerEvent): void => {
  swipeStart.value = { x: event.clientX, y: event.clientY }
}
const endSwipe = (event: PointerEvent): void => {
  const start = swipeStart.value
  swipeStart.value = undefined
  const direction = start ? swipeDirection(event.clientX - start.x, event.clientY - start.y) : 0
  if (direction !== 0) step(direction)
}

watch(isPresenting, (presenting) => {
  if (presenting) {
    index.value = 0
    window.addEventListener('keydown', handleKey, true)
    void showFrame()
    return
  }
  window.removeEventListener('keydown', handleKey, true)
  if (pictureUrl.value) URL.revokeObjectURL(pictureUrl.value)
  pictureUrl.value = undefined
})

// Leaving the editor ends the presentation, so the next one does not start already open.
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKey, true)
  stopPresenting()
})
</script>

<template>
  <div
    v-if="isPresenting"
    class="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-neutral-900 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Presentation"
    @pointerdown="startSwipe"
    @pointerup="endSwipe"
  >
    <Button
      variant="secondary"
      size="sm"
      class="absolute top-3 right-3 h-8 min-w-8"
      @click="stopPresenting"
    >
      Exit
    </Button>
    <img
      v-if="pictureUrl"
      :src="pictureUrl"
      alt="The frame on show"
      class="max-h-[75vh] max-w-full rounded-sm bg-white object-contain select-none"
      draggable="false"
    />
    <p v-else-if="frameCount === 0" class="text-sm text-neutral-50">
      There are no frames to present here.
    </p>
    <div
      v-if="frameCount > 0"
      class="flex items-center gap-2 rounded-full bg-neutral-700 px-2 py-1 text-sm text-neutral-50"
    >
      <Button
        variant="ghost"
        size="icon"
        class="size-8 hover:bg-neutral-600 hover:text-neutral-50"
        aria-label="Previous frame"
        :disabled="index === 0"
        @click="step(-1)"
      >
        <ArrowLeft />
      </Button>
      <span aria-live="polite">{{ index + 1 }} / {{ frameCount }}</span>
      <Button
        variant="ghost"
        size="icon"
        class="size-8 hover:bg-neutral-600 hover:text-neutral-50"
        aria-label="Next frame"
        :disabled="index >= frameCount - 1"
        @click="step(1)"
      >
        <ArrowRight />
      </Button>
    </div>
  </div>
</template>
