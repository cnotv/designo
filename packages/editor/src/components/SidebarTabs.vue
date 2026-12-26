<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { computed, provide } from 'vue'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isInSidebarTabsKey, LEFT_PANEL_TAB_STORAGE_KEY } from '../lib/sidebarTabs.ts'
import CommentsPanel from './CommentsPanel.vue'
import ComponentsPanel from './ComponentsPanel.vue'
import LayersPanel from './LayersPanel.vue'
import PagesPanel from './PagesPanel.vue'

// Each tab gets the panel's full height; the open one is kept per browser, like a folded section.
const TABS = [
  { value: 'pages', label: 'Pages' },
  { value: 'layers', label: 'Layers' },
  { value: 'comments', label: 'Comments' },
  { value: 'components', label: 'Components' }
] as const
const DEFAULT_TAB = 'layers'

provide(isInSidebarTabsKey, true)

const stored = useLocalStorage<string>(LEFT_PANEL_TAB_STORAGE_KEY, DEFAULT_TAB)
const activeTab = computed({
  get: () => (TABS.some((tab) => tab.value === stored.value) ? stored.value : DEFAULT_TAB),
  set: (value: string) => {
    stored.value = value
  }
})
</script>

<template>
  <Tabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col gap-0">
    <TabsList class="mx-2 my-1 w-auto shrink-0" aria-label="Left panel">
      <TabsTrigger v-for="tab in TABS" :key="tab.value" :value="tab.value" class="px-1 text-xs">
        {{ tab.label }}
      </TabsTrigger>
    </TabsList>
    <TabsContent value="pages" class="flex min-h-0 flex-col"><PagesPanel /></TabsContent>
    <TabsContent value="layers" class="flex min-h-0 flex-col"><LayersPanel /></TabsContent>
    <TabsContent value="comments" class="flex min-h-0 flex-col"><CommentsPanel /></TabsContent>
    <TabsContent value="components" class="flex min-h-0 flex-col">
      <ComponentsPanel />
    </TabsContent>
  </Tabs>
</template>
