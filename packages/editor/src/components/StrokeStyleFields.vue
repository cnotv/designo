<script setup lang="ts">
import { getStrokeDashPattern, type DesignNode, type DesignNodePatch } from '@designo/core'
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
import {
  DEFAULT_STROKE_DASH,
  STROKE_POSITION_OPTIONS,
  readStrokePosition
} from '@/editing/strokeStyleOptions.ts'
import { SEGMENTED_ITEM_CLASSES, SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const SOLID = 'solid'
const DASHED = 'dashed'

// A path or a text has no edge to sit on, so only the dash applies.
const hasEdge = computed(() => props.node.type !== 'path' && props.node.type !== 'text')
const dash = computed(() => getStrokeDashPattern(props.node))
const lineStyle = computed(() => (dash.value.length > 0 ? DASHED : SOLID))

const updatePosition = (raw: unknown): void => {
  const strokePosition = readStrokePosition(raw)
  if (strokePosition) emit('update', { strokePosition })
}

const updateLineStyle = (raw: unknown): void => {
  if (raw === DASHED) emit('update', { strokeDash: [...DEFAULT_STROKE_DASH] })
  else if (raw === SOLID) emit('update', { strokeDash: null })
}

const updateDashPart = (index: 0 | 1, event: Event): void => {
  const raw = (event.target as HTMLInputElement).value
  const value = Number(raw)
  if (raw.trim() === '' || !Number.isFinite(value) || value <= 0) return
  const [currentDash = DEFAULT_STROKE_DASH[0], currentGap = DEFAULT_STROKE_DASH[1]] = dash.value
  emit('update', { strokeDash: index === 0 ? [value, currentGap] : [currentDash, value] })
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <ToggleGroup
      v-if="hasEdge"
      type="single"
      size="sm"
      aria-label="Stroke position"
      :spacing="0.5"
      :class="SEGMENTED_TRACK_CLASSES"
      :model-value="node.strokePosition ?? 'centre'"
      @update:model-value="updatePosition"
    >
      <ToggleGroupItem
        v-for="option in STROKE_POSITION_OPTIONS"
        :key="option.value"
        :class="SEGMENTED_ITEM_CLASSES"
        :value="option.value"
        :aria-label="`${option.label} stroke`"
        class="px-2 text-xs"
      >
        {{ option.label }}
      </ToggleGroupItem>
    </ToggleGroup>
    <div class="flex gap-2">
      <Select :model-value="lineStyle" @update:model-value="updateLineStyle">
        <SelectTrigger class="h-7 flex-1 text-xs" aria-label="Stroke line style">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem :value="SOLID">Solid</SelectItem>
          <SelectItem :value="DASHED">Dashed</SelectItem>
        </SelectContent>
      </Select>
      <template v-if="dash.length > 0">
        <Input
          type="number"
          min="1"
          aria-label="Stroke dash length"
          :model-value="dash[0]"
          class="h-7 w-16 shrink-0 text-xs tabular-nums"
          @change="updateDashPart(0, $event)"
        />
        <Input
          type="number"
          min="1"
          aria-label="Stroke gap length"
          :model-value="dash[1]"
          class="h-7 w-16 shrink-0 text-xs tabular-nums"
          @change="updateDashPart(1, $event)"
        />
      </template>
    </div>
  </div>
</template>
