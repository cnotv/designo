<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utilities'

// `isInset` is for a section inside a padded sidebar, whose title then lines up with the content.
const props = defineProps<{ title: string; isInset?: boolean }>()

// Kept per browser, so a folded section stays folded after a reload or another selection.
const isOpen = useLocalStorage(`designo.sidebar-section.${props.title}`, true)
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
      <h2 class="min-w-0">
        <CollapsibleTrigger as-child>
          <Button variant="ghost" size="xs" class="text-muted-foreground font-semibold">
            <ChevronRight class="transition-transform group-data-[state=open]/section:rotate-90" />
            {{ title }}
          </Button>
        </CollapsibleTrigger>
      </h2>
      <div class="flex items-center">
        <slot name="actions" />
      </div>
    </div>
    <CollapsibleContent class="flex min-h-0 flex-col">
      <slot />
    </CollapsibleContent>
  </Collapsible>
</template>
