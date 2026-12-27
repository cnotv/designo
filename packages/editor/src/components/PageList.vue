<script setup lang="ts">
import type { DesignNode } from '@designo/core'
import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-vue-next'
import { nextTick, ref, useTemplateRef } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utilities'
import { useEditorStore } from '../stores/editor.ts'

defineProps<{ pages: readonly DesignNode[] }>()

const editor = useEditorStore()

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
  <ul>
    <li v-for="(page, index) in pages" :key="page.id">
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
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon-xs"
              class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 max-md:opacity-100 pointer-coarse:opacity-100"
              :aria-label="`Actions for ${page.name}`"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" @close-auto-focus.prevent>
            <DropdownMenuItem @select="startRename(page.id, page.name)">
              <Pencil /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem @select="editor.duplicatePage(page.id)">
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem :disabled="index === 0" @select="editor.movePage(page.id, -1)">
              <ArrowUp /> Move earlier
            </DropdownMenuItem>
            <DropdownMenuItem
              :disabled="index === pages.length - 1"
              @select="editor.movePage(page.id, 1)"
            >
              <ArrowDown /> Move later
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              :disabled="!page.isComponentPage && pages.length < 2"
              @select="editor.deletePage(page.id)"
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <slot :page="page" />
    </li>
  </ul>
</template>
