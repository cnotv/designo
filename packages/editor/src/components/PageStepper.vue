<script setup lang="ts">
import { Check, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utilities'
import { getPageSteps } from '../editing/pageStep.ts'
import { usePresent } from '../composables/usePresent.ts'
import { useEditorStore } from '../stores/editor.ts'

defineProps<{ narrow?: boolean }>()

const editor = useEditorStore()
const { isPresenting } = usePresent()

const designPages = computed(() => editor.pages.filter((page) => !page.isComponentPage))
const steps = computed(() =>
  getPageSteps(
    designPages.value.map((page) => page.id),
    editor.activePageId,
    editor.isAllPages
  )
)
const position = computed(() => {
  if (editor.isAllPages) return 'All'
  const index = designPages.value.findIndex((page) => page.id === editor.activePageId)
  return `${index + 1} / ${designPages.value.length}`
})
const go = (pageId: string | undefined): void => {
  if (pageId) editor.showPage(pageId)
}
</script>

<template>
  <nav
    v-if="designPages.length > 1 && !isPresenting"
    aria-label="Pages"
    :class="
      cn(
        'text-muted-foreground absolute z-10 flex items-center',
        narrow ? 'top-3 left-3' : 'right-3 bottom-3'
      )
    "
  >
    <Button
      variant="ghost"
      size="icon"
      class="size-8"
      aria-label="Previous page"
      title="Previous page (Page Up)"
      :disabled="steps.previousId === undefined"
      @click="go(steps.previousId)"
    >
      <ChevronLeft />
    </Button>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="sm"
          class="h-8 px-2 text-xs font-medium"
          :aria-label="`Choose a page, ${position}`"
        >
          {{ position }}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        :align="narrow ? 'start' : 'end'"
        :side="narrow ? 'bottom' : 'top'"
        @close-auto-focus.prevent
      >
        <DropdownMenuItem
          v-for="page in designPages"
          :key="page.id"
          class="min-h-8 justify-between gap-4"
          @select="editor.showPage(page.id)"
        >
          {{ page.name }}
          <Check v-if="page.id === editor.activePageId && !editor.isAllPages" class="size-4" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Button
      variant="ghost"
      size="icon"
      class="size-8"
      aria-label="Next page"
      title="Next page (Page Down)"
      :disabled="steps.nextId === undefined"
      @click="go(steps.nextId)"
    >
      <ChevronRight />
    </Button>
  </nav>
</template>
