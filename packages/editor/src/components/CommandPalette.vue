<script setup lang="ts">
import { SearchIcon } from 'lucide-vue-next'
import {
  ListboxContent,
  ListboxFilter,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxRoot
} from 'reka-ui'
import { useEventListener } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { usePalette } from '../composables/usePalette.ts'
import { searchPalette } from '../editing/paletteSearch.ts'
import type { PaletteEntry } from '../editing/types.ts'
import { useEditorStore } from '../stores/editor.ts'

const editor = useEditorStore()
const palette = usePalette(editor)
const query = ref('')
const list = ref<{ highlightFirstItem: () => void; highlightedElement: HTMLElement | null }>()

const found = computed(() => searchPalette(palette.entries.value, query.value))
const groups = computed(() =>
  (['Actions', 'Pages', 'Layers'] as const)
    .map((title) => ({ title, entries: found.value.filter((entry) => entry.group === title) }))
    .filter((group) => group.entries.length > 0)
)

const run = (entry: PaletteEntry): void => {
  palette.close()
  // The dialog gives focus back to the canvas as it closes; the action runs after, on what is there.
  void nextTick(entry.run)
}

// With nothing left to run there is no row to point at, and the field must not name a gone one.
const highlightFirst = (): void => {
  void nextTick(() => {
    if (!list.value) return
    if (found.value.length === 0) list.value.highlightedElement = null
    else list.value.highlightFirstItem()
  })
}
watch(query, highlightFirst)
watch(palette.isOpen, (open) => {
  if (!open) return
  query.value = ''
  highlightFirst()
})

const onKey = (event: KeyboardEvent): void => {
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (palette.isOpen.value) palette.close()
    else palette.open()
  }
}
useEventListener(window, 'keydown', onKey)
// Leaving the editor closes it, so the next one does not start with it open.
onBeforeUnmount(palette.close)
</script>

<template>
  <Dialog v-model:open="palette.isOpen.value">
    <DialogContent class="top-[15%] translate-y-0 gap-0 p-0 sm:max-w-xl" :show-close-button="false">
      <DialogTitle class="sr-only">Search</DialogTitle>
      <DialogDescription class="sr-only">
        Type to find an action, page or layer, then press Enter to run it.
      </DialogDescription>
      <ListboxRoot ref="list" selection-behavior="replace" highlight-on-hover class="flex flex-col">
        <div class="flex items-center gap-2 border-b px-3">
          <SearchIcon class="size-4 shrink-0 opacity-50" />
          <ListboxFilter
            v-model="query"
            auto-focus
            placeholder="Search actions, pages and layers"
            aria-label="Search"
            class="placeholder:text-muted-foreground h-11 w-full bg-transparent text-sm outline-hidden"
          />
        </div>
        <p
          v-if="groups.length === 0"
          class="text-muted-foreground px-2 py-6 text-center text-sm"
          role="status"
        >
          Nothing matches.
        </p>
        <ListboxContent v-else aria-label="Results" class="max-h-80 overflow-y-auto p-1">
          <ListboxGroup v-for="group in groups" :key="group.title">
            <ListboxGroupLabel class="text-muted-foreground px-2 py-1.5 text-xs font-medium">
              {{ group.title }}
            </ListboxGroupLabel>
            <ListboxItem
              v-for="entry in group.entries"
              :key="entry.id"
              :value="entry.id"
              class="data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground flex min-h-8 cursor-default items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none"
              @select="run(entry)"
            >
              <span class="truncate">{{ entry.label }}</span>
              <Kbd v-if="entry.shortcut" class="max-md:hidden">{{ entry.shortcut }}</Kbd>
            </ListboxItem>
          </ListboxGroup>
        </ListboxContent>
        <p class="text-muted-foreground border-t px-3 py-2 text-xs">Enter to run, Esc to close</p>
      </ListboxRoot>
    </DialogContent>
  </Dialog>
</template>
