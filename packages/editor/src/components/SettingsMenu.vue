<script setup lang="ts">
import { Github, Maximize, Settings, Share2 } from 'lucide-vue-next'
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

// On a phone the menu also holds zoom and share, which the wide toolbar shows as buttons.
defineProps<{ canShare: boolean; isCompact: boolean }>()
const REPOSITORY_URL = 'https://github.com/cnotv/designo'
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
      <template v-if="isCompact">
        <DropdownMenuItem @select="emit('zoomToFit')">
          <Maximize />
          Zoom to fit
        </DropdownMenuItem>
        <DropdownMenuItem v-if="canShare" @select="emit('share')">
          <Share2 />
          Share
        </DropdownMenuItem>
        <DropdownMenuSeparator />
      </template>
      <DropdownMenuLabel>Theme</DropdownMenuLabel>
      <ThemeChoices />
      <DropdownMenuSeparator />
      <DropdownMenuItem as-child>
        <a :href="REPOSITORY_URL" target="_blank" rel="noopener noreferrer">
          <Github />
          Designo on GitHub
        </a>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
