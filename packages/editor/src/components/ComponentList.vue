<script setup lang="ts">
import { Component as ComponentIcon, Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import type { ComponentEntry } from '../editing/types.ts'
import { useEditorStore } from '../stores/editor.ts'
import EditorContextMenu from './EditorContextMenu.vue'

defineProps<{ components: readonly ComponentEntry[] }>()

const editor = useEditorStore()
</script>

<template>
  <ul>
    <EditorContextMenu v-for="component in components" :key="component.id">
      <li
        class="flex items-center pl-3"
        @contextmenu="editor.showNode({ pageId: component.pageId, nodeId: component.id })"
      >
        <Button
          variant="ghost"
          size="xs"
          class="h-7 min-w-0 flex-1 justify-start font-normal"
          @click="editor.showNode({ pageId: component.pageId, nodeId: component.id })"
        >
          <ComponentIcon class="text-muted-foreground" />
          <span class="truncate">{{ component.name }}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="`Insert ${component.name}`"
          :title="`Insert ${component.name} on this page`"
          @click="editor.insertComponent(component.id)"
        >
          <Plus />
        </Button>
      </li>
    </EditorContextMenu>
  </ul>
</template>
