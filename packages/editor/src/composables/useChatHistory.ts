import { computed, ref, shallowRef, type Ref } from 'vue'
import {
  CHAT_HISTORY_ROUTE,
  chatConversationRoute,
  mergeChatHistories,
  readChatHistory,
  saveConversation
} from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'
import { compactPreview } from '../rendering/compactPreview.ts'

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

const compactConversation = async (conversation: ChatConversation): Promise<ChatConversation> =>
  conversation.previews
    ? {
        ...conversation,
        previews: Object.fromEntries(
          await Promise.all(
            Object.entries(conversation.previews).map(
              async ([callId, url]) => [callId, await compactPreview(url)] as const
            )
          )
        )
      }
    : conversation

const compactHistory = (
  history: readonly ChatConversation[]
): Promise<readonly ChatConversation[]> => Promise.all(history.map(compactConversation))

const readJson = async (response: Response): Promise<unknown> =>
  response.json().catch(() => undefined)

const gzipJson = (body: unknown): Promise<Blob> =>
  new Response(
    new Blob([JSON.stringify(body)]).stream().pipeThrough(new CompressionStream('gzip'))
  ).blob()

// A body goes gzipped: a chat's text shrinks many times over, and the server unpacks it.
const sendToAccount = async (
  url: string,
  method: 'PUT' | 'DELETE',
  body?: unknown
): Promise<boolean> => {
  const init: RequestInit =
    body === undefined
      ? { method }
      : {
          method,
          headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' },
          body: await gzipJson(body)
        }
  const response = await fetch(url, init).catch(() => undefined)
  return response?.ok === true
}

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

  const keepLocally = (next: readonly ChatConversation[]): void => {
    history.value = next
    writeLocalHistory(next)
  }
  const reportAccountSave = (isSaved: boolean): void => {
    accountError.value = isSaved ? undefined : ACCOUNT_SAVE_FAILED
  }

  // Saves run one after another, so an upload waits for the save before it and sends the
  // conversation as it was last saved.
  const lastSave = shallowRef<Promise<void>>(Promise.resolve())
  const afterLastSave = (task: () => Promise<void>): Promise<void> => {
    lastSave.value = lastSave.value.then(task, task)
    return lastSave.value
  }

  // Histories saved before previews were shrunk get lighter once.
  void afterLastSave(async () => keepLocally(await compactHistory(history.value)))

  // The account's copy and this browser's are joined, so neither loses a conversation.
  const pullFromAccount = async (): Promise<void> => {
    if (!isSavedToAccount.value) return
    const response = await fetch(CHAT_HISTORY_ROUTE).catch(() => undefined)
    if (!response?.ok) {
      reportAccountSave(false)
      return
    }
    const accountHistory = await compactHistory(readChatHistory(await readJson(response)))
    await afterLastSave(async () => {
      keepLocally(mergeChatHistories(await compactHistory(history.value), accountHistory))
      reportAccountSave(await sendToAccount(CHAT_HISTORY_ROUTE, 'PUT', history.value))
    })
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
    // Saved in this browser after every step; the account gets it once the chat is done.
    save: (conversation: ChatConversation) =>
      afterLastSave(async () =>
        keepLocally(saveConversation(history.value, await compactConversation(conversation)))
      ),
    uploadConversation: async (id: string): Promise<void> => {
      await lastSave.value
      const conversation = history.value.find((saved) => saved.id === id)
      if (!isSavedToAccount.value || !conversation) return
      reportAccountSave(await sendToAccount(chatConversationRoute(id), 'PUT', conversation))
    },
    remove: async (id: string): Promise<void> => {
      keepLocally(history.value.filter((conversation) => conversation.id !== id))
      if (!isSavedToAccount.value) return
      reportAccountSave(await sendToAccount(chatConversationRoute(id), 'DELETE'))
    }
  }
}
