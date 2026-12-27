<script setup lang="ts">
import type { DesignNode } from '@designo/core'
import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useEditorStore } from '../stores/editor.ts'

defineProps<{ page: DesignNode; index: number; count: number }>()
defineEmits<{ rename: [] }>()

const editor = useEditorStore()
</script>

<template>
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
      <DropdownMenuItem @select="$emit('rename')"> <Pencil /> Rename </DropdownMenuItem>
      <DropdownMenuItem @select="editor.duplicatePage(page.id)">
        <Copy /> Duplicate
      </DropdownMenuItem>
      <DropdownMenuItem :disabled="index === 0" @select="editor.movePage(page.id, -1)">
        <ArrowUp /> Move earlier
      </DropdownMenuItem>
      <DropdownMenuItem :disabled="index === count - 1" @select="editor.movePage(page.id, 1)">
        <ArrowDown /> Move later
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        variant="destructive"
        :disabled="!page.isComponentPage && count < 2"
        @select="editor.deletePage(page.id)"
      >
        <Trash2 /> Delete
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
