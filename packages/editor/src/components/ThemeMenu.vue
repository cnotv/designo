<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTheme } from '../composables/useTheme.ts'
import { isThemeChoice, THEME_CHOICES } from '../editing/theme.ts'

const theme = useTheme()
const icons = { light: Sun, dark: Moon, auto: Monitor }

const selected = computed({
  get: () => theme.value,
  set: (value: unknown) => {
    if (isThemeChoice(value)) theme.value = value
  }
})
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" size="icon-sm" aria-label="Theme" title="Theme">
        <component :is="icons[theme]" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup v-model="selected">
        <DropdownMenuRadioItem
          v-for="choice in THEME_CHOICES"
          :key="choice.value"
          :value="choice.value"
        >
          {{ choice.label }}
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
