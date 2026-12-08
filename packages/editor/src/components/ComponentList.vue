<script setup lang="ts">
import { Plus, Repeat } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import type { ComponentEntry } from '../editing/types.ts'
import { useEditorStore } from '../stores/editor.ts'
import EditorContextMenu from './EditorContextMenu.vue'
import LibraryCopyMenu from './LibraryCopyMenu.vue'
import NodeRoleIcon from './NodeRoleIcon.vue'

const props = defineProps<{ components: readonly ComponentEntry[] }>()

const editor = useEditorStore()
const rows = computed(() =>
  props.components.map((component) => ({ ...component, role: editor.nodeRole(component.id) }))
)
</script>

<template>
  <ul>
    <EditorContextMenu v-for="component in rows" :key="component.id">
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
          <NodeRoleIcon v-if="component.role" :role="component.role" />
          <span class="truncate">{{ component.name }}</span>
        </Button>
        <LibraryCopyMenu :component-id="component.id" :name="component.name" />
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="`Insert a repeat of ${component.name}`"
          :title="`Insert a repeat of ${component.name}, as one folded layer`"
          @click="editor.insertRepeat(component.id)"
        >
          <Repeat />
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
