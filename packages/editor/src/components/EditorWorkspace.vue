<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRef, watch } from 'vue'
import { Separator } from '@/components/ui/separator'
import DesignCanvas from './DesignCanvas.vue'
import ToolHint from './ToolHint.vue'
import ZoomButtons from './ZoomButtons.vue'
import EmptyPageCard from './EmptyPageCard.vue'
import OpeningFileLoader from './OpeningFileLoader.vue'
import DrawingTools from './DrawingTools.vue'
import EditorPanel from './EditorPanel.vue'
import EditorToolbar from './EditorToolbar.vue'
import CommandPalette from './CommandPalette.vue'
import PageStepper from './PageStepper.vue'
import PresentMode from './PresentMode.vue'
import UndoToaster from './UndoToaster.vue'
import FilesPanel from './FilesPanel.vue'
import CommentsPanel from './CommentsPanel.vue'
import SidebarTabs from './SidebarTabs.vue'
import StylesPanel from './StylesPanel.vue'
import PanelToggle from './PanelToggle.vue'
import PropertiesPanel from './PropertiesPanel.vue'
import TextEditOverlay from './TextEditOverlay.vue'
import { useIsNarrow } from '../composables/useIsNarrow.ts'
import { panBy } from '../editing/viewport.ts'
import { useEditorShortcuts } from '../composables/useEditorShortcuts.ts'
import { useCanvasInteractionStore } from '../stores/canvasInteraction.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useExportStore } from '../stores/export.ts'
import { usePendingPdfImportStore } from '../stores/pendingPdfImport.ts'
import { disposeEditorStores } from '../stores/workspace.ts'
import type { SignedInAccount } from '../editing/types.ts'

defineProps<{ account?: SignedInAccount }>()
const emit = defineEmits<{ accessRefused: []; signOut: [] }>()

const editor = useEditorStore()
const interaction = useCanvasInteractionStore()
const exporter = useExportStore()
useEditorShortcuts(editor, toRef(interaction, 'spaceHeld'), exporter.run)
// Going back to the files list lets go of the file: its copy, history and selection leave memory.
onBeforeUnmount(disposeEditorStores)

// A PDF chosen on the files list is imported into the new file made for it, once it has opened:
// the editor starts with no document, since the list let go of the last one.
const pendingPdfImport = usePendingPdfImportStore()
watch(
  () => editor.document !== undefined,
  (hasDocument) => {
    const file = pendingPdfImport.file
    if (!hasDocument || !file) return
    pendingPdfImport.file = undefined
    void exporter.importPdfFile(file)
  },
  { immediate: true }
)

// Below Tailwind's `md` the panels are bottom sheets over the canvas, closed until asked for.
const isNarrow = useIsNarrow()
const isLeftPanelOpen = ref(!isNarrow.value)
const isRightPanelOpen = ref(!isNarrow.value)
watch(isNarrow, (narrow) => {
  isLeftPanelOpen.value = !narrow
  isRightPanelOpen.value = !narrow
})
// Two sheets would cover each other, so opening one closes the other.
watch(isLeftPanelOpen, (open) => {
  if (open && isNarrow.value) isRightPanelOpen.value = false
})
watch(isRightPanelOpen, (open) => {
  if (open && isNarrow.value) isLeftPanelOpen.value = false
})
// A sheet covers the lower part of the screen, so the view moves up by half its height to keep what
// was in the middle in sight, and back down once no sheet is open. Matches the sheet's 55dvh.
const SHEET_SHARE_OF_SCREEN = 0.55
const HALF = 2
const isSheetOpen = computed(
  () => isNarrow.value && (isLeftPanelOpen.value || isRightPanelOpen.value)
)
watch(isSheetOpen, (open) => {
  const lift = (window.innerHeight * SHEET_SHARE_OF_SCREEN) / HALF
  editor.setViewport(panBy(editor.viewport, 0, open ? -lift : lift))
})
const sideColumn = (isOpen: boolean, width: string): string =>
  isOpen && !isNarrow.value ? width : '0px'
const gridColumns = computed(
  () =>
    `${sideColumn(isLeftPanelOpen.value, '240px')} minmax(0, 1fr) ${sideColumn(isRightPanelOpen.value, '260px')}`
)
</script>

<template>
  <div
    class="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden"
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

    <EditorPanel v-model:open="isLeftPanelOpen" side="left" title="Pages and layers">
      <FilesPanel />
      <Separator />
      <SidebarTabs />
      <Separator />
      <CommentsPanel />
    </EditorPanel>

    <main class="relative col-start-2 row-start-2 min-h-0 min-w-0">
      <DesignCanvas />
      <OpeningFileLoader v-if="editor.document === undefined" />
      <EmptyPageCard />
      <ToolHint />
      <ZoomButtons v-if="isNarrow" />
      <PageStepper :narrow="isNarrow" />
      <TextEditOverlay />
    </main>

    <EditorPanel v-model:open="isRightPanelOpen" side="right" title="Properties">
      <PropertiesPanel />
      <Separator />
      <StylesPanel />
    </EditorPanel>

    <!-- On a phone the tools sit at the bottom, within reach of a thumb. -->
    <nav
      v-if="isNarrow"
      class="bg-background relative z-[60] col-span-3 row-start-3 flex h-[calc(2.5rem+env(safe-area-inset-bottom))] items-center justify-between border-t px-1 pb-[env(safe-area-inset-bottom)]"
      aria-label="Tools and panels"
    >
      <PanelToggle v-model:open="isLeftPanelOpen" side="left" />
      <DrawingTools />
      <PanelToggle v-model:open="isRightPanelOpen" side="right" />
    </nav>
    <UndoToaster />
    <PresentMode />
    <CommandPalette />
  </div>
</template>
