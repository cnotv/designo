import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { accountDirectory } from '@designo/auth'
import { writeAtomically } from '@designo/storage'
import {
  CHAT_HISTORY_ROUTE,
  chatConversationSchema,
  chatHistorySchema,
  readChatHistory,
  saveConversation
} from '../src/editing/aiChatHistory.ts'
import type { ChatConversation } from '../src/editing/aiChatTypes.ts'
import { accountFromRequest, sendAccountRefusal } from './authentication.ts'
import {
  crossSiteProblem,
  readValidatedBody,
  sendCompressedOk,
  sendError,
  sendNoContent
} from './http.ts'
import type { AuthContext } from './types.ts'

const HTTP_METHOD_NOT_ALLOWED = 405
const HTTP_BAD_REQUEST = 400
const HTTP_FORBIDDEN = 403
const HISTORY_FILE_NAME = 'chat-history.json'
// A browser's own storage holds about 5 MB, so any history it kept fits under this.
const MAX_HISTORY_BYTES = 8_388_608

/**
 * Whether a path is the AI chat's history, or one conversation of it.
 * @param pathname - The request path without its query.
 * @returns True for the history route and the routes under it.
 */
export const isChatHistoryRoute = (pathname: string): boolean =>
  pathname === CHAT_HISTORY_ROUTE || pathname.startsWith(`${CHAT_HISTORY_ROUTE}/`)

const readSavedHistory = async (file: string): Promise<readonly ChatConversation[]> =>
  readChatHistory(JSON.parse(await readFile(file, 'utf8').catch(() => '[]')))

const writeHistory = async (file: string, history: readonly ChatConversation[]): Promise<void> => {
  await mkdir(path.dirname(file), { recursive: true })
  await writeAtomically(file, JSON.stringify(history))
}

// Saving one conversation reads the file and writes it back, so two saves of one account wait
// their turn rather than one undoing the other.
// ponytail: one queue entry is kept per account that saved, for as long as the server runs.
const createFileQueue = () => {
  let tails: ReadonlyMap<string, Promise<unknown>> = new Map()
  return <Result>(file: string, task: () => Promise<Result>): Promise<Result> => {
    const run = (tails.get(file) ?? Promise.resolve()).then(task, task)
    tails = new Map([...tails, [file, run.catch(() => undefined)]])
    return run
  }
}
const inTurn = createFileQueue()

const conversationIdOf = (pathname: string): string | undefined => {
  const rest = pathname.slice(CHAT_HISTORY_ROUTE.length + 1)
  try {
    return rest === '' ? undefined : decodeURIComponent(rest)
  } catch {
    return undefined
  }
}

const handleWholeHistory = async (
  file: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  if (request.method === 'GET') {
    sendCompressedOk(request, response, await readSavedHistory(file))
    return
  }
  if (request.method !== 'PUT') {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
    return
  }
  const history = await readValidatedBody(request, response, chatHistorySchema, MAX_HISTORY_BYTES)
  if (!history) return
  await inTurn(file, () => writeHistory(file, history))
  sendNoContent(response)
}

const handleOneConversation = async (
  file: string,
  id: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  if (request.method === 'DELETE') {
    const crossSite = crossSiteProblem(request)
    if (crossSite) {
      sendError(response, HTTP_FORBIDDEN, crossSite)
      return
    }
    await inTurn(file, async () =>
      writeHistory(
        file,
        (await readSavedHistory(file)).filter((conversation) => conversation.id !== id)
      )
    )
    sendNoContent(response)
    return
  }
  if (request.method !== 'PUT') {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
    return
  }
  const conversation = await readValidatedBody(
    request,
    response,
    chatConversationSchema,
    MAX_HISTORY_BYTES
  )
  if (!conversation) return
  if (conversation.id !== id) {
    sendError(response, HTTP_BAD_REQUEST, 'The conversation id does not match the address')
    return
  }
  await inTurn(file, async () =>
    writeHistory(file, saveConversation(await readSavedHistory(file), conversation))
  )
  sendNoContent(response)
}

/**
 * Answers the AI chat's history of the signed-in account, kept as one file in its folder. On the
 * history route, `GET` reads it and `PUT` replaces it, as when the browser's history first goes to
 * the account. Under it, `PUT` saves one conversation and `DELETE` removes one, so a chat sends
 * only itself. A body may come gzipped. The browser keeps the history itself unless the account
 * holder chose to save it to the account.
 * @param context - The sign-in settings and the stores.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @param pathname - The request path without its query.
 * @returns Resolves once the answer is sent.
 */
export const handleChatHistoryRoute = async (
  context: AuthContext,
  request: IncomingMessage,
  response: ServerResponse,
  pathname: string
): Promise<void> => {
  const account = await accountFromRequest(context, request)
  if (account?.status !== 'approved') {
    sendAccountRefusal(response, account)
    return
  }
  const file = path.join(accountDirectory(context.dataDirectory, account.id), HISTORY_FILE_NAME)
  if (pathname === CHAT_HISTORY_ROUTE) {
    await handleWholeHistory(file, request, response)
    return
  }
  const id = conversationIdOf(pathname)
  if (id === undefined) {
    sendError(response, HTTP_BAD_REQUEST, 'No conversation named')
    return
  }
  await handleOneConversation(file, id, request, response)
}
