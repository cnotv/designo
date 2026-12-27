<script setup lang="ts">
import { CircleAlert, FilePlus, Library } from 'lucide-vue-next'
import { computed, inject, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import ComponentList from './ComponentList.vue'
import LibraryDialog from './LibraryDialog.vue'
import PageList from './PageList.vue'
import { isInSidebarTabsKey } from '../lib/sidebarTabs.ts'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()
const isTabbed = inject(isInSidebarTabsKey, false)
const files = useFilesStore()
const isLibraryOpen = ref(false)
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
  <SidebarSection
    title="Components"
    :class="!isTabbed && 'max-h-56'"
    :count="editor.document ? editor.components.length : undefined"
  >
    <template #actions>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Browse libraries"
        title="Insert a component of another file"
        @click="isLibraryOpen = true"
      >
        <Library />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Add component page"
        @click="editor.addComponentPage()"
      >
        <FilePlus />
      </Button>
    </template>
    <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1 pb-2">
      <PageList :pages="componentPages">
        <template #default="{ page }">
          <ComponentList :components="componentsOn(page.id)" />
        </template>
        <template #status="{ page: listed }">
          <Tooltip v-if="editor.componentPageHint(listed.id)">
            <TooltipTrigger as-child>
              <Button
                variant="ghost"
                size="icon-xs"
                :aria-label="`${listed.name}: ${editor.componentPageHint(listed.id)}`"
              >
                <CircleAlert class="text-destructive" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" class="max-w-56">
              {{ editor.componentPageHint(listed.id) }}
            </TooltipContent>
          </Tooltip>
        </template>
      </PageList>
      <div
        v-if="editor.components.length === 0"
        class="flex flex-col items-start gap-2 px-2 py-3"
        role="note"
      >
        <p class="text-muted-foreground text-xs">
          No components yet. Make one from a frame, or add a page to design them on.
        </p>
        <Button variant="outline" size="sm" @click="editor.addComponentPage()">
          <FilePlus /> Add a component page
        </Button>
      </div>
      <template v-if="onDesignPages.length > 0">
        <h3 class="text-muted-foreground px-2 pt-1 text-xs">On design pages</h3>
        <ComponentList :components="onDesignPages" />
      </template>
      <Label v-if="editor.components.length > 0" class="px-2 pt-2 text-xs font-normal">
        <Checkbox
          :model-value="files.activeDocument?.sharedLibrary === true"
          @update:model-value="
            editor.commit([{ kind: 'setSharedLibrary', shared: $event === true }])
          "
        />
        Share with other accounts
      </Label>
    </div>
    <LibraryDialog v-model:open="isLibraryOpen" />
  </SidebarSection>
</template>
