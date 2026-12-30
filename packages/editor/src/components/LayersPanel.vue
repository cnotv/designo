<script setup lang="ts">
import { getMaskOf, type DesignNodeType } from '@designo/core'
import { useLocalStorage } from '@vueuse/core'
import {
  ChevronRight,
  Circle,
  PenTool,
  Eye,
  EyeOff,
  Frame,
  Group,
  ImageIcon,
  Lock,
  LockOpen,
  Square,
  Search,
  Type,
  ChevronsDownUp,
  ChevronsUpDown
} from 'lucide-vue-next'
import { computed, nextTick, ref, useTemplateRef, watch, type Component } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utilities'
import EditorContextMenu from './EditorContextMenu.vue'
import NodeRoleIcon from './NodeRoleIcon.vue'
import { useEditorStore } from '../stores/editor.ts'
import {
  createFoldAllToggles,
  findLayerRows,
  getAncestorIds,
  getLayerRows,
  isLayerCollapsed
} from '../editing/layers.ts'
import { toggleInSelection } from '../editing/selection.ts'
import type { LayerDropPosition } from '../editing/types.ts'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()

const INDENT_PIXELS = 12

const ICON_BY_TYPE: Record<DesignNodeType, Component> = {
  page: Frame,
  frame: Frame,
  group: Group,
  rectangle: Square,
  ellipse: Circle,
  path: PenTool,
  text: Type,
  image: ImageIcon
}

// Kept per browser, like the folded sidebar sections. A layer is listed when its fold differs from the
// one it starts with, which is open, except for components, repeats and instances.
const toggledIds = useLocalStorage<string[]>('designo.collapsed-layers', [])

const toggleCollapsed = (nodeId: string): void => {
  toggledIds.value = toggleInSelection(toggledIds.value, nodeId)
}

// A layer picked on the canvas has to show in the list, so whatever folds it away opens.
watch(
  () => editor.selection,
  (selection) => {
    const document = editor.document
    if (!document) return
    const folded = selection
      .flatMap((nodeId) => getAncestorIds(document, nodeId))
      .filter((nodeId) =>
        isLayerCollapsed(document, document.nodes[nodeId]!, new Set(toggledIds.value))
      )
    if (folded.length > 0) toggledIds.value = folded.reduce(toggleInSelection, toggledIds.value)
  }
)

const searchText = ref('')
const isSearching = computed(() => searchText.value.trim() !== '')

const rows = computed(() =>
  (editor.document
    ? isSearching.value
      ? findLayerRows(editor.document, searchText.value)
      : getLayerRows(editor.document, new Set(toggledIds.value))
    : []
  ).map((row) => ({
    ...row,
    role: editor.nodeRole(row.node.id),
    // A layer a mask cuts sits one step in under it, as the design draws it.
    isMasked: editor.document ? getMaskOf(editor.document, row.node) !== undefined : false
  }))
)

// One button folds everything while something is open, and opens everything once all is folded.
const hasOpenLayers = computed(() => rows.value.some((row) => row.hasChildren && !row.collapsed))
const foldAll = (): void => {
  if (editor.document) toggledIds.value = createFoldAllToggles(editor.document, hasOpenLayers.value)
}

// Dragging a layer moves it, with the selection when it is part of it. The row's top quarter drops
// in front of it, the bottom quarter behind it, and the middle of a frame or group drops inside.
const EDGE_SHARE = 0.25
const draggedIds = ref<string[]>([])
const dropTarget = ref<{ id: string; position: LayerDropPosition }>()

