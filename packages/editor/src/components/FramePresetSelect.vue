<script setup lang="ts">
import { computed } from 'vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { findFramePreset, FRAME_PRESETS } from '../editing/framePresets.ts'

const props = defineProps<{ width: number; height: number }>()
const emit = defineEmits<{ pick: [size: { width: number; height: number }] }>()

const current = computed(() => findFramePreset(props.width, props.height)?.id)

const choose = (id: unknown): void => {
  const preset = FRAME_PRESETS.find((entry) => entry.id === id)
  if (preset) emit('pick', { width: preset.width, height: preset.height })
}
</script>

<template>
  <Select :model-value="current" @update:model-value="choose">
    <SelectTrigger class="col-span-2 h-7 text-xs" aria-label="Size preset">
      <SelectValue placeholder="Size preset" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem v-for="preset in FRAME_PRESETS" :key="preset.id" :value="preset.id">
        {{ preset.label }} {{ preset.width }} x {{ preset.height }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
