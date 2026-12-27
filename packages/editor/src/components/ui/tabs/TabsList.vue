<script setup lang="ts">
import type { TabsListProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { TabsList } from 'reka-ui'
import { SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl'
import { cn } from '@/lib/utilities'

const props = defineProps<TabsListProps & { class?: HTMLAttributes['class'] }>()

const delegatedProperties = reactiveOmit(props, 'class')
</script>

<template>
  <TabsList
    data-slot="tabs-list"
    v-bind="delegatedProperties"
    :class="
      cn('inline-flex h-10 items-center justify-center', SEGMENTED_TRACK_CLASSES, props.class)
    "
  >
    <slot />
  </TabsList>
</template>
