<script setup lang="ts">
import { STATIONERY_TEMPLATES } from '@designo/core'
import { FilePlus, LayoutTemplate } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useEditorStore } from '../stores/editor.ts'
import PageList from './PageList.vue'

const editor = useEditorStore()
const designPages = computed(() => editor.pages.filter((page) => !page.isComponentPage))
</script>

<template>
  <section class="flex max-h-48 flex-col" aria-label="Pages">
    <div class="flex items-center justify-between px-3 pt-3 pb-1">
      <h2 class="text-muted-foreground font-semibold">Pages</h2>
      <div class="flex items-center">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon-xs" aria-label="Add page from a template">
              <LayoutTemplate />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" @close-auto-focus.prevent>
            <DropdownMenuItem
              v-for="template in STATIONERY_TEMPLATES"
              :key="template.id"
              @select="editor.addPageFromTemplate(template)"
            >
              {{ template.name }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="icon-xs" aria-label="Add page" @click="editor.addPage()">
          <FilePlus />
        </Button>
      </div>
    </div>
    <PageList class="min-h-0 overflow-y-auto px-1 pb-2" :pages="designPages" />
  </section>
</template>
