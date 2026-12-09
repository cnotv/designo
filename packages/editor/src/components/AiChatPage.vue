<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  CircleAlert,
  ExternalLink,
  KeyRound,
  LoaderCircle,
  Send
} from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAiChat } from '../composables/useAiChat.ts'
import { buildChatTranscript } from '../editing/aiChat.ts'
import { fileLink } from '../editing/fileLinks.ts'

const chat = useAiChat()
const { key, messages, previews, isTabOnly, isBusy, error } = chat

const keyDraft = ref('')
const prompt = ref('')
const transcriptElement = ref<HTMLElement>()

const transcript = computed(() => buildChatTranscript(messages.value, previews.value))
const editorHome = `${window.location.origin}/`
const editorLinkOf = (fileId: string): string => fileLink(editorHome, fileId)

// The newest step or preview is the one being waited for, so the page follows it.
watch(
  () => [messages.value.length, Object.keys(previews.value).length],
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
  <div class="bg-background flex h-dvh flex-col">
    <header
      class="flex items-center justify-between gap-2 border-b px-2 pt-[env(safe-area-inset-top)]"
    >
      <div class="flex min-h-14 items-center gap-1">
        <Button
          as="a"
          :href="editorHome"
          variant="ghost"
          size="icon"
          aria-label="Back to the editor"
        >
          <ArrowLeft />
        </Button>
        <h1 class="text-base font-semibold">AI chat</h1>
      </div>
      <Button v-if="key !== ''" variant="ghost" size="sm" @click="chat.clearKey()">
        Remove key
      </Button>
    </header>

    <form
      v-if="key === ''"
      class="mx-auto flex w-full max-w-2xl flex-col gap-3 p-4"
      @submit.prevent="submitKey"
    >
      <p class="text-muted-foreground">
        Describe a design and the assistant builds it as a new file in your account. It runs on
        OpenRouter with your own key, which stays on this device and is never sent to this server.
      </p>
      <Label for="openrouter-key">OpenRouter API key</Label>
      <Input
        id="openrouter-key"
        v-model="keyDraft"
        type="password"
        autocomplete="off"
        placeholder="sk-or-..."
        class="h-11 text-base"
      />
      <Button type="submit" size="lg" :disabled="keyDraft.trim() === ''">
        <KeyRound />
        Save key
      </Button>
    </form>

    <template v-else>
      <main ref="transcriptElement" class="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        <div class="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
          <p v-if="transcript.length === 0" class="text-muted-foreground">
            For example: a landing page hero for a coffee shop, with a headline, a button and a
            photo placeholder.
          </p>
          <template v-for="(entry, index) in transcript" :key="index">
            <p
              v-if="entry.kind === 'user'"
              class="bg-accent max-w-[85%] self-end rounded-2xl px-4 py-2"
            >
              {{ entry.text }}
            </p>
            <div v-else class="flex flex-col gap-2">
              <Collapsible v-if="entry.thinking.length > 0">
                <CollapsibleTrigger
                  class="text-muted-foreground min-h-8 underline-offset-2 hover:underline"
                >
                  Thinking
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <p
                    v-for="(thought, thoughtIndex) in entry.thinking"
                    :key="thoughtIndex"
                    class="text-muted-foreground border-l-2 py-1 pl-3"
                  >
                    {{ thought }}
                  </p>
                </CollapsibleContent>
              </Collapsible>
              <div v-for="step in entry.steps" :key="step.id" class="flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <LoaderCircle v-if="step.status === 'running'" class="size-4 animate-spin" />
                  <Check v-else-if="step.status === 'done'" class="size-4" />
                  <CircleAlert v-else class="text-destructive size-4" />
                  <span class="flex-1">{{ step.label }}</span>
                  <Button
                    v-if="step.fileId && !isTabOnly"
                    as="a"
                    :href="editorLinkOf(step.fileId)"
                    variant="ghost"
                    size="sm"
                  >
                    <ExternalLink />
                    Open file
                  </Button>
                </div>
                <a
                  v-if="step.previewUrl && step.fileId && !isTabOnly"
                  :href="editorLinkOf(step.fileId)"
                >
                  <img
                    :src="step.previewUrl"
                    alt="Preview of the design after this step; opens the file in the editor"
                    class="max-h-80 w-full rounded-lg border bg-white object-contain"
                  />
                </a>
                <img
                  v-else-if="step.previewUrl"
                  :src="step.previewUrl"
                  alt="Preview of the design after this step"
                  class="max-h-80 w-full rounded-lg border bg-white object-contain"
                />
              </div>
              <p v-if="entry.answer !== ''">{{ entry.answer }}</p>
            </div>
          </template>
          <p v-if="isTabOnly" class="text-muted-foreground">
            No Designo server is behind this page, so designs stay in this tab and are lost when it
            closes. Self-host Designo to keep them as files.
          </p>
          <p v-if="isBusy" class="text-muted-foreground flex items-center gap-2">
            <LoaderCircle class="size-4 animate-spin" />
            Designing
          </p>
          <Alert v-if="error" variant="destructive" role="alert">
            <CircleAlert />
            <AlertDescription>{{ error }}</AlertDescription>
          </Alert>
        </div>
      </main>

      <form
        class="border-t px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        @submit.prevent="submitPrompt"
      >
        <div class="mx-auto flex w-full max-w-2xl items-end gap-2">
          <Textarea
            v-model="prompt"
            aria-label="Describe the design"
            placeholder="Describe the design"
            class="max-h-40 min-h-11 text-base"
            @keydown.enter.exact.prevent="submitPrompt"
          />
          <Button
            type="submit"
            size="icon-lg"
            aria-label="Send"
            :disabled="isBusy || String(prompt).trim() === ''"
          >
            <Send />
          </Button>
        </div>
      </form>
    </template>
  </div>
</template>
