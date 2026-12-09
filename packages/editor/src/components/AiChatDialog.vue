<script setup lang="ts">
import { CircleAlert, KeyRound, Send } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAiChat } from '../composables/useAiChat.ts'
import { useFilesStore } from '../stores/files.ts'

const open = defineModel<boolean>('open', { required: true })

const files = useFilesStore()
const chat = useAiChat((fileId) => files.selectFile(fileId))

const keyDraft = ref('')
const prompt = ref('')

// Tool results and a step with no words are the assistant at work, not something to read.
const visibleMessages = computed(() =>
  chat.messages.value.filter(
    (message) => message.role === 'user' || (message.role === 'assistant' && message.content !== '')
  )
)

const submitKey = (): void => {
  chat.saveKey(keyDraft.value)
  keyDraft.value = ''
}

const submitPrompt = (): void => {
  const text = String(prompt.value)
  prompt.value = ''
  void chat.send(text)
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>AI chat</DialogTitle>
        <DialogDescription>
          Describe a design and the assistant builds it as a new file. It runs on OpenRouter with
          your own key, which stays in this browser and is never sent to this server.
        </DialogDescription>
      </DialogHeader>

      <form v-if="chat.key.value === ''" class="flex flex-col gap-2" @submit.prevent="submitKey">
        <Label for="openrouter-key">OpenRouter API key</Label>
        <div class="flex gap-2">
          <Input
            id="openrouter-key"
            v-model="keyDraft"
            type="password"
            autocomplete="off"
            placeholder="sk-or-..."
          />
          <Button type="submit" :disabled="keyDraft.trim() === ''">
            <KeyRound />
            Save key
          </Button>
        </div>
      </form>

      <template v-else>
        <Alert v-if="chat.error.value" variant="destructive" role="alert">
          <CircleAlert />
          <AlertDescription>{{ chat.error.value }}</AlertDescription>
        </Alert>

        <div class="flex max-h-[50vh] min-h-32 flex-col gap-2 overflow-y-auto" aria-live="polite">
          <p v-if="visibleMessages.length === 0" class="text-muted-foreground">
            For example: a landing page hero for a coffee shop, with a headline, a button and a
            photo placeholder.
          </p>
          <p
            v-for="(message, index) in visibleMessages"
            :key="index"
            :class="
              message.role === 'user'
                ? 'bg-accent self-end rounded-md px-3 py-2'
                : 'self-start px-1 py-2'
            "
          >
            {{ message.content }}
          </p>
          <p v-if="chat.isBusy.value" class="text-muted-foreground">Designing</p>
        </div>

        <form class="flex flex-col gap-2" @submit.prevent="submitPrompt">
          <Textarea
            v-model="prompt"
            aria-label="Describe the design"
            placeholder="Describe the design"
            @keydown.enter.exact.prevent="submitPrompt"
          />
          <div class="flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" @click="chat.clearKey()">
              Remove key
            </Button>
            <Button type="submit" :disabled="chat.isBusy.value || String(prompt).trim() === ''">
              <Send />
              Send
            </Button>
          </div>
        </form>
      </template>
    </DialogContent>
  </Dialog>
</template>
