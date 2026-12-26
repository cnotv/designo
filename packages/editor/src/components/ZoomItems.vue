<script setup lang="ts">
import { Crosshair, Maximize, Percent, ZoomIn, ZoomOut } from 'lucide-vue-next'
import { DropdownMenuItem, DropdownMenuShortcut } from '@/components/ui/dropdown-menu'
import { useEditorStore } from '../stores/editor.ts'

// One step of Zoom in and Zoom out, so three steps double the view.
const ZOOM_STEP = 1.25
const ACTUAL_SIZE = 1

const editor = useEditorStore()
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
</template>
