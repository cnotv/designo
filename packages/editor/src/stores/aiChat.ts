import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAiChat } from '../composables/useAiChat.ts'
import { useFilesStore } from './files.ts'

/** The AI chat: its panel stays open while the user works, and its conversation with it. */
export const useAiChatStore = defineStore('aiChat', () => {
  const files = useFilesStore()
  const isOpen = ref(false)
  return { isOpen, ...useAiChat((fileId) => files.selectFile(fileId)) }
})
