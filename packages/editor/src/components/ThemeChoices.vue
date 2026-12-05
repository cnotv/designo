<script setup lang="ts">
import { computed } from 'vue'
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu'
import { useTheme } from '../composables/useTheme.ts'
import { isThemeChoice, THEME_CHOICES } from '../editing/theme.ts'

const theme = useTheme()

const selected = computed({
  get: () => theme.value,
  set: (value: unknown) => {
    if (isThemeChoice(value)) theme.value = value
  }
})
</script>

<template>
  <DropdownMenuRadioGroup v-model="selected">
    <DropdownMenuRadioItem
      v-for="choice in THEME_CHOICES"
      :key="choice.value"
      :value="choice.value"
    >
      {{ choice.label }}
    </DropdownMenuRadioItem>
  </DropdownMenuRadioGroup>
</template>
