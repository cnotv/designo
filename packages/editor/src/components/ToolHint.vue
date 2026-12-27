<script setup lang="ts">
import { computed } from 'vue'
import { getToolHint } from '../editing/toolHints.ts'
import { useEditorStore } from '../stores/editor.ts'

const editor = useEditorStore()
const hint = computed(() => getToolHint(editor.tool))
</script>

<template>
  <p
    v-if="hint"
    role="status"
    class="bg-popover text-popover-foreground pointer-events-none absolute bottom-3 left-1/2 z-10 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-md border px-3 py-1.5 text-center text-xs shadow-md"
  >
    {{ hint }}
  </p>
</template>
