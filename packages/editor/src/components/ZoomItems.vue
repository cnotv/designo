<script setup lang="ts">
import {
  Crosshair,
  Grid3x3,
  Maximize,
  MoveHorizontal,
  Percent,
  Ruler,
  SquareDashed,
  Presentation,
  ZoomIn,
  ZoomOut
} from 'lucide-vue-next'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { GRID_SIZES, useGrid } from '../composables/useGrid.ts'
import { useMeasureGaps } from '../composables/useMeasureGaps.ts'
import { useRulerGuides } from '../composables/useRulerGuides.ts'
import { useOutlineView } from '../composables/useOutlineView.ts'
import { usePresent } from '../composables/usePresent.ts'
import { useEditorStore } from '../stores/editor.ts'

// One step of Zoom in and Zoom out, so three steps double the view.
const ZOOM_STEP = 1.25
const ACTUAL_SIZE = 1

const editor = useEditorStore()
const grid = useGrid()
const outlineView = useOutlineView()
const { startPresenting } = usePresent()
const { alwaysMeasuring } = useMeasureGaps()
const { rulersVisible, canUse: canUseRulers } = useRulerGuides(editor)
</script>

<template>
  <DropdownMenuItem @select="editor.zoomBy(ZOOM_STEP)">
    <ZoomIn />
    Zoom in
  </DropdownMenuItem>
  <DropdownMenuItem @select="editor.zoomBy(1 / ZOOM_STEP)">
    <ZoomOut />
    Zoom out
  </DropdownMenuItem>
  <DropdownMenuItem @select="editor.zoomToFit">
    <Maximize />
    Zoom to fit
    <DropdownMenuShortcut class="max-md:hidden">Shift 1</DropdownMenuShortcut>
  </DropdownMenuItem>
  <DropdownMenuItem @select="editor.zoomTo(ACTUAL_SIZE)">
    <Percent />
    Zoom to 100%
    <DropdownMenuShortcut class="max-md:hidden">Shift 0</DropdownMenuShortcut>
  </DropdownMenuItem>
  <DropdownMenuItem :disabled="editor.selection.length === 0" @select="editor.zoomToSelection">
    <Crosshair />
    Zoom to selection
    <DropdownMenuShortcut class="max-md:hidden">Shift 2</DropdownMenuShortcut>
  </DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuItem @select="startPresenting">
    <Presentation />
    Present
  </DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuCheckboxItem v-model="grid.visible">
    <Grid3x3 />
    Grid
  </DropdownMenuCheckboxItem>
  <DropdownMenuSub>
    <DropdownMenuSubTrigger>Grid size</DropdownMenuSubTrigger>
    <DropdownMenuSubContent>
      <DropdownMenuRadioGroup
        :model-value="String(grid.size)"
        @update:model-value="(value) => (grid.size = Number(value))"
      >
        <DropdownMenuRadioItem v-for="size in GRID_SIZES" :key="size" :value="String(size)">
          {{ size }} px
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuSubContent>
  </DropdownMenuSub>
  <DropdownMenuSeparator />
  <DropdownMenuCheckboxItem
    :model-value="editor.snapEnabled"
    @update:model-value="editor.toggleSnapping"
  >
    Snap to layers
  </DropdownMenuCheckboxItem>
  <DropdownMenuCheckboxItem v-model="outlineView">
    <SquareDashed />
    Outline
  </DropdownMenuCheckboxItem>
  <DropdownMenuCheckboxItem v-model="rulersVisible" :disabled="!canUseRulers">
    <Ruler />
    Rulers
  </DropdownMenuCheckboxItem>
  <DropdownMenuCheckboxItem v-model="alwaysMeasuring">
    <MoveHorizontal />
    Measure gaps
  </DropdownMenuCheckboxItem>
</template>
