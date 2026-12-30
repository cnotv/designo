<script setup lang="ts">
import {
  MAX_EXTRA_FILLS,
  type DesignNode,
  type DesignNodePatch,
  type FillLayer
} from '@designo/core'
import { Minus, Plus } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  addFillLayer,
  changeFillLayer,
  readLayerOpacity,
  removeFillLayer
} from '../editing/fillLayers.ts'
import GradientFill from './GradientFill.vue'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const HEX_COLOR = /^#[\da-f]{6}$/i
const PERCENT = 100
// The node's own fill is the first; the extra fills are numbered on from it.
const FIRST_EXTRA_NUMBER = 2

const layers = computed(() => props.node.extraFills ?? [])
const canAdd = computed(() => layers.value.length < MAX_EXTRA_FILLS)

// The top fill is listed first, as it is drawn.
const listed = computed(() => layers.value.map((layer, index) => ({ layer, index })).toReversed())

const setLayers = (next: readonly FillLayer[] | undefined): void => {
  if (next) emit('update', { extraFills: next.length > 0 ? next : null })
}

const asNode = (layer: FillLayer): DesignNode => ({
  ...props.node,
  fill: layer.fill,
  gradient: layer.gradient
})

// The gradient control speaks in patches of a node; here they land on one fill.
const updateFromGradientControl = (index: number, patch: DesignNodePatch): void =>
  setLayers(
    changeFillLayer(layers.value, index, {
      ...(patch.gradient !== undefined ? { gradient: patch.gradient } : {}),
      ...(patch.fill !== undefined ? { fill: patch.fill } : {})
    })
  )

const updateColor = (index: number, event: Event): void => {
  const color = (event.target as HTMLInputElement).value.trim()
  if (HEX_COLOR.test(color))
    setLayers(changeFillLayer(layers.value, index, { fill: color.toLowerCase() }))
}

const updateOpacity = (index: number, event: Event): void => {
  const opacity = readLayerOpacity((event.target as HTMLInputElement).value)
  if (opacity !== undefined) setLayers(changeFillLayer(layers.value, index, { opacity }))
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between">
      <span class="text-sm leading-none font-medium">More fills</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Add another fill"
        :disabled="!canAdd"
        @click="setLayers(addFillLayer(layers))"
      >
        <Plus />
      </Button>
    </div>
    <div
      v-for="{ layer, index } in listed"
      :key="index"
      class="bg-muted/50 flex flex-col gap-1.5 rounded-md p-1.5"
    >
      <div class="flex items-center gap-1.5">
        <span class="text-muted-foreground min-w-0 flex-1 text-xs">
          Fill {{ index + FIRST_EXTRA_NUMBER }}
        </span>
        <div class="relative w-16 shrink-0">
          <Input
            type="number"
            min="0"
            max="100"
            :aria-label="`Fill ${index + FIRST_EXTRA_NUMBER} opacity`"
            :model-value="Math.round(layer.opacity * PERCENT)"
            class="h-8 pr-5 text-xs"
            @change="updateOpacity(index, $event)"
          />
          <span class="text-muted-foreground pointer-events-none absolute top-2 right-2 text-xs">
            %
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          :aria-label="`Remove fill ${index + FIRST_EXTRA_NUMBER}`"
          @click="setLayers(removeFillLayer(layers, index))"
        >
          <Minus />
        </Button>
      </div>
      <Input
        v-if="!layer.gradient"
        type="color"
        :aria-label="`Fill ${index + FIRST_EXTRA_NUMBER} colour`"
        :model-value="(layer.fill ?? '#808080').slice(0, 7)"
        class="h-8 w-full"
        @change="updateColor(index, $event)"
      />
      <GradientFill :node="asNode(layer)" @update="updateFromGradientControl(index, $event)" />
    </div>
  </div>
</template>
