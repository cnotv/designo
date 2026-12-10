<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  ChevronsUpDown,
  CircleAlert,
  ExternalLink,
  History,
  Info,
  KeyRound,
  LoaderCircle,
  Plus,
  Send,
  Square,
  Trash2
} from 'lucide-vue-next'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  ComboboxViewport
} from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useAiChat } from '../composables/useAiChat.ts'
import { useChatHistory } from '../composables/useChatHistory.ts'
import { newestPreviews, titleOfConversation } from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'
import { buildChatTranscript, searchChatModels } from '../editing/aiChat.ts'
import { fileLink, filesListLink } from '../editing/fileLinks.ts'

const chat = useAiChat()
const { key, model, models, notice, messages, previews, isTabOnly, isBusy, error } = chat

const keyDraft = ref('')
const prompt = ref('')
const isModelListOpen = ref(false)
const modelSearch = ref('')
const listedModels = computed(() => searchChatModels(models.value, modelSearch.value))

const props = defineProps<{ isSignedIn: boolean }>()
const chatHistory = useChatHistory(props.isSignedIn)
const { history, isSavedToAccount, accountError } = chatHistory
const conversationId = ref<string>(crypto.randomUUID())
const isHistoryOpen = ref(false)
// A touch screen never hovers, so a tap on the icon opens the explanation too.
const isHistoryHintOpen = ref(false)
const historyHint = computed(() =>
  isSavedToAccount.value
    ? 'Saved to your account, so it follows you to your other devices, and kept in this browser too.'
    : 'Stored only in this browser. A signed-in account can turn on Save to my account to keep it on the server.'
)

onMounted(() => {
  void chat.loadModels()
  void chatHistory.pullFromAccount()
})

// Saved from the first message and after every step, so a chat still working is listed too.
// Opening a saved chat shows its own messages, which need no saving again.
watch(messages, (current) => {
  const saved = history.value.find((conversation) => conversation.id === conversationId.value)
  if (current.length === 0 || saved?.messages === current) return
  void chatHistory.save({
    id: conversationId.value,
    title: titleOfConversation(current),
    updatedAt: Date.now(),
    messages: current,
    previews: newestPreviews(current, previews.value)
  })
})

const openConversation = (conversation?: ChatConversation): void => {
  conversationId.value = conversation?.id ?? crypto.randomUUID()
  chat.replaceMessages(conversation?.messages ?? [], conversation?.previews)
  isHistoryOpen.value = false
}

const removeConversation = (id: string): void => {
  void chatHistory.remove(id)
  if (id === conversationId.value) openConversation()
}

const savedAt = (time: number): string =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const pickModel = (value: unknown): void => {
  if (typeof value === 'string') chat.saveModel(value)
  modelSearch.value = ''
}
const transcriptElement = ref<HTMLElement>()

