<script setup lang="ts">
import type { PaginationRootEmits, PaginationRootProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from '@/lib/utilities'
import { PaginationRoot, useForwardPropsEmits } from 'reka-ui'

const props = defineProps<
  PaginationRootProps & {
    class?: HTMLAttributes['class']
  }
>()
const emits = defineEmits<PaginationRootEmits>()

const delegatedProperties = reactiveOmit(props, 'class')
const forwarded = useForwardPropsEmits(delegatedProperties, emits)
</script>

<template>
  <PaginationRoot
    v-slot="slotProps"
    data-slot="pagination"
    v-bind="forwarded"
    :class="cn('mx-auto flex w-full justify-center', props.class)"
  >
    <slot v-bind="slotProps" />
  </PaginationRoot>
</template>
