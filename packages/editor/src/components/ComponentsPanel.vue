<script setup lang="ts">
import { FilePlus } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '../stores/editor.ts'
import ComponentList from './ComponentList.vue'
import PageList from './PageList.vue'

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
  <section class="flex max-h-56 flex-col" aria-label="Components">
    <div class="flex items-center justify-between px-3 pt-3 pb-1">
      <h2 class="text-muted-foreground font-semibold">Components</h2>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Add component page"
        @click="editor.addComponentPage()"
      >
        <FilePlus />
      </Button>
    </div>
    <div class="min-h-0 overflow-y-auto px-1 pb-2">
      <PageList v-slot="{ page }" :pages="componentPages">
        <ComponentList :components="componentsOn(page.id)" />
      </PageList>
      <template v-if="onDesignPages.length > 0">
        <h3 class="text-muted-foreground px-2 pt-1 text-xs">On design pages</h3>
        <ComponentList :components="onDesignPages" />
      </template>
    </div>
  </section>
</template>
