<script setup lang="ts">
import type { DesignNode, DesignNodePatch } from '@designo/core'
import { Strikethrough, Underline } from 'lucide-vue-next'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TEXT_CASE_OPTIONS, readTextCase } from '@/editing/textCaseOptions.ts'
import { SEGMENTED_ITEM_CLASSES, SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

// The toggle group holds the names of the lines that are on.
const decorations = (): string[] => [
  ...(props.node.underline === true ? ['underline'] : []),
  ...(props.node.strikethrough === true ? ['strikethrough'] : [])
]

const updateDecorations = (raw: unknown): void => {
  const on = Array.isArray(raw) ? raw : []
  emit('update', {
    underline: on.includes('underline'),
    strikethrough: on.includes('strikethrough')
  })
}
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <ToggleGroup
      type="multiple"
      size="sm"
      aria-label="Text lines"
      :spacing="0.5"
      :class="SEGMENTED_TRACK_CLASSES"
      :model-value="decorations()"
      @update:model-value="updateDecorations"
    >
      <ToggleGroupItem
        :class="SEGMENTED_ITEM_CLASSES"
        value="underline"
        aria-label="Underline"
        title="Underline"
      >
        <Underline />
      </ToggleGroupItem>
      <ToggleGroupItem
        :class="SEGMENTED_ITEM_CLASSES"
        value="strikethrough"
        aria-label="Strikethrough"
        title="Strikethrough"
      >
        <Strikethrough />
      </ToggleGroupItem>
    </ToggleGroup>
    <ToggleGroup
      type="single"
      size="sm"
      aria-label="Letter case"
      :spacing="0.5"
      :class="SEGMENTED_TRACK_CLASSES"
      :model-value="node.textCase ?? 'none'"
      @update:model-value="emit('update', { textCase: readTextCase($event) })"
    >
      <ToggleGroupItem
        v-for="option in TEXT_CASE_OPTIONS"
        :key="option.value"
        :class="SEGMENTED_ITEM_CLASSES"
        :value="option.value"
        :aria-label="option.label"
        :title="option.label"
        class="px-2 text-xs"
      >
        {{ option.sample }}
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
