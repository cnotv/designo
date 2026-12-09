<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  Circle,
  Frame,
  Github,
  Hand,
  ImagePlus,
  Maximize,
  Minus,
  MousePointer2,
  Pentagon,
  PenTool,
  PanelLeft,
  PanelRight,
  Redo2,
  Share2,
  Sparkles,
  Square,
  Type,
  Undo2
} from 'lucide-vue-next'
import { computed, ref, useTemplateRef } from 'vue'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TOGGLED_ON } from '@/lib/utilities'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import { useIsNarrow } from '../composables/useIsNarrow.ts'
import { useImageInsertion } from '../composables/useImageInsertion.ts'
import { CHAT_PAGE_PATH } from '../editing/fileLinks.ts'
import type { SignedInAccount, Tool } from '../editing/types.ts'
import AccountMenu from './AccountMenu.vue'
import ShareDialog from './ShareDialog.vue'
import HistoryButton from './HistoryButton.vue'
import SettingsMenu from './SettingsMenu.vue'
import ThemeMenu from './ThemeMenu.vue'
import ToolMenu from './ToolMenu.vue'
import type { ToolEntry } from './types.ts'

const props = defineProps<{ account?: SignedInAccount }>()
const isShareOpen = ref(false)
const emit = defineEmits<{ signOut: []; accessRefused: [] }>()
const isLeftPanelOpen = defineModel<boolean>('leftPanelOpen', { required: true })
const isRightPanelOpen = defineModel<boolean>('rightPanelOpen', { required: true })

const editor = useEditorStore()
const isNarrow = useIsNarrow()
const files = useFilesStore()
const { isDemo, saveError } = storeToRefs(files)

const PERCENT = 100
const REPOSITORY_URL = 'https://github.com/cnotv/designo'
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

const moveTools: ToolEntry[] = [
  { tool: 'select', label: 'Move', shortcut: 'V', icon: MousePointer2 },
  { tool: 'hand', label: 'Hand', shortcut: 'H', icon: Hand },
  { tool: 'frame', label: 'Frame', shortcut: 'F', icon: Frame }
]

// Shapes share one button with a menu, so the bar stays short as drawing tools are added.
const shapeTools: ToolEntry[] = [
  { tool: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: Square },
  { tool: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { tool: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { tool: 'pen', label: 'Pen', shortcut: 'P', icon: PenTool },
  { tool: 'polygon', label: 'Polygon', shortcut: 'Y', icon: Pentagon }
]

const textTools: ToolEntry[] = [{ tool: 'text', label: 'Text', shortcut: 'T', icon: Type }]

const tools = [...moveTools, ...shapeTools, ...textTools]

const isTool = (value: unknown): value is Tool => tools.some((entry) => entry.tool === value)

const selectedTool = computed({
  get: () => editor.tool,
  set: (value: unknown) => {
    if (isTool(value)) editor.setTool(value)
  }
})

// Without sign-in everything is already open, so only an account or the demo shares.
const canShare = computed(() => Boolean((props.account || isDemo.value) && files.selectedFileId))

const zoomLabel = computed(() => `${Math.round(editor.viewport.scale * PERCENT)}%`)
</script>

<template>
  <header
    class="bg-background flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 border-b px-2 py-1 max-md:gap-x-0 max-md:px-1"
  >
    <Tooltip>
      <TooltipTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Toggle left panel"
          :class="TOGGLED_ON"
          :aria-pressed="isLeftPanelOpen"
          @click="isLeftPanelOpen = !isLeftPanelOpen"
        >
          <PanelLeft />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{{ isLeftPanelOpen ? 'Hide' : 'Show' }} left panel</TooltipContent>
    </Tooltip>
    <span class="px-2 text-sm font-semibold max-md:hidden">Designo</span>
    <Separator orientation="vertical" class="h-6! max-md:hidden" />
    <ToolMenu v-if="isNarrow" label="Move, hand and frame" :entries="moveTools" />
    <ToggleGroup v-else v-model="selectedTool" type="single" size="sm" aria-label="Tools">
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
    <ToolMenu label="Shapes" :entries="shapeTools" />
    <ToggleGroup v-model="selectedTool" type="single" size="sm" aria-label="Text tool">
      <Tooltip v-for="entry in textTools" :key="entry.tool">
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
    <Separator orientation="vertical" class="h-6! max-md:hidden" />
    <HistoryButton v-if="isNarrow" />
    <Tooltip v-if="!isNarrow">
      <TooltipTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Undo"
          :disabled="!editor.canUndo"
          @click="editor.undo"
        >
          <Undo2 />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Undo <Kbd>Ctrl Z</Kbd></TooltipContent>
    </Tooltip>
    <Tooltip v-if="!isNarrow">
      <TooltipTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Redo"
          :disabled="!editor.canRedo"
          @click="editor.redo"
        >
          <Redo2 />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Redo <Kbd>Shift Ctrl Z</Kbd></TooltipContent>
    </Tooltip>
    <div class="ml-auto flex items-center gap-2 max-md:gap-0">
      <span v-if="saveError" class="text-destructive" role="alert">{{ saveError }}</span>
      <span v-else-if="isDemo" class="text-muted-foreground max-md:hidden"
        >Demo: edits stay in this tab</span
      >
      <!-- The chat needs a server to save its files, which the static demo does not have. -->
      <Tooltip v-if="!isDemo">
        <TooltipTrigger as-child>
          <Button as="a" :href="CHAT_PAGE_PATH" variant="ghost" size="sm" aria-label="AI chat">
            <Sparkles />
            <span class="max-md:hidden">AI chat</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Describe a design and let AI build it</TooltipContent>
      </Tooltip>
      <SettingsMenu
        v-if="isNarrow"
        :can-share="canShare"
        @zoom-to-fit="editor.zoomToFit"
        @share="isShareOpen = true"
      />
      <template v-else>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button variant="ghost" size="sm" aria-label="Zoom to fit" @click="editor.zoomToFit">
              <Maximize />
              <span class="tabular-nums">{{ zoomLabel }}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom to fit <Kbd>Shift 1</Kbd></TooltipContent>
        </Tooltip>
        <Button
          v-if="canShare"
          variant="outline"
          size="sm"
          aria-label="Share"
          @click="isShareOpen = true"
        >
          <Share2 /> Share
        </Button>
        <ThemeMenu />
      </template>
      <ShareDialog
        v-if="canShare && files.selectedFileId"
        v-model:open="isShareOpen"
        :file-id="files.selectedFileId"
        :is-demo="isDemo"
        @access-refused="emit('accessRefused')"
      />
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon-sm" class="max-md:hidden" as-child>
            <a
              :href="REPOSITORY_URL"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Designo on GitHub"
            >
              <Github />
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Designo on GitHub</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Toggle right panel"
            :class="TOGGLED_ON"
            :aria-pressed="isRightPanelOpen"
            @click="isRightPanelOpen = !isRightPanelOpen"
          >
            <PanelRight />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{{ isRightPanelOpen ? 'Hide' : 'Show' }} right panel</TooltipContent>
      </Tooltip>
      <AccountMenu
        v-if="account"
        :account="account"
        @sign-out="emit('signOut')"
        @access-refused="emit('accessRefused')"
      />
    </div>
  </header>
</template>
