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
import { computed, ref, type Component } from 'vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { canAlign, canDistribute } from '../editing/alignment.ts'
import type { AlignKind, AlignTo, DistributeAxis } from '../editing/types.ts'

const editor = useEditorStore()

const ALIGN_TARGETS: readonly { value: AlignTo; label: string }[] = [
  { value: 'frame', label: 'Frame' },
  { value: 'selection', label: 'Selection' }
]

// Until a person picks, several layers align to each other and one aligns to its frame, which is
// what align did before it could be chosen.
const chosenTarget = ref<AlignTo>()
const alignTo = computed<AlignTo>(
  () => chosenTarget.value ?? (editor.selection.length >= 2 ? 'selection' : 'frame')
)
const chooseTarget = (value: unknown): void => {
  if (value === 'frame' || value === 'selection') chosenTarget.value = value
}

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
    run: () => editor.alignSelection(kind, alignTo.value),
    needsTwo: false
  })),
  {
    ...distributions.horizontal,
    run: () => editor.distributeSelection('horizontal'),
    needsTwo: true
  },
  ...(['top', 'centerY', 'bottom'] as const).map((kind) => ({
    ...alignments[kind],
    run: () => editor.alignSelection(kind, alignTo.value),
    needsTwo: false
  })),
  { ...distributions.vertical, run: () => editor.distributeSelection('vertical'), needsTwo: true }
]

// The gap between three or more layers, along the chosen direction; empty until one is typed.
const gapAxis = ref<DistributeAxis>('horizontal')
const chooseGapAxis = (value: unknown): void => {
  if (value === 'horizontal' || value === 'vertical') gapAxis.value = value
}
const setGap = (event: Event): void => {
  const typed = (event.target as HTMLInputElement).value
  const gap = Number(typed)
  if (typed.trim() !== '' && Number.isFinite(gap)) editor.distributeSelection(gapAxis.value, gap)
}

const alignEnabled = computed(() => {
  const document = editor.document
  return document ? canAlign(document, editor.selection, alignTo.value) : false
})

const distributeEnabled = computed(() => {
  const document = editor.document
  return document ? canDistribute(document, editor.selection) : false
})

type Control = (typeof controls)[number]

const isDisabled = (entry: Control): boolean =>
  entry.needsTwo ? !distributeEnabled.value : !alignEnabled.value

// A touch screen has no hover, so tapping a greyed button opens its reason for a moment. The
// timeout lets the tooltip's own close on click run first.
const REASON_SECONDS = 3000
const shownReason = ref<string>()

const showReasonOnTap = (entry: Control): void => {
  if (!isDisabled(entry)) return
  setTimeout(() => {
    shownReason.value = entry.label
    setTimeout(() => {
      if (shownReason.value === entry.label) shownReason.value = undefined
    }, REASON_SECONDS)
  }, 0)
}

const reasonFor = (entry: Control): string => {
  if (entry.needsTwo) return 'Select 3 or more layers to distribute'
  return alignTo.value === 'selection'
    ? 'Select 2 or more layers to align them to each other'
    : 'Select a layer inside a frame to align it to the frame'
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <ToggleGroup
      :model-value="alignTo"
      type="single"
      size="sm"
      variant="outline"
      aria-label="Align to"
      class="w-fit"
      @update:model-value="chooseTarget"
    >
      <ToggleGroupItem
        v-for="target in ALIGN_TARGETS"
        :key="target.value"
        :value="target.value"
        class="data-[state=on]:bg-accent data-[state=on]:text-accent-foreground h-8 px-3 text-xs"
      >
        {{ target.label }}
      </ToggleGroupItem>
    </ToggleGroup>
    <div class="grid w-fit grid-cols-4 gap-0.5" role="group" aria-label="Align and distribute">
      <Tooltip
        v-for="entry in controls"
        :key="entry.label"
        :open="shownReason === entry.label || undefined"
        @update:open="
          (isOpen) => !isOpen && shownReason === entry.label && (shownReason = undefined)
        "
      >
        <!-- A disabled button gets no pointer events, so the wrapper is what the tooltip hangs on. -->
        <TooltipTrigger as-child>
          <span
            class="inline-flex"
            :tabindex="isDisabled(entry) ? 0 : undefined"
            @click="showReasonOnTap(entry)"
          >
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
    <div class="flex items-center gap-2" role="group" aria-label="Gap between layers">
      <ToggleGroup
        :model-value="gapAxis"
        type="single"
        size="sm"
        variant="outline"
        aria-label="Gap direction"
        @update:model-value="chooseGapAxis"
      >
        <ToggleGroupItem
          value="horizontal"
          class="data-[state=on]:bg-accent data-[state=on]:text-accent-foreground h-8 px-3 text-xs"
        >
          Across
        </ToggleGroupItem>
        <ToggleGroupItem
          value="vertical"
          class="data-[state=on]:bg-accent data-[state=on]:text-accent-foreground h-8 px-3 text-xs"
        >
          Down
        </ToggleGroupItem>
      </ToggleGroup>
      <Input
        type="number"
        class="h-8 w-20 text-xs"
        placeholder="Gap"
        aria-label="Gap between layers"
        :disabled="!distributeEnabled"
        @change="setGap"
      />
    </div>
  </div>
</template>
