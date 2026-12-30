<script setup lang="ts">
import type { DesignNode, DesignNodePatch } from '@designo/core'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PADDING_SIDES, readPaddingSides, withPaddingSide } from '../editing/paddingSides.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const updateSide = (index: number, event: Event): void => {
  const raw = (event.target as HTMLInputElement).value
  const value = Number(raw)
  if (raw.trim() !== '' && Number.isFinite(value))
    emit('update', withPaddingSide(props.node, index, value))
}
</script>

<template>
  <div class="col-span-2 flex flex-col gap-1.5">
    <Label>Padding</Label>
    <div class="grid grid-cols-4 gap-2" role="group" aria-label="Padding">
      <Input
        v-for="(side, index) in PADDING_SIDES"
        :key="side.label"
        type="number"
        min="0"
        :aria-label="`${side.label} padding`"
        :placeholder="side.short"
        :model-value="readPaddingSides(node)[index]"
        class="h-7 px-2 text-xs tabular-nums"
        @change="updateSide(index, $event)"
      />
    </div>
  </div>
</template>
