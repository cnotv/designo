<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '../stores/editor.ts'

// The same step as Zoom in and Zoom out in the settings menu, so three taps double the view.
const ZOOM_STEP = 1.25

const editor = useEditorStore()
</script>

<template>
  <div class="absolute right-3 bottom-3 z-10 flex flex-col gap-1.5">
    <Button
      variant="outline"
      size="icon"
      class="size-10 shadow-md"
      aria-label="Zoom in"
      @click="editor.zoomBy(ZOOM_STEP)"
    >
      <Plus />
    </Button>
    <Button
      variant="outline"
      size="icon"
      class="size-10 shadow-md"
      aria-label="Zoom out"
      @click="editor.zoomBy(1 / ZOOM_STEP)"
    >
      <Minus />
    </Button>
  </div>
</template>
