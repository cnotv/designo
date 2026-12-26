<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  Circle,
  Frame,
  Hand,
  ImagePlus,
  Minus,
  MousePointer2,
  Pentagon,
  PenTool,
  Square,
  Type
} from 'lucide-vue-next'
import { computed, useTemplateRef } from 'vue'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TOGGLED_ON } from '@/lib/utilities'
import { useImageInsertion } from '../composables/useImageInsertion.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import type { Tool } from '../editing/types.ts'
import ToolMenu from './ToolMenu.vue'
import type { ToolEntry } from './types.ts'

const editor = useEditorStore()
const files = useFilesStore()
const { isDemo } = storeToRefs(files)

const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif'

const { insertImageFile } = useImageInsertion(editor, files)
const imageInput = useTemplateRef<HTMLInputElement>('imageInput')

const onImageChosen = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const [file] = input.files ?? []
  // Cleared so the same file can be chosen again after it is removed.
  input.value = ''
  if (file) void insertImageFile(file)
}

// Tools that change how the pointer acts on the canvas; the ones that add something follow.
const moveTools: ToolEntry[] = [
  { tool: 'select', label: 'Move', shortcut: 'V', icon: MousePointer2 },
  { tool: 'hand', label: 'Hand', shortcut: 'H', icon: Hand }
]

const frameTool: ToolEntry = { tool: 'frame', label: 'Frame', shortcut: 'F', icon: Frame }

// Shapes share one button with a menu, so the bar stays short as drawing tools are added.
const shapeTools: ToolEntry[] = [
  { tool: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: Square },
  { tool: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { tool: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { tool: 'pen', label: 'Pen', shortcut: 'P', icon: PenTool },
  { tool: 'polygon', label: 'Polygon', shortcut: 'Y', icon: Pentagon }
]

const textTool: ToolEntry = { tool: 'text', label: 'Text', shortcut: 'T', icon: Type }

const tools = [...moveTools, frameTool, ...shapeTools, textTool]

const isTool = (value: unknown): value is Tool => tools.some((entry) => entry.tool === value)

const selectedTool = computed({
  get: () => editor.tool,
  set: (value: unknown) => {
    if (isTool(value)) editor.setTool(value)
  }
})
</script>

<template>
  <div class="flex items-center gap-1" role="group" aria-label="Drawing tools">
    <ToggleGroup v-model="selectedTool" type="single" size="sm" aria-label="Tools">
      <Tooltip v-for="entry in moveTools" :key="entry.tool">
        <TooltipTrigger as-child>
          <ToggleGroupItem :value="entry.tool" :aria-label="entry.label" :class="TOGGLED_ON">
            <component :is="entry.icon" />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent>
          {{ entry.label }} <Kbd>{{ entry.shortcut }}</Kbd>
        </TooltipContent>
      </Tooltip>
    </ToggleGroup>
    <Separator orientation="vertical" class="mx-0.5 h-6!" />
    <ToggleGroup v-model="selectedTool" type="single" size="sm" aria-label="Frame tool">
      <Tooltip>
        <TooltipTrigger as-child>
          <ToggleGroupItem
            :value="frameTool.tool"
            :aria-label="frameTool.label"
            :class="TOGGLED_ON"
          >
            <component :is="frameTool.icon" />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent>
          {{ frameTool.label }} <Kbd>{{ frameTool.shortcut }}</Kbd>
        </TooltipContent>
      </Tooltip>
    </ToggleGroup>
    <ToolMenu label="Shapes" :entries="shapeTools" />
    <ToggleGroup v-model="selectedTool" type="single" size="sm" aria-label="Text tool">
      <Tooltip>
        <TooltipTrigger as-child>
          <ToggleGroupItem :value="textTool.tool" :aria-label="textTool.label" :class="TOGGLED_ON">
            <component :is="textTool.icon" />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent>
          {{ textTool.label }} <Kbd>{{ textTool.shortcut }}</Kbd>
        </TooltipContent>
      </Tooltip>
    </ToggleGroup>
    <Tooltip>
      <TooltipTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Add image"
          :disabled="isDemo"
          @click="imageInput?.click()"
        >
          <ImagePlus />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{{ isDemo ? 'Images need the Designo server' : 'Add image' }}</TooltipContent>
    </Tooltip>
    <input
      ref="imageInput"
      type="file"
      class="hidden"
      :accept="IMAGE_TYPES"
      aria-label="Image file"
      @change="onImageChosen"
    />
  </div>
</template>