const transcript = computed(() => buildChatTranscript(messages.value, previews.value))
const editorHome = filesListLink(window.location.href)
// One link per file, on the step that left it as it is now, rather than one on every step.
const newestStepIds = computed(
  () =>
    new Set(
      new Map(
        transcript.value
          .flatMap((entry) => (entry.kind === 'assistant' ? entry.steps : []))
          .filter((step) => step.fileId)
          .map((step) => [step.fileId, step.id])
      ).values()
    )
)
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
  <TooltipProvider :delay-duration="400">
    <div class="bg-background fixed inset-0 flex flex-col overflow-hidden">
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
        <div class="flex items-center gap-1">
          <Button
            v-if="key !== ''"
            variant="ghost"
            size="sm"
            class="md:hidden"
            :aria-expanded="isHistoryOpen"
            @click="isHistoryOpen = !isHistoryOpen"
          >
            <History />
            History
          </Button>
          <Button v-if="key !== ''" variant="ghost" size="sm" @click="chat.clearKey()">
            Remove key
          </Button>
        </div>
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

      <div v-else class="relative flex min-h-0 flex-1">
        <aside
          aria-label="Chat history"
          :class="[
            'bg-background flex-col gap-2 border-r p-3 md:static md:flex md:w-72',
            isHistoryOpen ? 'absolute inset-0 z-10 flex' : 'hidden'
          ]"
        >
          <div class="flex items-center gap-1">
            <h2 class="font-semibold">History</h2>
            <Tooltip v-model:open="isHistoryHintOpen">
              <TooltipTrigger as-child>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Where the history is kept"
                  @click="isHistoryHintOpen = !isHistoryHintOpen"
                >
                  <Info />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" class="max-w-60">{{ historyHint }}</TooltipContent>
            </Tooltip>
            <Button variant="outline" size="sm" class="ml-auto" @click="openConversation()">
              <Plus />
              New chat
            </Button>
          </div>
          <Label v-if="isSignedIn" class="min-h-8 font-normal">
            <Checkbox
              :model-value="isSavedToAccount"
              @update:model-value="chatHistory.setSavedToAccount($event === true)"
            />
            Save to my account
          </Label>
          <p v-if="accountError" class="text-destructive text-sm">{{ accountError }}</p>
          <p v-if="history.length === 0" class="text-muted-foreground text-sm">
            No saved chats yet.
          </p>
          <ul class="-mx-1 min-h-0 flex-1 overflow-y-auto">
            <li v-for="saved in history" :key="saved.id" class="flex items-center gap-1">
              <Button
                variant="ghost"
                :class="[
                  'h-auto min-h-10 min-w-0 flex-1 flex-col items-start gap-0 px-2 py-1 text-left font-normal',
                  saved.id === conversationId ? 'bg-accent' : ''
                ]"
                :aria-current="saved.id === conversationId ? 'true' : undefined"
                @click="openConversation(saved)"
              >
                <span class="w-full truncate">{{ saved.title }}</span>
                <span class="text-muted-foreground text-xs">{{ savedAt(saved.updatedAt) }}</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                :aria-label="`Delete ${saved.title}`"
                @click="removeConversation(saved.id)"
              >
                <Trash2 />
              </Button>
            </li>
          </ul>
        </aside>
        <div class="flex min-w-0 flex-1 flex-col">
          <main
            ref="transcriptElement"
            class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto [overflow-wrap:anywhere]"
            aria-live="polite"
          >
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
                        v-if="step.fileId && newestStepIds.has(step.id)"
                        as="a"
                        :href="editorLinkOf(step.fileId)"
                        variant="ghost"
                        size="sm"
                      >
                        <ExternalLink />
                        Open in Designo
                      </Button>
                    </div>
                    <a v-if="step.previewUrl && step.fileId" :href="editorLinkOf(step.fileId)">
                      <img
                        :src="step.previewUrl"
                        alt="Preview of the design after this step; opens the file in the editor"
                        class="max-h-80 w-full rounded-lg border bg-white object-contain"
                      />
                    </a>
                  </div>
                  <p v-if="entry.answer !== ''">{{ entry.answer }}</p>
                </div>
              </template>
              <p v-if="isTabOnly" class="text-muted-foreground">
                No Designo server is behind this page, so designs are kept in this browser only,
                where the demo editor opens them. Self-host Designo to keep them as files.
              </p>
              <p v-if="isBusy" class="text-muted-foreground flex items-center gap-2">
                <LoaderCircle class="size-4 animate-spin" />
                Designing
              </p>
              <p v-if="notice" class="text-muted-foreground">{{ notice }}</p>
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
            <div class="mx-auto mb-2 flex w-full max-w-2xl items-center gap-2">
              <span id="model-label" class="text-muted-foreground shrink-0">Model</span>
              <Combobox
                v-model:open="isModelListOpen"
                :model-value="model"
                :ignore-filter="true"
                class="min-w-0 flex-1"
                @update:model-value="pickModel"
              >
                <ComboboxAnchor as-child>
                  <ComboboxTrigger as-child>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-labelledby="model-label"
                      class="h-9 w-full justify-between px-3 font-normal"
                    >
                      <span class="truncate">{{ model }}</span>
                      <ChevronsUpDown class="size-4 shrink-0 opacity-50" />
                    </Button>
                  </ComboboxTrigger>
                </ComboboxAnchor>
                <ComboboxList class="w-(--reka-combobox-trigger-width)">
                  <ComboboxInput
                    v-model="modelSearch"
                    :display-value="() => ''"
                    placeholder="Search models"
                    class="text-base"
                  />
                  <ComboboxViewport class="max-h-72 overflow-y-auto p-1">
                    <ComboboxEmpty class="text-muted-foreground px-2 py-3">
                      {{ models.length === 0 ? 'Loading models' : 'No model matches' }}
                    </ComboboxEmpty>
                    <ComboboxItem
                      v-for="option in listedModels"
                      :key="option.id"
                      :value="option.id"
                      class="min-h-10"
                    >
                      <span class="flex min-w-0 flex-col">
                        <span class="truncate">{{ option.name }}</span>
                        <span class="text-muted-foreground truncate text-xs">{{ option.id }}</span>
                      </span>
                      <Badge v-if="option.isFree" variant="secondary" class="ml-auto">free</Badge>
                      <ComboboxItemIndicator :class="option.isFree ? '' : 'ml-auto'">
                        <Check class="size-4" />
                      </ComboboxItemIndicator>
                    </ComboboxItem>
                  </ComboboxViewport>
                </ComboboxList>
              </Combobox>
            </div>
            <div class="mx-auto flex w-full max-w-2xl items-end gap-2">
              <Textarea
                v-model="prompt"
                aria-label="Describe the design"
                placeholder="Describe the design"
                class="max-h-40 min-h-11 text-base"
                @keydown.enter.exact.prevent="submitPrompt"
              />
              <Button
                v-if="isBusy"
                type="button"
                size="icon-lg"
                variant="outline"
                aria-label="Stop"
                @click="chat.stop()"
              >
                <Square />
              </Button>
              <Button
                v-else
                type="submit"
                size="icon-lg"
                aria-label="Send"
                :disabled="String(prompt).trim() === ''"
              >
                <Send />
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </TooltipProvider>
</template>
