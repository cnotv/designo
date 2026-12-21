<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle
} from '@/components/ui/drawer'
import { cn } from '@/lib/utilities'
import { useIsNarrow } from '../composables/useIsNarrow.ts'

// A side column on a wide screen; on a phone a bottom sheet over the lower half, so the design
// stays in view above it and a tap on the canvas still selects.
const props = defineProps<{ side: 'left' | 'right'; title: string }>()
const isOpen = defineModel<boolean>('open', { required: true })
const isNarrow = useIsNarrow()

// The left sections scroll their own lists; the properties scroll as one column.
const scrolling = computed(() =>
  props.side === 'left' ? 'overflow-hidden' : 'overflow-x-hidden overflow-y-auto overscroll-contain'
)
// Non-modal: a tap outside, on the canvas or the bottom bar, acts there and leaves the sheet open.
const keepOpen = (event: Event): void => event.preventDefault()
</script>

<template>
  <Drawer v-if="isNarrow" v-model:open="isOpen" :modal="false">
    <!-- Above the bottom bar, which stays in reach while a sheet is open. -->
    <DrawerContent
      class="border-t data-[swipe-direction=down]:bottom-[calc(2.5rem+env(safe-area-inset-bottom))] data-[swipe-direction=down]:mt-0 data-[swipe-direction=down]:h-[55dvh] data-[swipe-direction=down]:max-h-none"
      @interact-outside="keepOpen"
    >
      <DrawerHeader class="flex-row items-center justify-between gap-2 px-3 py-1">
        <DrawerTitle class="text-sm">{{ title }}</DrawerTitle>
        <DrawerDescription class="sr-only">{{ title }} of the open file</DrawerDescription>
        <DrawerClose as-child>
          <Button variant="ghost" size="icon-sm" :aria-label="`Close ${title}`"><X /></Button>
        </DrawerClose>
      </DrawerHeader>
      <div :class="cn('flex min-h-0 flex-1 flex-col', scrolling)">
        <slot />
      </div>
    </DrawerContent>
  </Drawer>
  <aside
    v-else
    :aria-label="title"
    :class="
      cn(
        'bg-background row-start-2 flex min-h-0 min-w-0 flex-col',
        side === 'left' ? 'col-start-1 border-r' : 'col-start-3 border-l',
        scrolling,
        !isOpen && 'invisible'
      )
    "
  >
    <slot />
  </aside>
</template>
