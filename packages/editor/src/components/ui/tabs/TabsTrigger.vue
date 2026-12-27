<script setup lang="ts">
import type { TabsTriggerProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { TabsTrigger, useForwardProps } from 'reka-ui'
import { SEGMENTED_ITEM_CLASSES } from '@/lib/segmentedControl'
import { cn } from '@/lib/utilities'

const props = defineProps<TabsTriggerProps & { class?: HTMLAttributes['class'] }>()

const triggerClasses = `focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring inline-flex h-full items-center justify-center gap-1.5 py-1 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ${SEGMENTED_ITEM_CLASSES}`

const delegatedProperties = reactiveOmit(props, 'class')
const forwardedProperties = useForwardProps(delegatedProperties)
</script>

<template>
  <TabsTrigger
    data-slot="tabs-trigger"
    v-bind="forwardedProperties"
    :class="cn(triggerClasses, props.class)"
  >
    <slot />
  </TabsTrigger>
</template>
