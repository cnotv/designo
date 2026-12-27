<script setup lang="ts">
import { LoaderCircle } from 'lucide-vue-next'
</script>

<template>
  <div
    role="status"
    class="bg-background/80 absolute inset-0 z-10 grid place-items-center"
    aria-live="polite"
  >
    <p class="text-muted-foreground flex items-center gap-2 text-sm">
      <LoaderCircle class="size-4 animate-spin" />
      Opening file
    </p>
  </div>
</template>
