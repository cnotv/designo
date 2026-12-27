<script setup lang="ts">
import { computed } from 'vue'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { createSwapStateOperations, getComponentStates } from '../editing/componentStates.ts'
import { useEditorStore } from '../stores/editor.ts'

const props = defineProps<{ nodeId: string }>()

const editor = useEditorStore()
const states = computed(() =>
  editor.document ? getComponentStates(editor.document, props.nodeId) : undefined
)

const chooseState = (stateId: unknown): void => {
  const document = editor.document
  if (document && typeof stateId === 'string') {
    editor.commit(createSwapStateOperations(document, props.nodeId, stateId))
  }
}
</script>

<template>
  <div v-if="states" class="flex flex-col gap-1.5">
    <Label for="instance-state">State</Label>
    <Select :model-value="states.currentId" @update:model-value="chooseState">
      <SelectTrigger id="instance-state" size="sm" class="w-full text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="state in states.states" :key="state.id" :value="state.id">
          {{ state.label }}
        </SelectItem>
      </SelectContent>
    </Select>
  </div>
</template>
