<script setup lang="ts">
import {
  Component as ComponentIcon,
  Diamond,
  LibraryBig,
  Repeat,
  SquareLibrary
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { NodeRole } from '../editing/types.ts'

defineProps<{ role: NodeRole }>()

const ICON_BY_KIND: Record<NodeRole['kind'], Component> = {
  component: ComponentIcon,
  libraryComponent: LibraryBig,
  instance: Diamond,
  libraryInstance: SquareLibrary,
  repeat: Repeat
}
</script>

<template>
  <span :title="role.label" :aria-label="role.label" role="img" class="text-primary inline-flex">
    <component :is="ICON_BY_KIND[role.kind]" class="size-3.5" />
  </span>
</template>
