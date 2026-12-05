<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTheme } from '../composables/useTheme.ts'
import ThemeChoices from './ThemeChoices.vue'

const theme = useTheme()
const icons = { light: Sun, dark: Moon, auto: Monitor }
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" size="icon-sm" aria-label="Theme" title="Theme">
        <component :is="icons[theme]" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <ThemeChoices />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
