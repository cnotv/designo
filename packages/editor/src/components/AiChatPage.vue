<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  ChevronsUpDown,
  CircleAlert,
  Cloud,
  CloudOff,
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { storeToRefs } from 'pinia'
import { useAiChatStore } from '../stores/aiChat.ts'
import { useRouteStore } from '../stores/route.ts'
import { followInApp } from '../lib/inAppLink.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'
import { buildChatTranscript, searchChatModels } from '../editing/aiChat.ts'
import { fileLink, filesListLink } from '../editing/fileLinks.ts'

const props = defineProps<{ isSignedIn: boolean }>()
const chat = useAiChatStore()
const {
  key,
  model,
  models,
  notice,
  shownMessages,
  shownPreviews,
  isShowingWorkingChat,
  isTabOnly,
  isBusy,
  error,
  history,
  isSavedToAccount,
  accountError,
  conversationId,
  shownConversationId
} = storeToRefs(chat)

const keyDraft = ref('')
const prompt = ref('')
const isModelListOpen = ref(false)
const modelSearch = ref('')
const listedModels = computed(() => searchChatModels(models.value, modelSearch.value))

const isHistoryOpen = ref(false)
// A touch screen never hovers, so a tap on the icon opens the explanation too.
const isHistoryHintOpen = ref(false)
const historyHint = computed(() =>
  isSavedToAccount.value
    ? 'New chats are saved to your account, so they follow you to your other devices, and kept in this browser too. The cloud button on each chat keeps it only in this browser.'
    : 'New chats are stored only in this browser. A signed-in account can keep each chat on the server with its cloud button, or turn on Save new chats to my account.'
)

const route = useRouteStore()

// The address names the conversation shown, so a file's link to its chat opens that one.
watch(
  () => [route.chatId, chat.history] as const,
  ([chatId, history]) => {
    const linked = history.find((conversation) => conversation.id === chatId)
    if (linked && linked.id !== chat.shownConversationId) chat.openConversation(linked)
  },
  { immediate: true }
)
watch(
  () => [chat.shownConversationId, chat.history] as const,
  ([id, history]) => {
    if (id !== route.chatId && history.some((conversation) => conversation.id === id))
      route.showChat(id)
  },
  { immediate: true }
)

onMounted(() => {
  chat.isSignedIn = props.isSignedIn
  void chat.loadModels()
  void chat.pullFromAccount()
})

const openConversation = (conversation?: ChatConversation): void => {
  chat.openConversation(conversation)
  isHistoryOpen.value = false
}

const savedAt = (time: number): string =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const pickModel = (value: unknown): void => {
  if (typeof value === 'string') chat.saveModel(value)
  modelSearch.value = ''
}
const transcriptElement = ref<HTMLElement>()

const transcript = computed(() => buildChatTranscript(shownMessages.value, shownPreviews.value))
// The picture opened full size, with the file it shows.
const enlargedPreview = ref<{ url: string; fileId: string }>()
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
  () => [shownMessages.value.length, Object.keys(shownPreviews.value).length],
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
            @click="followInApp($event, route.openList)"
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
              @update:model-value="chat.setSavedToAccount($event === true)"
            />
            Save new chats to my account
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
                  saved.id === shownConversationId ? 'bg-accent' : ''
                ]"
                :aria-current="saved.id === shownConversationId ? 'true' : undefined"
                @click="openConversation(saved)"
              >
                <span class="flex w-full items-center gap-1">
                  <LoaderCircle
                    v-if="isBusy && saved.id === conversationId"
                    class="size-3 shrink-0 animate-spin"
                    aria-label="Working"
                  />
                  <span class="truncate">{{ saved.title }}</span>
                </span>
                <span class="text-muted-foreground text-xs">{{ savedAt(saved.updatedAt) }}</span>
              </Button>
              <Toggle
                v-if="isSignedIn"
                :model-value="saved.isInAccount === true"
                :aria-label="`Keep ${saved.title} in my account`"
                @update:model-value="chat.setConversationInAccount(saved.id, $event)"
              >
                <Cloud v-if="saved.isInAccount" />
                <CloudOff v-else />
              </Toggle>
              <Button
                variant="ghost"
                size="icon"
                :aria-label="`Delete ${saved.title}`"
                @click="chat.removeConversation(saved.id)"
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
                      {{ entry.model ? `Thinking by ${entry.model}` : 'Thinking' }}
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
                        @click="followInApp($event, () => route.openFile(step.fileId ?? ''))"
                        variant="ghost"
                        size="sm"
                      >
                        <ExternalLink />
                        Open in Designo
                      </Button>
                    </div>
                    <button
                      v-if="step.previewUrl && step.fileId"
                      type="button"
                      class="rounded-lg"
                      aria-label="Show the preview full size"
                      @click="enlargedPreview = { url: step.previewUrl, fileId: step.fileId }"
                    >
                      <img
                        :src="step.previewUrl"
                        alt="Preview of the design after this step"
                        class="max-h-80 w-full rounded-lg border bg-white object-contain"
                      />
                    </button>
                  </div>
                  <p v-if="entry.answer !== ''">{{ entry.answer }}</p>
                </div>
              </template>
              <p v-if="isTabOnly" class="text-muted-foreground">
                No Designo server is behind this page, so designs are kept in this browser only,
                where the demo editor opens them. Self-host Designo to keep them as files.
              </p>
              <p
                v-if="isBusy && isShowingWorkingChat"
                class="text-muted-foreground flex items-center gap-2"
              >
                <LoaderCircle class="size-4 animate-spin" />
                Designing
              </p>
              <p v-else-if="isBusy" class="text-muted-foreground">
                Another chat is still working. You can write here once it is done, or stop it.
              </p>
              <p v-if="notice && isShowingWorkingChat" class="text-muted-foreground">
                {{ notice }}
              </p>
              <Alert v-if="error && isShowingWorkingChat" variant="destructive" role="alert">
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
    <Dialog
      :open="enlargedPreview !== undefined"
      @update:open="(open) => (enlargedPreview = open ? enlargedPreview : undefined)"
    >
      <DialogContent class="max-h-[90dvh] sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Preview</DialogTitle>
        </DialogHeader>
        <img
          v-if="enlargedPreview"
          :src="enlargedPreview.url"
          alt="The design full size"
          class="max-h-[70dvh] w-full rounded-lg border bg-white object-contain"
        />
        <DialogFooter v-if="enlargedPreview">
          <Button
            as="a"
            :href="editorLinkOf(enlargedPreview.fileId)"
            @click="followInApp($event, () => route.openFile(enlargedPreview?.fileId ?? ''))"
          >
            <ExternalLink />
            Open in Designo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </TooltipProvider>
</template>
