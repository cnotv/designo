<script setup lang="ts">
import { Layers, PanelLeft, PanelRight, SlidersHorizontal } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TOGGLED_ON } from '@/lib/utilities'
import { useIsNarrow } from '../composables/useIsNarrow.ts'

// On a phone the panels are sheets named for what they hold, so the button says that instead of
// which side it opens.
const props = defineProps<{ side: 'left' | 'right' }>()
const isOpen = defineModel<boolean>('open', { required: true })
const isNarrow = useIsNarrow()

const icon = computed(() => {
  if (isNarrow.value) return props.side === 'left' ? Layers : SlidersHorizontal
  return props.side === 'left' ? PanelLeft : PanelRight
})
const label = computed(() => `${isOpen.value ? 'Hide' : 'Show'} ${props.side} panel`)
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="`Toggle ${side} panel`"
        :class="TOGGLED_ON"
        :aria-pressed="isOpen"
        @click="isOpen = !isOpen"
      >
        <component :is="icon" />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ label }}</TooltipContent>
  </Tooltip>
</template>
