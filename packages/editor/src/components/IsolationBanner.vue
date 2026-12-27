<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '../stores/editor.ts'

const editor = useEditorStore()
const name = computed(() => {
  const id = editor.isolatedId
  return id === undefined ? undefined : editor.document?.nodes[id]?.name
})
</script>

<template>
  <div
    v-if="name !== undefined"
    class="bg-foreground text-background absolute inset-x-2 top-2 z-10 mx-auto flex max-w-md items-center justify-between gap-3 rounded-md py-1.5 pr-1.5 pl-3 text-sm"
    role="status"
  >
    <span class="truncate">Isolating {{ name }}. Other layers are dimmed.</span>
    <Button variant="secondary" size="sm" class="h-8 shrink-0" @click="editor.exitIsolation()">
      Exit
    </Button>
  </div>
</template>
