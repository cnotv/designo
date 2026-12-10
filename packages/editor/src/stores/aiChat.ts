import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useAiChat } from '../composables/useAiChat.ts'
import { useChatHistory } from '../composables/useChatHistory.ts'
import { newestPreviews, titleOfConversation } from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'

/**
 * The AI chat and its history, kept outside the chat page: moving to the files or the editor and
 * back leaves a working chat working, and only Stop ends it.
 */
export const useAiChatStore = defineStore('aiChat', () => {
  const chat = useAiChat()
  const isSignedIn = ref(false)
  const chatHistory = useChatHistory(isSignedIn)
  const conversationId = ref<string>(crypto.randomUUID())

  // Saved from the first message and after every step, so a chat still working is listed too.
  // Opening a saved chat shows its own messages, which need no saving again.
  watch(chat.messages, (current) => {
    const saved = chatHistory.history.value.find(
      (conversation) => conversation.id === conversationId.value
    )
    if (current.length === 0 || saved?.messages === current) return
    void chatHistory.save({
      id: conversationId.value,
      title: titleOfConversation(current),
      updatedAt: Date.now(),
      messages: current,
      previews: newestPreviews(current, chat.previews.value)
    })
  })

  const openConversation = (conversation?: ChatConversation): void => {
    conversationId.value = conversation?.id ?? crypto.randomUUID()
    chat.replaceMessages(conversation?.messages ?? [], conversation?.previews)
  }

  const removeConversation = (id: string): void => {
    void chatHistory.remove(id)
    if (id === conversationId.value) openConversation()
  }

  return {
    ...chat,
    ...chatHistory,
    isSignedIn,
    conversationId,
    openConversation,
    removeConversation
  }
})
