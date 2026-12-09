<script setup lang="ts">
import { presenceColor } from '@designo/sync'
import { computed, onBeforeUnmount, ref, toRef, watch } from 'vue'
import { Separator } from '@/components/ui/separator'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utilities'
import DesignCanvas from './DesignCanvas.vue'
import EditorToolbar from './EditorToolbar.vue'
import FilesPanel from './FilesPanel.vue'
import FilesView from './FilesView.vue'
import LayersPanel from './LayersPanel.vue'
import PagesPanel from './PagesPanel.vue'
import ComponentsPanel from './ComponentsPanel.vue'
import StylesPanel from './StylesPanel.vue'
import CommentsPanel from './CommentsPanel.vue'
import PropertiesPanel from './PropertiesPanel.vue'
import TextEditOverlay from './TextEditOverlay.vue'
import { useIsNarrow } from '../composables/useIsNarrow.ts'
import { useEditorShortcuts } from '../composables/useEditorShortcuts.ts'
import { useCanvasInteractionStore } from '../stores/canvasInteraction.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useExportStore } from '../stores/export.ts'
import { useFilesStore } from '../stores/files.ts'
import { useFilesViewStore } from '../stores/filesView.ts'
import { disposeWorkspaceStores } from '../stores/workspace.ts'
import type { SignedInAccount } from '../editing/types.ts'

const props = defineProps<{ account?: SignedInAccount }>()
const emit = defineEmits<{ accessRefused: []; signOut: [] }>()

const files = useFilesStore()
const filesView = useFilesViewStore()
const editor = useEditorStore()
const interaction = useCanvasInteractionStore()
const exporter = useExportStore()
useEditorShortcuts(
  editor,
  toRef(interaction, 'spaceHeld'),
  exporter.run,
  toRef(filesView, 'isOpen')
)
watch(
  () => files.accessRefused,
  (refused) => {
    if (refused) emit('accessRefused')
  }
)
onBeforeUnmount(disposeWorkspaceStores)
// A signed-in person is shown to the others by name; a visitor keeps the guest name made for the tab.
watch(
  () => props.account?.name,
  (name) => {
    if (name) files.updatePresence({ user: { name, color: presenceColor(name), kind: 'person' } })
  },
  { immediate: true }
)

// Below Tailwind's `md` the panels are drawers over the canvas, closed until asked for.
const isNarrow = useIsNarrow()
const isLeftPanelOpen = ref(!isNarrow.value)
const isRightPanelOpen = ref(!isNarrow.value)
watch(isNarrow, (narrow) => {
  isLeftPanelOpen.value = !narrow
  isRightPanelOpen.value = !narrow
})
// Two drawers would cover each other, so opening one closes the other.
watch(isLeftPanelOpen, (open) => {
  if (open && isNarrow.value) isRightPanelOpen.value = false
})
watch(isRightPanelOpen, (open) => {
  if (open && isNarrow.value) isLeftPanelOpen.value = false
})
const closeDrawers = (): void => {
  if (!isNarrow.value) return
  isLeftPanelOpen.value = false
  isRightPanelOpen.value = false
}
const sideColumn = (isOpen: boolean, width: string): string =>
  isOpen && !isNarrow.value ? width : '0px'
const gridColumns = computed(
  () =>
    `${sideColumn(isLeftPanelOpen.value, '240px')} minmax(0, 1fr) ${sideColumn(isRightPanelOpen.value, '260px')}`
)
</script>

<template>
  <TooltipProvider :delay-duration="400">
    <div
      class="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
      :style="{ gridTemplateColumns: gridColumns }"
    >
      <EditorToolbar
        class="col-span-3"
        v-model:left-panel-open="isLeftPanelOpen"
        v-model:right-panel-open="isRightPanelOpen"
        :account="account"
        @sign-out="emit('signOut')"
        @access-refused="emit('accessRefused')"
      />

      <aside
        :class="
          cn(
            'bg-background col-start-1 row-start-2 flex min-h-0 min-w-0 flex-col overflow-hidden border-r',
            'max-md:z-20 max-md:col-start-1 max-md:col-end-4 max-md:w-72 max-md:max-w-[85vw] max-md:overflow-y-auto max-md:shadow-lg',
            !isLeftPanelOpen && 'invisible'
          )
        "
      >
        <FilesPanel />
        <Separator />
        <PagesPanel />
        <Separator />
        <ComponentsPanel />
        <Separator />
        <LayersPanel />
        <Separator />
        <StylesPanel />
        <Separator />
        <CommentsPanel />
      </aside>

      <main
        class="relative col-start-2 row-start-2 min-h-0 min-w-0"
        @pointerdown.capture="closeDrawers"
      >
        <DesignCanvas />
        <TextEditOverlay />
      </main>

      <aside
        :class="
          cn(
            'bg-background col-start-3 row-start-2 min-h-0 min-w-0 overflow-x-hidden overflow-y-auto border-l',
            'max-md:z-20 max-md:col-start-1 max-md:col-end-4 max-md:w-72 max-md:max-w-[85vw] max-md:justify-self-end max-md:shadow-lg',
            !isRightPanelOpen && 'invisible'
          )
        "
      >
        <PropertiesPanel />
      </aside>

      <!-- Over the panels and the canvas rather than in their place, so closing it keeps the editor
           as it was. -->
      <FilesView v-if="filesView.isOpen" class="z-30 col-start-1 col-end-4 row-start-2" />
    </div>
  </TooltipProvider>
</template>
