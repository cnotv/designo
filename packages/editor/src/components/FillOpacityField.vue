<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@/components/ui/input'
import { readFillAlpha, withFillAlpha } from '../editing/fillAlpha.ts'

const props = defineProps<{ fill: string }>()
const emit = defineEmits<{ change: [fill: string] }>()

const percent = computed(() => readFillAlpha(props.fill))

const commit = (event: Event): void => {
  const typed = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(typed)) emit('change', withFillAlpha(props.fill, typed))
}
</script>

<template>
  <div class="relative w-16 shrink-0">
    <Input
      type="number"
      min="0"
      max="100"
      aria-label="Fill opacity"
      :model-value="percent"
      class="h-7 pr-5 text-xs"
      @change="commit"
    />
    <span class="text-muted-foreground pointer-events-none absolute top-1.5 right-2 text-xs">
      %
    </span>
  </div>
</template>
