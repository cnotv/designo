<script setup lang="ts">
import { History } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { describeHistoryEntry } from '../editing/historyLabels.ts'
import { useEditorStore } from '../stores/editor.ts'

const SHOWN_STEPS = 12

const editor = useEditorStore()

// Newest first, with how many steps choosing it undoes, itself included.
const steps = computed(() =>
  editor.history.undoStack
    .slice(-SHOWN_STEPS)
    .map((entry, position, shown) => ({
      label: describeHistoryEntry(entry),
      count: shown.length - position
    }))
    .reverse()
)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="History"
        title="History: go back to an earlier step"
        :disabled="!editor.canUndo"
      >
        <History />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" class="w-56">
      <DropdownMenuLabel>Undo back to before</DropdownMenuLabel>
      <DropdownMenuItem
        v-for="(step, position) in steps"
        :key="position"
        class="max-md:min-h-8"
        @select="editor.undoSteps(step.count)"
        >{{ step.label }}</DropdownMenuItem
      >
    </DropdownMenuContent>
  </DropdownMenu>
</template>
