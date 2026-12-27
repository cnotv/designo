<script setup lang="ts">
import { STATIONERY_TEMPLATES } from '@designo/core'
import { Columns3, FilePlus, LayoutGrid, LayoutTemplate } from 'lucide-vue-next'
import { useLocalStorage } from '@vueuse/core'
import { computed, inject } from 'vue'
import { Button } from '@/components/ui/button'
import { TOGGLED_ON } from '@/lib/utilities'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useEditorStore } from '../stores/editor.ts'
import PageList from './PageList.vue'
import { isInSidebarTabsKey } from '../lib/sidebarTabs.ts'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()
const showPictures = useLocalStorage('designo.page-pictures', false)
const isTabbed = inject(isInSidebarTabsKey, false)
const designPages = computed(() => editor.pages.filter((page) => !page.isComponentPage))
</script>

<template>
  <SidebarSection
    title="Pages"
    :class="!isTabbed && 'max-h-48'"
    :count="editor.document ? designPages.length : undefined"
  >
    <template #actions>
      <div class="flex items-center">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Show all pages"
          title="Show all pages side by side"
          :class="TOGGLED_ON"
          :aria-pressed="editor.isAllPages"
          @click="editor.showAllPages()"
        >
          <Columns3 />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Show pages as pictures"
          title="Show each page as a small picture you can drag to reorder"
          :class="TOGGLED_ON"
          :aria-pressed="showPictures"
          @click="showPictures = !showPictures"
        >
          <LayoutGrid />
        </Button>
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
    </template>
    <PageList
      class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1 pb-2"
      :pages="designPages"
      :layout="showPictures ? 'pictures' : 'list'"
    />
  </SidebarSection>
</template>
