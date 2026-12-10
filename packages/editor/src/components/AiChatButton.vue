<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CHAT_PATH } from '../editing/fileLinks.ts'
import { followInApp } from '../lib/inAppLink.ts'
import { useRouteStore } from '../stores/route.ts'

defineProps<{ variant: 'ghost' | 'outline' }>()
const route = useRouteStore()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        as="a"
        :href="CHAT_PATH"
        :variant="variant"
        size="sm"
        aria-label="AI chat"
        @click="followInApp($event, route.openChat)"
      >
        <Sparkles />
        <span class="max-md:hidden">AI chat</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>Describe a design and let AI build it</TooltipContent>
  </Tooltip>
</template>
