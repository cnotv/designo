<script setup lang="ts">
import type { DesignNode } from '@designo/core'
import { nextTick, ref, useTemplateRef } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utilities'
import { useEditorStore } from '../stores/editor.ts'
import { usePageThumbnails } from '../composables/usePageThumbnails.ts'
import PageActionsMenu from './PageActionsMenu.vue'

const props = defineProps<{ pages: readonly DesignNode[]; layout?: 'list' | 'pictures' }>()

const editor = useEditorStore()
const pictures = usePageThumbnails(() =>
  props.layout === 'pictures' ? props.pages.map((page) => page.id) : []
)

// A picture dragged by its page, dropped on another: it takes that place.
const draggedPageId = ref<string>()
const dropTargetId = ref<string>()
const startDrag = (pageId: string, event: DragEvent): void => {
  draggedPageId.value = pageId
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
const overPicture = (pageId: string, event: DragEvent): void => {
  if (!draggedPageId.value) return
  event.preventDefault()
  dropTargetId.value = pageId
}
const dropOn = (pageId: string): void => {
  const dragged = draggedPageId.value
  endDrag()
  if (dragged) editor.movePageTo(dragged, pageId)
}
const endDrag = (): void => {
  draggedPageId.value = undefined
  dropTargetId.value = undefined
}

const renamingId = ref<string>()
const draftName = ref('')
const renameField = useTemplateRef<{ $el: HTMLInputElement }[]>('renameField')

const startRename = async (pageId: string, name: string): Promise<void> => {
  renamingId.value = pageId
  draftName.value = name
  await nextTick()
  renameField.value?.[0]?.$el.select()
}

const finishRename = (): void => {
  const pageId = renamingId.value
  renamingId.value = undefined
  if (pageId) editor.renamePage(pageId, draftName.value)
}
</script>

<template>
  <ul :class="layout === 'pictures' && 'grid grid-cols-2 gap-2'">
    <li
      v-for="(page, index) in pages"
      :key="page.id"
      :draggable="layout === 'pictures' && renamingId !== page.id"
      :class="
        cn(
          layout === 'pictures' && 'rounded-md',
          dropTargetId === page.id && draggedPageId !== page.id && 'ring-primary ring-2',
          draggedPageId === page.id && 'opacity-50'
        )
      "
      @dragstart="startDrag(page.id, $event)"
      @dragover="overPicture(page.id, $event)"
      @drop.prevent="dropOn(page.id)"
      @dragend="endDrag"
    >
      <Button
        v-if="layout === 'pictures'"
        variant="outline"
        :class="
          cn(
            'bg-background h-20 w-full p-1',
            page.id === editor.activePageId && !editor.isAllPages && 'border-primary border-2'
          )
        "
        :aria-label="`Show ${page.name}`"
        @click="editor.showPage(page.id)"
      >
        <img
          v-if="pictures[page.id]"
          :src="pictures[page.id]"
          alt=""
          draggable="false"
          class="max-h-full max-w-full object-contain"
        />
      </Button>
      <div class="group flex items-center">
        <Input
          v-if="renamingId === page.id"
          ref="renameField"
          v-model="draftName"
          class="h-7 flex-1 text-xs"
          :aria-label="`Name of ${page.name}`"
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
              'h-7 min-w-0 flex-1 justify-start font-normal',
              page.id === editor.activePageId &&
                !editor.isAllPages &&
                'bg-primary/15 hover:bg-primary/20'
            )
          "
          :aria-current="page.id === editor.activePageId && !editor.isAllPages ? 'page' : undefined"
          @click="editor.showPage(page.id)"
          @dblclick="startRename(page.id, page.name)"
        >
          <span class="truncate">{{ page.name }}</span>
        </Button>
        <slot name="status" :page="page" />
        <PageActionsMenu
          :page="page"
          :index="index"
          :count="pages.length"
          @rename="startRename(page.id, page.name)"
        />
      </div>
      <slot :page="page" />
    </li>
  </ul>
</template>
