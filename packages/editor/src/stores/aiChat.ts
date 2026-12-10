import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useAiChat } from '../composables/useAiChat.ts'
import { useChatHistory } from '../composables/useChatHistory.ts'
import {
  conversationOfFile,
  newestPreviews,
  titleOfConversation
} from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'
import { useFilesStore } from './files.ts'

/**
 * The AI chat and its history, kept outside the chat page: moving to the files or the editor and
 * back leaves a working chat working, and only Stop ends it.
 */
export const useAiChatStore = defineStore('aiChat', () => {
  const chat = useAiChat(() => useFilesStore().libraries())
  const isSignedIn = ref(false)
  const chatHistory = useChatHistory(isSignedIn)
  // The conversation the chat works on, and the one the page shows: another can be read while
  // one is working, and the working one keeps its own messages.
  const conversationId = ref<string>(crypto.randomUUID())
  const shownConversationId = ref<string>(conversationId.value)
  const savedConversation = (id: string): ChatConversation | undefined =>
    chatHistory.history.value.find((conversation) => conversation.id === id)

  // Saved from the first message and after every step, so a chat still working is listed too.
  // Opening a saved chat shows its own messages, which need no saving again.
  watch(chat.messages, (current) => {
    const saved = savedConversation(conversationId.value)
    if (current.length === 0 || saved?.messages === current) return
    void chatHistory.save({
      id: conversationId.value,
      title: titleOfConversation(current),
      updatedAt: Date.now(),
      messages: current,
      previews: newestPreviews(current, chat.previews.value)
    })
  })

  // The chat takes up the shown conversation once it is free, so it can be continued.
  const takeUpShownConversation = (): void => {
    if (chat.isBusy.value || shownConversationId.value === conversationId.value) return
    const shown = savedConversation(shownConversationId.value)
    conversationId.value = shownConversationId.value
    chat.replaceMessages(shown?.messages ?? [], shown?.previews)
  }
  // A chat that finished goes to the account once, then the chat takes up the shown one.
  watch(chat.isBusy, (isBusy) => {
    if (!isBusy) void chatHistory.uploadConversation(conversationId.value)
    takeUpShownConversation()
  })

  const openConversation = (conversation?: ChatConversation): void => {
    shownConversationId.value = conversation?.id ?? crypto.randomUUID()
    takeUpShownConversation()
  }

  const removeConversation = (id: string): void => {
    if (id === conversationId.value) chat.stop()
    void chatHistory.remove(id)
    if (id === shownConversationId.value) openConversation()
  }

  const isShowingWorkingChat = computed(() => shownConversationId.value === conversationId.value)
  const shownMessages = computed(() =>
    isShowingWorkingChat.value
      ? chat.messages.value
      : (savedConversation(shownConversationId.value)?.messages ?? [])
  )
  const shownPreviews = computed(() =>
    isShowingWorkingChat.value
      ? chat.previews.value
      : (savedConversation(shownConversationId.value)?.previews ?? {})
  )

  // A file the AI made leads back to its chat while that chat is kept.
  const chatOfFile = (fileId: string): ChatConversation | undefined =>
    conversationOfFile(chatHistory.history.value, fileId)

  return {
    ...chat,
    chatOfFile,
    ...chatHistory,
    isSignedIn,
    conversationId,
    shownConversationId,
    isShowingWorkingChat,
    shownMessages,
    shownPreviews,
    openConversation,
    removeConversation
  }
})
