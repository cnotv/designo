<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { ChevronRight } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utilities'

// `isInset` is for a section inside a padded sidebar, whose title then lines up with the content.
// `count` shows on the header while the section is closed, `detail` always.
const props = defineProps<{
  title: string
  isInset?: boolean
  isClosedByDefault?: boolean
  count?: number
  detail?: string
}>()

// Kept per browser, so a folded section stays folded after a reload or another selection.
// A section that starts closed has its own key: browsers already hold "open" under the plain one.
const storageKey = `designo.sidebar-section.${props.title}`
const isOpen = useLocalStorage(
  props.isClosedByDefault ? `${storageKey}.closed-first` : storageKey,
  !props.isClosedByDefault
)
</script>

<template>
  <Collapsible
    v-model:open="isOpen"
    as="section"
    class="group/section flex flex-col"
    :aria-label="title"
  >
    <div
      :class="cn('flex shrink-0 items-center justify-between gap-1 px-1 py-1', isInset && '-mx-3')"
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
            <Badge v-if="!isOpen && count !== undefined" variant="secondary">{{ count }}</Badge>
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
