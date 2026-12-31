<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
</script>

<template>
  <!-- A popover and not a tooltip, because a touch screen cannot hover to read it. -->
  <Popover>
    <PopoverTrigger as-child>
      <Button variant="outline" size="sm" aria-label="Reconnecting to the server" role="status">
        <span class="size-2 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
        <span class="text-muted-foreground max-md:hidden">Reconnecting</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-64 text-xs">
      The server is not answering. Your files stay as they are and reload when it is back.
    </PopoverContent>
  </Popover>
</template>
