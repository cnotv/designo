<script setup lang="ts">
import { getCornerRadii, type DesignNode, type DesignNodePatch } from '@designo/core'
import { Scan } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const CORNER_LABELS = ['Top left', 'Top right', 'Bottom right', 'Bottom left'] as const

const isPerCorner = computed(() => props.node.cornerRadii != null)
const radii = computed(() => getCornerRadii(props.node))

const readRadius = (event: Event): number | undefined => {
  const raw = (event.target as HTMLInputElement).value
  const value = Number(raw)
  return raw.trim() !== '' && Number.isFinite(value) ? Math.max(0, value) : undefined
}

// One radius goes back to every corner, so the single field and the four never disagree.
const updateRadius = (event: Event): void => {
  const cornerRadius = readRadius(event)
  if (cornerRadius !== undefined) emit('update', { cornerRadius, cornerRadii: null })
}

const updateCorner = (index: number, event: Event): void => {
  const radius = readRadius(event)
  if (radius === undefined) return
  const [first, second, third, fourth] = radii.value.map((current, at) =>
    at === index ? radius : current
  )
  emit('update', { cornerRadii: [first ?? 0, second ?? 0, third ?? 0, fourth ?? 0] })
}

const togglePerCorner = (): void => {
  if (isPerCorner.value) emit('update', { cornerRadii: null })
  else emit('update', { cornerRadii: [...radii.value] })
}
</script>

<template>
  <div class="flex flex-col gap-1.5" :class="{ 'col-span-2': isPerCorner }">
    <div class="flex items-center justify-between">
      <Label for="property-corner-radius">Radius</Label>
      <Button
        :variant="isPerCorner ? 'secondary' : 'ghost'"
        size="icon-xs"
        :aria-pressed="isPerCorner"
        aria-label="Each corner"
        @click="togglePerCorner"
      >
        <Scan />
      </Button>
    </div>
    <Input
      v-if="!isPerCorner"
      id="property-corner-radius"
      type="number"
      min="0"
      :model-value="node.cornerRadius"
      class="h-7 text-xs tabular-nums"
      @change="updateRadius"
    />
    <div v-else id="property-corner-radius" class="grid grid-cols-2 gap-2" role="group">
      <Input
        v-for="(label, index) in CORNER_LABELS"
        :key="label"
        type="number"
        min="0"
        :aria-label="`${label} radius`"
        :model-value="radii[index]"
        class="h-7 text-xs tabular-nums"
        @change="updateCorner(index, $event)"
      />
    </div>
  </div>
</template>
