import { computed, ref, shallowRef, type Ref } from 'vue'
import {
  CHAT_HISTORY_ROUTE,
  chatConversationRoute,
  mergeChatHistories,
  placeInAccount,
  readChatHistory,
  saveConversation
} from '../editing/aiChatHistory.ts'
import type { ChatConversation } from '../editing/aiChatTypes.ts'
import { compactPreview } from '../rendering/compactPreview.ts'

const HISTORY_STORAGE_NAME = 'designo.chatHistory'
const SAVE_TO_ACCOUNT_STORAGE_NAME = 'designo.chatHistoryToAccount'
const ACCOUNT_SAVE_FAILED =
  'The history could not be saved to your account, so it is kept in this browser for now.'
const ACCOUNT_REMOVE_FAILED =
  'The chat could not be removed from your account, so it is still kept there too.'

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

const sendAccountChats = (history: readonly ChatConversation[]): Promise<boolean> =>
  sendToAccount(
    CHAT_HISTORY_ROUTE,
    'PUT',
    history.filter((conversation) => conversation.isInAccount)
  )

// A chat kept on the account is sent there; one kept only in this browser is removed from it.
const placeOnAccount = (conversation: ChatConversation): Promise<boolean> =>
  conversation.isInAccount
    ? sendToAccount(chatConversationRoute(conversation.id), 'PUT', conversation)
    : sendToAccount(chatConversationRoute(conversation.id), 'DELETE')

/**
 * The AI chat's saved conversations. They live in this browser; a signed-in account can keep each
 * one on the server too, so it follows the account to other devices.
 * @param isSignedIn - Whether an account is signed in, which saving to the account needs.
 * @returns The history, where new chats are kept, and the ways to change both.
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
  const reportAccountSave = (isSaved: boolean, failure = ACCOUNT_SAVE_FAILED): void => {
    accountError.value = isSaved ? undefined : failure
  }
  const savedConversation = (id: string): ChatConversation | undefined =>
    history.value.find((conversation) => conversation.id === id)

  // Saves run one after another, so an upload waits for the save before it and sends the
  // conversation as it was last saved.
  const lastSave = shallowRef<Promise<void>>(Promise.resolve())
  const afterLastSave = (task: () => Promise<void>): Promise<void> => {
    lastSave.value = lastSave.value.then(task, task)
    return lastSave.value
  }

  // Histories saved before previews were shrunk get lighter once.
  void afterLastSave(async () => keepLocally(await compactHistory(history.value)))

  const sendWholeHistory = async (): Promise<void> =>
    reportAccountSave(await sendAccountChats(history.value))

  // The account's chats join this browser's, so neither loses a conversation. Chats saved before
  // each one had its own place go where the account setting says, once.
  const pullFromAccount = async (): Promise<void> => {
    if (!isSignedIn.value) return
    const response = await fetch(CHAT_HISTORY_ROUTE).catch(() => undefined)
    if (!response?.ok) {
      if (isSavedToAccount.value || history.value.some((saved) => saved.isInAccount))
        reportAccountSave(false)
      return
    }
    const accountHistory = placeInAccount(
      await compactHistory(readChatHistory(await readJson(response))),
      true
    )
    await afterLastSave(async () => {
      const undecided = history.value.some((saved) => saved.isInAccount === undefined)
      keepLocally(
        placeInAccount(
          mergeChatHistories(await compactHistory(history.value), accountHistory),
          isSavedToAccount.value,
          true
        )
      )
      if (undecided && isSavedToAccount.value) await sendWholeHistory()
    })
  }

  // Ticking the setting brings every chat to the account; unticking only keeps new ones local.
  const setSavedToAccount = async (value: boolean): Promise<void> => {
    wantsAccountCopy.value = value
    localStorage.setItem(SAVE_TO_ACCOUNT_STORAGE_NAME, String(value))
    accountError.value = undefined
    if (!isSavedToAccount.value) return
    await pullFromAccount()
    await afterLastSave(async () => {
      keepLocally(placeInAccount(history.value, true))
      await sendWholeHistory()
    })
  }

  // Keeping a chat only locally removes it from the account; it is marked so once the server
  // agrees, so a failure leaves it where it still is.
  const setConversationInAccount = (id: string, isInAccount: boolean): Promise<void> =>
    afterLastSave(async () => {
      const conversation = savedConversation(id)
      if (!isSignedIn.value || !conversation) return
      const placed = { ...conversation, isInAccount }
      const isDone = await placeOnAccount(placed)
      reportAccountSave(isDone, isInAccount ? ACCOUNT_SAVE_FAILED : ACCOUNT_REMOVE_FAILED)
      if (isDone) keepLocally(history.value.map((saved) => (saved.id === id ? placed : saved)))
    })

  return {
    history,
    isSavedToAccount,
    accountError,
    pullFromAccount,
    setSavedToAccount,
    setConversationInAccount,
    // Saved in this browser after every step; a new chat goes where the account setting says.
    save: (conversation: ChatConversation) =>
      afterLastSave(async () =>
        keepLocally(
          saveConversation(history.value, {
            ...(await compactConversation(conversation)),
            isInAccount: savedConversation(conversation.id)?.isInAccount ?? isSavedToAccount.value
          })
        )
      ),
    // The account gets a chat kept there once the chat is done.
    uploadConversation: async (id: string): Promise<void> => {
      await lastSave.value
      const conversation = savedConversation(id)
      if (!isSignedIn.value || !conversation?.isInAccount) return
      reportAccountSave(await sendToAccount(chatConversationRoute(id), 'PUT', conversation))
    },
    remove: async (id: string): Promise<void> => {
      const conversation = savedConversation(id)
      keepLocally(history.value.filter((saved) => saved.id !== id))
      if (!isSignedIn.value || !conversation?.isInAccount) return
      reportAccountSave(await sendToAccount(chatConversationRoute(id), 'DELETE'))
    }
  }
}
