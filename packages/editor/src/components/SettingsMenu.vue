<script setup lang="ts">
import { Github, Keyboard, Settings, Share2 } from 'lucide-vue-next'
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
import ZoomItems from './ZoomItems.vue'

// On a phone the menu also holds zoom and share, which the wide toolbar shows as buttons. A phone
// has no keyboard, so this is how it reaches a readable zoom.
defineProps<{ canShare: boolean; isCompact: boolean }>()
const REPOSITORY_URL = 'https://github.com/cnotv/designo'
const emit = defineEmits<{ share: []; shortcuts: [] }>()
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" size="icon-sm" aria-label="Settings" title="Settings">
        <Settings />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-56">
      <template v-if="isCompact">
        <ZoomItems />
        <DropdownMenuItem v-if="canShare" @select="emit('share')">
          <Share2 />
          Share
        </DropdownMenuItem>
        <DropdownMenuSeparator />
      </template>
      <DropdownMenuLabel>Theme</DropdownMenuLabel>
      <ThemeChoices />
      <DropdownMenuSeparator />
      <DropdownMenuItem @select="emit('shortcuts')">
        <Keyboard />
        Keyboard shortcuts
      </DropdownMenuItem>
      <DropdownMenuItem as-child>
        <a :href="REPOSITORY_URL" target="_blank" rel="noopener noreferrer">
          <Github />
          Designo on GitHub
        </a>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
