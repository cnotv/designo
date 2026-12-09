<script setup lang="ts">
import { Check, CircleAlert, KeyRound, LoaderCircle, Send, X } from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { buildChatTranscript } from '../editing/aiChat.ts'
import { useAiChatStore } from '../stores/aiChat.ts'

const chat = useAiChatStore()

const keyDraft = ref('')
const prompt = ref('')
const transcriptElement = ref<HTMLElement>()

const transcript = computed(() => buildChatTranscript(chat.messages, chat.previews))

// The newest step or preview is the one being waited for, so the list follows it.
watch(
  () => [chat.messages.length, Object.keys(chat.previews).length],
  async () => {
    await nextTick()
    transcriptElement.value?.scrollTo({ top: transcriptElement.value.scrollHeight })
  }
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
  <section
    v-if="chat.isOpen"
    aria-label="AI chat"
    class="bg-background absolute right-3 bottom-3 z-10 flex max-h-[calc(100%-1.5rem)] w-96 max-w-[calc(100%-1.5rem)] flex-col rounded-lg border shadow-lg"
  >
    <header class="flex items-center justify-between gap-2 border-b px-3 py-2">
      <h2 class="font-semibold">AI chat</h2>
      <div class="flex items-center gap-1">
        <Button v-if="chat.key !== ''" variant="ghost" size="xs" @click="chat.clearKey()">
          Remove key
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close AI chat"
          @click="chat.isOpen = false"
        >
          <X />
        </Button>
      </div>
    </header>

    <form v-if="chat.key === ''" class="flex flex-col gap-2 p-3" @submit.prevent="submitKey">
      <p class="text-muted-foreground">
        Describe a design and the assistant builds it as a new file. It runs on OpenRouter with your
        own key, which stays in this browser and is never sent to this server.
      </p>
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
          Save
        </Button>
      </div>
    </form>

    <template v-else>
      <div
        ref="transcriptElement"
        class="flex min-h-24 flex-1 flex-col gap-3 overflow-y-auto p-3"
        aria-live="polite"
      >
        <p v-if="transcript.length === 0" class="text-muted-foreground">
          For example: a landing page hero for a coffee shop, with a headline, a button and a photo
          placeholder.
        </p>
        <template v-for="(entry, index) in transcript" :key="index">
          <p v-if="entry.kind === 'user'" class="bg-accent self-end rounded-md px-3 py-2">
            {{ entry.text }}
          </p>
          <div v-else class="flex flex-col gap-2">
            <Collapsible v-if="entry.thinking.length > 0">
              <CollapsibleTrigger class="text-muted-foreground underline-offset-2 hover:underline">
                Thinking
              </CollapsibleTrigger>
              <CollapsibleContent>
                <p
                  v-for="(thought, thoughtIndex) in entry.thinking"
                  :key="thoughtIndex"
                  class="text-muted-foreground py-1"
                >
                  {{ thought }}
                </p>
              </CollapsibleContent>
            </Collapsible>
            <div v-for="step in entry.steps" :key="step.id" class="flex flex-col gap-1">
              <p class="flex items-center gap-2">
                <LoaderCircle v-if="step.status === 'running'" class="animate-spin" />
                <Check v-else-if="step.status === 'done'" />
                <CircleAlert v-else class="text-destructive" />
                <span>{{ step.label }}</span>
              </p>
              <img
                v-if="step.previewUrl"
                :src="step.previewUrl"
                alt="Preview of the design after this step"
                class="max-h-56 w-full rounded-md border bg-white object-contain"
              />
            </div>
            <p v-if="entry.answer !== ''">{{ entry.answer }}</p>
          </div>
        </template>
        <p v-if="chat.isBusy" class="text-muted-foreground">Designing</p>
        <Alert v-if="chat.error" variant="destructive" role="alert">
          <CircleAlert />
          <AlertDescription>{{ chat.error }}</AlertDescription>
        </Alert>
      </div>

      <form class="flex flex-col gap-2 border-t p-3" @submit.prevent="submitPrompt">
        <Textarea
          v-model="prompt"
          aria-label="Describe the design"
          placeholder="Describe the design"
          @keydown.enter.exact.prevent="submitPrompt"
        />
        <Button
          type="submit"
          class="self-end"
          :disabled="chat.isBusy || String(prompt).trim() === ''"
        >
          <Send />
          Send
        </Button>
      </form>
    </template>
  </section>
</template>
