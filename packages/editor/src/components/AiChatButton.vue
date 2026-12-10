<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CHAT_PATH } from '../editing/fileLinks.ts'

defineProps<{ variant: 'ghost' | 'outline' }>()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button as="a" :href="CHAT_PATH" :variant="variant" size="sm" aria-label="AI chat">
        <Sparkles />
        <span class="max-md:hidden">AI chat</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>Describe a design and let AI build it</TooltipContent>
  </Tooltip>
</template>
