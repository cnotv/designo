<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { ChevronRight } from 'lucide-vue-next'
import { inject } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utilities'
import { isInSidebarTabsKey } from '../lib/sidebarTabs.ts'

// `isInset` is for a section inside a padded sidebar, whose title then lines up with the content.
// `count` and `detail` show on the header, open or closed.
const props = defineProps<{
  title: string
  isInset?: boolean
  isClosedByDefault?: boolean
  count?: number
  detail?: string
}>()

// Kept per browser, so a folded section stays folded after a reload or another selection.
// A section that starts closed has its own key: browsers already hold "open" under the plain one.
// Inside the left panel's tabs the tab names the section and it is always open.
const isTabbed = inject(isInSidebarTabsKey, false)

const storageKey = `designo.sidebar-section.${props.title}`
const isOpen = useLocalStorage(
  props.isClosedByDefault ? `${storageKey}.closed-first` : storageKey,
  !props.isClosedByDefault
)
</script>

<template>
  <section v-if="isTabbed" class="flex min-h-0 flex-1 flex-col" :aria-label="title">
    <div
      :class="
        cn('flex shrink-0 items-center justify-between gap-1 px-2 py-0.5', isInset && '-mx-2')
      "
    >
      <h2 class="flex min-w-0 items-center gap-1 text-xs font-semibold">
        <span class="text-muted-foreground">{{ title }}</span>
        <Badge v-if="count !== undefined" variant="secondary">{{ count }}</Badge>
        <span v-if="detail" class="text-foreground truncate font-normal">{{ detail }}</span>
      </h2>
      <div class="flex items-center">
        <slot name="actions" />
      </div>
    </div>
    <div class="flex min-h-0 flex-1 flex-col">
      <slot />
    </div>
  </section>
  <Collapsible
    v-else
    v-model:open="isOpen"
    as="section"
    class="group/section flex flex-col"
    :aria-label="title"
  >
    <div
      :class="
        cn('flex shrink-0 items-center justify-between gap-1 px-1 py-0.5', isInset && '-mx-2')
      "
    >
      <h2 class="flex min-w-0 items-center">
        <CollapsibleTrigger as-child>
          <Button
            variant="ghost"
            size="xs"
            class="text-muted-foreground min-w-0 shrink font-semibold"
          >
            <ChevronRight class="transition-transform group-data-[state=open]/section:rotate-90" />
            {{ title }}
            <Badge v-if="count !== undefined" variant="secondary">{{ count }}</Badge>
            <span v-if="detail" class="text-foreground truncate font-normal">{{ detail }}</span>
          </Button>
        </CollapsibleTrigger>
      </h2>
      <!-- An action adds to the section, so it opens to show the result. Captured, so the section
           is open before the action looks for what it added. -->
      <div class="flex items-center" @click.capture="isOpen = true">
        <slot name="actions" />
      </div>
    </div>
    <CollapsibleContent class="flex min-h-0 flex-col">
      <slot />
    </CollapsibleContent>
  </Collapsible>
</template>
