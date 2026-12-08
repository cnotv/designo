<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import type { NodeRole } from '../editing/types.ts'
import { useEditorStore } from '../stores/editor.ts'
import NodeRoleIcon from './NodeRoleIcon.vue'

const props = defineProps<{ nodeId: string }>()

const TITLE_BY_KIND: Record<NodeRole['kind'], string> = {
  component: 'Component',
  libraryComponent: 'Library component',
  instance: 'Instance',
  libraryInstance: 'Library instance',
  repeat: 'Repeat'
}

const editor = useEditorStore()
const role = computed(() => editor.nodeRole(props.nodeId))
</script>

<template>
  <div v-if="role" class="flex flex-col items-start gap-1">
    <Badge variant="secondary" class="gap-1">
      <NodeRoleIcon :role="role" />
      {{ TITLE_BY_KIND[role.kind] }}
    </Badge>
    <p class="text-muted-foreground text-xs">{{ role.label }}</p>
  </div>
</template>
