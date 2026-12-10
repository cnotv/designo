import { computed, ref, type Ref } from 'vue'
import {
  CHAT_HISTORY_ROUTE,
  mergeChatHistories,
  readChatHistory,
  saveConversation
} from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'

const HISTORY_STORAGE_NAME = 'designo.chatHistory'
const SAVE_TO_ACCOUNT_STORAGE_NAME = 'designo.chatHistoryToAccount'
const ACCOUNT_SAVE_FAILED =
  'The history could not be saved to your account, so it is kept in this browser for now.'

const readLocalHistory = (): readonly ChatConversation[] => {
  try {
    return readChatHistory(JSON.parse(localStorage.getItem(HISTORY_STORAGE_NAME) ?? '[]'))
  } catch {
    return []
  }
}

// A full browser storage refuses the write; the list still works until the tab closes.
const writeLocalHistory = (history: readonly ChatConversation[]): void => {
  try {
    localStorage.setItem(HISTORY_STORAGE_NAME, JSON.stringify(history))
  } catch {
    // Nothing to do: the history in memory is the one shown.
  }
}

const readJson = async (response: Response): Promise<unknown> =>
  response.json().catch(() => undefined)

/**
 * The AI chat's saved conversations. They live in this browser; a signed-in account can choose to
 * keep them on the server too, so they follow it to other devices.
 * @param isSignedIn - Whether an account is signed in, which saving to the account needs.
 * @returns The history, whether it is saved to the account, and the ways to change both.
 */
export const useChatHistory = (isSignedIn: Ref<boolean>) => {
  const history = ref(readLocalHistory())
  const wantsAccountCopy = ref(localStorage.getItem(SAVE_TO_ACCOUNT_STORAGE_NAME) === 'true')
  const isSavedToAccount = computed(() => isSignedIn.value && wantsAccountCopy.value)
  const accountError = ref<string>()

  const keep = async (next: readonly ChatConversation[]): Promise<void> => {
    history.value = next
    writeLocalHistory(next)
    if (!isSavedToAccount.value) return
    const response = await fetch(CHAT_HISTORY_ROUTE, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next)
    }).catch(() => undefined)
    accountError.value = response?.ok ? undefined : ACCOUNT_SAVE_FAILED
  }

  // The account's copy and this browser's are joined, so neither loses a conversation.
  const pullFromAccount = async (): Promise<void> => {
    if (!isSavedToAccount.value) return
    const response = await fetch(CHAT_HISTORY_ROUTE).catch(() => undefined)
    if (!response?.ok) {
      accountError.value = ACCOUNT_SAVE_FAILED
      return
    }
    await keep(mergeChatHistories(history.value, readChatHistory(await readJson(response))))
  }

  const setSavedToAccount = async (value: boolean): Promise<void> => {
    wantsAccountCopy.value = value
    localStorage.setItem(SAVE_TO_ACCOUNT_STORAGE_NAME, String(value))
    accountError.value = undefined
    await pullFromAccount()
  }

  return {
    history,
    isSavedToAccount,
    accountError,
    pullFromAccount,
    setSavedToAccount,
    save: (conversation: ChatConversation) => keep(saveConversation(history.value, conversation)),
    remove: (id: string) => keep(history.value.filter((conversation) => conversation.id !== id))
  }
}
