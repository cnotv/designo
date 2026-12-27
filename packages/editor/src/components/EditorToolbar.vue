<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { Redo2, Search, Share2, Undo2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import { usePalette } from '../composables/usePalette.ts'
import { useIsNarrow } from '../composables/useIsNarrow.ts'
import type { SignedInAccount } from '../editing/types.ts'
import AccountMenu from './AccountMenu.vue'
import AiChatButton from './AiChatButton.vue'
import HistoryMenu from './HistoryMenu.vue'
import ExportButton from './ExportButton.vue'
import DrawingTools from './DrawingTools.vue'
import FileNameField from './FileNameField.vue'
import PanelToggle from './PanelToggle.vue'
import { useRouteStore } from '../stores/route.ts'
import ShareDialog from './ShareDialog.vue'
import ShortcutsDialog from './ShortcutsDialog.vue'
import SettingsMenu from './SettingsMenu.vue'
import ZoomMenu from './ZoomMenu.vue'

const props = defineProps<{ account?: SignedInAccount }>()
const isShareOpen = ref(false)
const isShortcutsOpen = ref(false)
const emit = defineEmits<{ signOut: []; accessRefused: [] }>()
const route = useRouteStore()
const isLeftPanelOpen = defineModel<boolean>('leftPanelOpen', { required: true })
const isRightPanelOpen = defineModel<boolean>('rightPanelOpen', { required: true })

const editor = useEditorStore()
const isNarrow = useIsNarrow()
const palette = usePalette(editor)
const files = useFilesStore()
const { isDemo, saveError } = storeToRefs(files)

// Without sign-in everything is already open, so only an account or the demo shares.
const canShare = computed(() => Boolean((props.account || isDemo.value) && files.selectedFileId))
</script>

<template>
  <header
    class="bg-background flex min-h-10 flex-wrap items-center gap-x-1 gap-y-1 border-b px-1.5 py-1 max-md:gap-x-0 max-md:px-1"
  >
    <PanelToggle v-if="!isNarrow" v-model:open="isLeftPanelOpen" side="left" />
    <span class="px-2 text-sm font-semibold max-md:hidden">Designo</span>
    <FileNameField class="max-md:order-1" />
    <Separator orientation="vertical" class="h-6! max-md:hidden" />
    <template v-if="!isNarrow">
      <DrawingTools />
      <Separator orientation="vertical" class="h-6!" />
    </template>
    <Tooltip>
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
    <Tooltip>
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
    <HistoryMenu />
    <div class="ml-auto flex items-center gap-2 max-md:order-2 max-md:gap-0">
      <span v-if="saveError" class="text-destructive" role="alert">{{ saveError }}</span>
      <span v-else-if="isDemo" class="text-muted-foreground max-md:hidden"
        >Demo: edits stay in this tab</span
      >
      <Button variant="outline" size="sm" @click="palette.open">
        <Search />
        <span class="max-md:sr-only">Search</span>
        <Kbd class="max-md:hidden">Ctrl K</Kbd>
      </Button>
      <ExportButton />
      <AiChatButton variant="ghost" :file-id="route.fileId" />
      <ZoomMenu v-if="!isNarrow" />
      <Button
        v-if="canShare && !isNarrow"
        variant="outline"
        size="sm"
        aria-label="Share"
        @click="isShareOpen = true"
      >
        <Share2 /> Share
      </Button>
      <SettingsMenu
        :can-share="canShare"
        :is-compact="isNarrow"
        @share="isShareOpen = true"
        @shortcuts="isShortcutsOpen = true"
      />
      <ShortcutsDialog v-model:open="isShortcutsOpen" />
      <ShareDialog
        v-if="canShare && files.selectedFileId"
        v-model:open="isShareOpen"
        :file-id="files.selectedFileId"
        :is-demo="isDemo"
        @access-refused="emit('accessRefused')"
      />
      <PanelToggle v-if="!isNarrow" v-model:open="isRightPanelOpen" side="right" />
      <AccountMenu
        v-if="account"
        :account="account"
        @sign-out="emit('signOut')"
        @access-refused="emit('accessRefused')"
      />
    </div>
  </header>
</template>
