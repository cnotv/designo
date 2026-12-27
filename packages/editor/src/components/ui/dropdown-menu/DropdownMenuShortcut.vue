<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utilities'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <span
    data-slot="dropdown-menu-shortcut"
    :class="cn('text-muted-foreground/70 ml-auto text-xs tracking-normal', props.class)"
  >
    <slot />
  </span>
</template>
