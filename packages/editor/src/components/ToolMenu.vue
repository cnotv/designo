<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { TOGGLED_ON } from '@/lib/utilities'
import { useEditorStore } from '../stores/editor.ts'
import type { ToolEntry } from './types.ts'

// Several tools behind one button, which shows the one used last, as drawing apps do.
const props = defineProps<{ label: string; entries: readonly ToolEntry[] }>()

const editor = useEditorStore()
const activeEntry = computed(() => props.entries.find((entry) => entry.tool === editor.tool))
const lastEntry = ref(props.entries[0])
watch(
  activeEntry,
  (entry) => {
    lastEntry.value = entry ?? lastEntry.value
  },
  { immediate: true }
)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="sm"
        class="gap-0.5 px-1.5 max-md:gap-0 max-md:px-1"
        :aria-label="label"
        :aria-pressed="activeEntry !== undefined"
        :class="TOGGLED_ON"
      >
        <component :is="lastEntry?.icon" />
        <ChevronDown class="size-3" />
      </Button>
    </DropdownMenuTrigger>
    <!-- Focus stays off the button, so Enter and Escape reach the path being drawn. -->
    <DropdownMenuContent align="start" @close-auto-focus.prevent>
      <DropdownMenuItem
        v-for="entry in entries"
        :key="entry.tool"
        @select="editor.setTool(entry.tool)"
      >
        <component :is="entry.icon" />
        {{ entry.label }}
        <DropdownMenuShortcut>{{ entry.shortcut }}</DropdownMenuShortcut>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
