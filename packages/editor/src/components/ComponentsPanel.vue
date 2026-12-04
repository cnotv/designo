<script setup lang="ts">
import { FilePlus } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '../stores/editor.ts'
import ComponentList from './ComponentList.vue'
import PageList from './PageList.vue'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()
const componentPages = computed(() => editor.pages.filter((page) => page.isComponentPage))
const componentsOn = (pageId: string) =>
  editor.components.filter((component) => component.pageId === pageId)
const onDesignPages = computed(() =>
  editor.components.filter(
    (component) => !componentPages.value.some((page) => page.id === component.pageId)
  )
)
</script>

<template>
  <SidebarSection title="Components" class="max-h-56">
    <template #actions>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Add component page"
        @click="editor.addComponentPage()"
      >
        <FilePlus />
      </Button>
    </template>
    <div class="min-h-0 overflow-y-auto px-1 pb-2">
      <PageList v-slot="{ page }" :pages="componentPages">
        <ComponentList :components="componentsOn(page.id)" />
        <p v-if="editor.componentPageHint(page.id)" class="text-muted-foreground px-5 pb-1 text-xs">
          {{ editor.componentPageHint(page.id) }}
        </p>
      </PageList>
      <template v-if="onDesignPages.length > 0">
        <h3 class="text-muted-foreground px-2 pt-1 text-xs">On design pages</h3>
        <ComponentList :components="onDesignPages" />
      </template>
    </div>
  </SidebarSection>
</template>
