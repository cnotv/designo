<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { chatLink } from '../editing/fileLinks.ts'
import { followInApp } from '../lib/inAppLink.ts'
import { useAiChatStore } from '../stores/aiChat.ts'
import { useRouteStore } from '../stores/route.ts'

const props = defineProps<{ variant: 'ghost' | 'outline'; fileId?: string }>()
const route = useRouteStore()
const chat = useAiChatStore()
// A file the AI made opens its own chat, so the two are one tap apart.
const pageHref = window.location.href
const chatId = computed(() => (props.fileId ? chat.chatOfFile(props.fileId)?.id : undefined))
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        as="a"
        :href="chatLink(pageHref, chatId)"
        :variant="variant"
        size="sm"
        :aria-label="chatId ? 'Its AI chat' : 'AI chat'"
        @click="followInApp($event, () => route.openChat(chatId))"
      >
        <Sparkles />
        <span class="max-md:hidden">{{ chatId ? 'Its AI chat' : 'AI chat' }}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{
      chatId
        ? 'AI made this file: open the chat it came from'
        : 'Describe a design and let AI build it'
    }}</TooltipContent>
  </Tooltip>
</template>