const startDrag = (nodeId: string, event: DragEvent): void => {
  draggedIds.value = editor.selection.includes(nodeId) ? [...editor.selection] : [nodeId]
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

const getDropPosition = (isContainer: boolean, event: DragEvent): LayerDropPosition => {
  const row = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const share = (event.clientY - row.top) / row.height
  if (isContainer && share >= EDGE_SHARE && share <= 1 - EDGE_SHARE) return 'inside'
  return share < 0.5 ? 'before' : 'after'
}

const overRow = (nodeId: string, isContainer: boolean, event: DragEvent): void => {
  if (draggedIds.value.length === 0) return
  event.preventDefault()
  dropTarget.value = { id: nodeId, position: getDropPosition(isContainer, event) }
}

const endDrag = (): void => {
  draggedIds.value = []
  dropTarget.value = undefined
}

const dropOnRow = (event: DragEvent): void => {
  event.preventDefault()
  const target = dropTarget.value
  if (target) editor.moveLayers(draggedIds.value, target.id, target.position)
  endDrag()
}

// A right-click acts on the layer under it, unless it is already part of the selection.
const selectForMenu = (nodeId: string): void => {
  if (!editor.selection.includes(nodeId)) editor.select([nodeId])
}

const renamingId = ref<string>()
const draftName = ref('')
const renameField = useTemplateRef<{ $el: HTMLInputElement }[]>('renameField')

const startRename = async (nodeId: string, name: string): Promise<void> => {
  renamingId.value = nodeId
  draftName.value = name
  await nextTick()
  renameField.value?.[0]?.$el.select()
}

// A blank name is refused, so the layer keeps the one it had.
const finishRename = (): void => {
  const nodeId = renamingId.value
  renamingId.value = undefined
  const name = draftName.value.trim()
  if (nodeId && name && name !== editor.document?.nodes[nodeId]?.name)
    editor.updateNode(nodeId, { name })
}

const selectLayer = (nodeId: string, event: MouseEvent): void => {
  editor.select(event.shiftKey ? toggleInSelection(editor.selection, nodeId) : [nodeId])
}
</script>

<template>
  <SidebarSection
    title="Layers"
    :count="editor.document ? rows.filter((row) => row.depth === 0).length : undefined"
    class="min-h-0 data-[state=open]:flex-1 [&>[data-slot=collapsible-content]]:flex-1"
  >
    <div class="flex items-center gap-1 px-2 pb-1">
      <div class="relative min-w-0 flex-1">
        <Search class="text-muted-foreground pointer-events-none absolute top-2 left-2 size-4" />
        <Input
          v-model="searchText"
          class="h-8 pl-8 text-sm"
          placeholder="Search layers"
          aria-label="Search layers"
          @keydown.escape="searchText = ''"
        />
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="hasOpenLayers ? 'Collapse all layers' : 'Expand all layers'"
        :title="hasOpenLayers ? 'Collapse all layers' : 'Expand all layers'"
        @click="foldAll"
      >
        <ChevronsDownUp v-if="hasOpenLayers" />
        <ChevronsUpDown v-else />
      </Button>
    </div>
    <ScrollArea class="min-h-0 flex-1">
      <p v-if="editor.document && rows.length === 0" class="text-muted-foreground px-3 py-2">
        {{ isSearching ? 'No layer has that name.' : 'Nothing here yet. Add a frame to start.' }}
      </p>
      <ul class="px-1 pb-2">
        <EditorContextMenu
          v-for="{ node, depth, role, hasChildren, collapsed, isMasked } in rows"
          :key="node.id"
          can-rename
          @rename="startRename(node.id, node.name)"
        >
          <li
            class="group flex items-center"
            :class="[
              dropTarget?.id === node.id &&
                dropTarget.position === 'before' &&
                'shadow-[0_-2px_0_0_var(--color-primary)]',
              dropTarget?.id === node.id &&
                dropTarget.position === 'after' &&
                'shadow-[0_2px_0_0_var(--color-primary)]',
              dropTarget?.id === node.id && dropTarget.position === 'inside' && 'bg-primary/10'
            ]"
            :style="{ paddingLeft: `${(depth + (isMasked ? 1 : 0)) * INDENT_PIXELS}px` }"
            :draggable="node.sourceId === undefined || role !== undefined"
            @contextmenu="selectForMenu(node.id)"
            @dragstart="startDrag(node.id, $event)"
            @dragover="overRow(node.id, node.type === 'frame' || node.type === 'group', $event)"
            @drop="dropOnRow"
            @dragend="endDrag"
          >
            <Button
              v-if="hasChildren"
              variant="ghost"
              size="icon-xs"
              :aria-label="`${collapsed ? 'Expand' : 'Collapse'} ${node.name || node.type}`"
              :aria-expanded="!collapsed"
              @click="toggleCollapsed(node.id)"
            >
              <ChevronRight class="transition-transform" :class="!collapsed && 'rotate-90'" />
            </Button>
            <span v-else class="size-6 shrink-0" />
            <Input
              v-if="renamingId === node.id"
              ref="renameField"
              v-model="draftName"
              class="h-7 min-w-0 flex-1 text-sm"
              :aria-label="`Name of ${node.name || node.type}`"
              @keydown.enter="finishRename"
              @keydown.escape="renamingId = undefined"
              @blur="finishRename"
            />
            <Button
              v-else
              variant="ghost"
              size="xs"
              :class="
                cn(
                  'h-7 min-w-0 flex-1 justify-start px-1 font-normal',
                  editor.selection.includes(node.id) && 'bg-primary/15 hover:bg-primary/20',
                  !node.visible && 'text-muted-foreground'
                )
              "
              :aria-pressed="editor.selection.includes(node.id)"
              @click="selectLayer(node.id, $event)"
              @dblclick="startRename(node.id, node.name)"
            >
              <NodeRoleIcon v-if="role" :role="role" />
              <component :is="ICON_BY_TYPE[node.type]" v-else class="text-muted-foreground" />
              <span class="truncate">{{ node.name || node.type }}</span>
            </Button>
            <Badge v-if="node.isMask" class="mr-1">Mask</Badge>
            <Button
              variant="ghost"
              size="icon-xs"
              class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100 pointer-coarse:opacity-100"
              :class="!node.visible && 'opacity-100'"
              :aria-label="node.visible ? `Hide ${node.name}` : `Show ${node.name}`"
              @click="editor.updateNode(node.id, { visible: !node.visible })"
            >
              <Eye v-if="node.visible" />
              <EyeOff v-else />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100 pointer-coarse:opacity-100"
              :class="node.locked && 'opacity-100'"
              :aria-label="node.locked ? `Unlock ${node.name}` : `Lock ${node.name}`"
              :aria-pressed="node.locked === true"
              @click="editor.updateNode(node.id, { locked: !node.locked })"
            >
              <Lock v-if="node.locked" />
              <LockOpen v-else />
            </Button>
          </li>
        </EditorContextMenu>
      </ul>
    </ScrollArea>
  </SidebarSection>
</template>
