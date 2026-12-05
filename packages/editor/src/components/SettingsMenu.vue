<script setup lang="ts">
import { Maximize, Settings, Share2 } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import ThemeChoices from './ThemeChoices.vue'

defineProps<{ canShare: boolean }>()
const emit = defineEmits<{ zoomToFit: []; share: [] }>()
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" size="icon-sm" aria-label="Settings" title="Settings">
        <Settings />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <DropdownMenuItem @select="emit('zoomToFit')">
        <Maximize />
        Zoom to fit
      </DropdownMenuItem>
      <DropdownMenuItem v-if="canShare" @select="emit('share')">
        <Share2 />
        Share
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Theme</DropdownMenuLabel>
      <ThemeChoices />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
