<script setup lang="ts">
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween
} from 'lucide-vue-next'
import { computed, type Component } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { canAlign, canDistribute } from '../editing/alignment.ts'
import type { AlignKind, DistributeAxis } from '../editing/types.ts'

const editor = useEditorStore()

const alignments: Record<AlignKind, { label: string; icon: Component }> = {
  left: { label: 'Align left', icon: AlignStartVertical },
  centerX: { label: 'Align horizontal centre', icon: AlignCenterVertical },
  right: { label: 'Align right', icon: AlignEndVertical },
  top: { label: 'Align top', icon: AlignStartHorizontal },
  centerY: { label: 'Align vertical centre', icon: AlignCenterHorizontal },
  bottom: { label: 'Align bottom', icon: AlignEndHorizontal }
}

const distributions: Record<DistributeAxis, { label: string; icon: Component }> = {
  horizontal: { label: 'Distribute horizontally', icon: AlignHorizontalSpaceBetween },
  vertical: { label: 'Distribute vertically', icon: AlignVerticalSpaceBetween }
}

// Two rows of four, each along one axis: the horizontal row first, then the vertical one. Every
// button stays 32 px wide for a finger, and neither row is left with a stray pair.
const controls: { label: string; icon: Component; run: () => void; needsTwo: boolean }[] = [
  ...(['left', 'centerX', 'right'] as const).map((kind) => ({
    ...alignments[kind],
    run: () => editor.alignSelection(kind),
    needsTwo: false
  })),
  {
    ...distributions.horizontal,
    run: () => editor.distributeSelection('horizontal'),
    needsTwo: true
  },
  ...(['top', 'centerY', 'bottom'] as const).map((kind) => ({
    ...alignments[kind],
    run: () => editor.alignSelection(kind),
    needsTwo: false
  })),
  { ...distributions.vertical, run: () => editor.distributeSelection('vertical'), needsTwo: true }
]

const alignEnabled = computed(() => {
  const document = editor.document
  return document ? canAlign(document, editor.selection) : false
})

const distributeEnabled = computed(() => {
  const document = editor.document
  return document ? canDistribute(document, editor.selection) : false
})

type Control = (typeof controls)[number]

const isDisabled = (entry: Control): boolean =>
  entry.needsTwo ? !distributeEnabled.value : !alignEnabled.value

const reasonFor = (entry: Control): string =>
  entry.needsTwo
    ? 'Select 3 or more layers to distribute'
    : 'Select 2 or more layers, or a layer inside a frame, to align'
</script>

<template>
  <div class="grid w-fit grid-cols-4 gap-0.5" role="group" aria-label="Align and distribute">
    <Tooltip v-for="entry in controls" :key="entry.label">
      <!-- A disabled button gets no pointer events, so the wrapper is what the tooltip hangs on. -->
      <TooltipTrigger as-child>
        <span class="inline-flex" :tabindex="isDisabled(entry) ? 0 : undefined">
          <Button
            variant="ghost"
            size="icon-sm"
            :aria-label="entry.label"
            :disabled="isDisabled(entry)"
            @click="entry.run"
          >
            <component :is="entry.icon" />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{{ isDisabled(entry) ? reasonFor(entry) : entry.label }}</TooltipContent>
    </Tooltip>
  </div>
</template>
