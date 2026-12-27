<script setup lang="ts">
import type { DesignNode, DesignNodePatch } from '@designo/core'
import { computed } from 'vue'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SEGMENTED_ITEM_CLASSES, SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl.ts'
import { createDefaultGradient, withStopColor } from '../editing/effectProperties.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const HEX_COLOR = /^#[\da-f]{6}$/i
const GRADIENT_KINDS = ['linear', 'radial'] as const
const FILL_TYPES = [
  { value: 'solid', label: 'Solid' },
  { value: 'gradient', label: 'Gradient' }
] as const

// A text or a group has no box of its own to blend a gradient across.
const takesGradient = computed(() => props.node.type !== 'text' && props.node.type !== 'group')

const inputValue = (event: Event): string => (event.target as HTMLInputElement).value

const updateFillType = (raw: unknown): void => {
  if (raw === 'gradient' && !props.node.gradient)
    emit('update', { gradient: createDefaultGradient(props.node) })
  if (raw === 'solid' && props.node.gradient) emit('update', { gradient: null })
}

const updateGradientKind = (raw: unknown): void => {
  const kind = GRADIENT_KINDS.find((candidate) => candidate === raw)
  if (kind && props.node.gradient) emit('update', { gradient: { ...props.node.gradient, kind } })
}

const updateGradientAngle = (event: Event): void => {
  const raw = inputValue(event)
  const angle = Number(raw)
  if (raw.trim() !== '' && Number.isFinite(angle) && props.node.gradient)
    emit('update', { gradient: { ...props.node.gradient, angle } })
}

const updateStopColor = (index: number, event: Event): void => {
  const color = inputValue(event).trim()
  if (HEX_COLOR.test(color) && props.node.gradient)
    emit('update', { gradient: withStopColor(props.node.gradient, index, color.toLowerCase()) })
}
</script>

<template>
  <div v-if="takesGradient" class="flex flex-col gap-1.5">
    <ToggleGroup
      type="single"
      size="sm"
      aria-label="Fill type"
      :spacing="0.5"
      :class="SEGMENTED_TRACK_CLASSES"
      :model-value="node.gradient ? 'gradient' : 'solid'"
      @update:model-value="updateFillType"
    >
      <ToggleGroupItem
        v-for="option in FILL_TYPES"
        :key="option.value"
        :class="SEGMENTED_ITEM_CLASSES"
        :value="option.value"
        class="px-2 text-xs"
      >
        {{ option.label }}
      </ToggleGroupItem>
    </ToggleGroup>
    <template v-if="node.gradient">
      <div class="flex gap-2">
        <Select :model-value="node.gradient.kind" @update:model-value="updateGradientKind">
          <SelectTrigger class="h-7 flex-1 text-xs" aria-label="Gradient type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="kind in GRADIENT_KINDS" :key="kind" :value="kind">
              {{ kind }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Input
          v-if="node.gradient.kind === 'linear'"
          type="number"
          aria-label="Gradient angle"
          :model-value="node.gradient.angle"
          class="h-7 w-16 shrink-0 text-xs tabular-nums"
          @change="updateGradientAngle"
        />
      </div>
      <div class="flex gap-2">
        <Input
          v-for="(stop, index) in node.gradient.stops"
          :key="index"
          type="color"
          :aria-label="`Gradient stop ${index + 1} colour`"
          :model-value="stop.color.slice(0, 7)"
          class="h-7 min-w-0 flex-1"
          @change="updateStopColor(index, $event)"
        />
      </div>
    </template>
  </div>
</template>
