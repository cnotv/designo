<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { createSelectionPath } from '../editing/selectionPath.ts'
import { useEditorStore } from '../stores/editor.ts'

const props = defineProps<{ nodeId: string; name: string }>()

const editor = useEditorStore()
const parents = computed(() =>
  editor.document ? createSelectionPath(editor.document, props.nodeId) : []
)
</script>

<template>
  <nav v-if="parents.length > 0" aria-label="Selection path">
    <ol class="flex flex-wrap items-center gap-x-0.5 text-xs">
      <li v-for="step in parents" :key="step.id" class="flex items-center gap-0.5">
        <Button
          variant="link"
          size="sm"
          class="h-6 max-w-32 truncate px-1 text-xs max-md:min-h-8"
          :title="`Select ${step.name}`"
          @click="editor.select([step.id])"
          >{{ step.name }}</Button
        >
        <ChevronRight class="text-muted-foreground size-3" />
      </li>
      <li class="px-1 font-medium" aria-current="true">{{ name }}</li>
    </ol>
  </nav>
</template>
