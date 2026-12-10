import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { accountDirectory } from '@designo/auth'
import { writeAtomically } from '@designo/storage'
import {
  CHAT_HISTORY_ROUTE,
  chatHistorySchema,
  readChatHistory
} from '../src/editing/aiChatHistory.ts'
import { accountFromRequest, sendAccountRefusal } from './authentication.ts'
import { readValidatedBody, sendError, sendNoContent, sendOk } from './http.ts'
import type { AuthContext } from './types.ts'

const HTTP_METHOD_NOT_ALLOWED = 405
const HISTORY_FILE_NAME = 'chat-history.json'
// A browser's own storage holds about 5 MB, so any history it kept fits under this.
const MAX_HISTORY_BYTES = 8_388_608

/**
 * Whether a path is the AI chat's history.
 * @param pathname - The request path without its query.
 * @returns True for the history route.
 */
export const isChatHistoryRoute = (pathname: string): boolean => pathname === CHAT_HISTORY_ROUTE

const readSavedHistory = async (file: string): Promise<unknown> =>
  JSON.parse(await readFile(file, 'utf8').catch(() => '[]'))

/**
 * Answers the AI chat's history of the signed-in account, kept as one file in its folder:
 * `GET` reads it and `PUT` replaces it. The browser keeps the history itself unless the account
 * holder chose to save it to the account.
 * @param context - The sign-in settings and the stores.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @returns Resolves once the answer is sent.
 */
export const handleChatHistoryRoute = async (
  context: AuthContext,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const account = await accountFromRequest(context, request)
  if (account?.status !== 'approved') {
    sendAccountRefusal(response, account)
    return
  }
  const file = path.join(accountDirectory(context.dataDirectory, account.id), HISTORY_FILE_NAME)
  if (request.method === 'GET') {
    sendOk(response, readChatHistory(await readSavedHistory(file)))
    return
  }
  if (request.method !== 'PUT') {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
    return
  }
  // ponytail: the whole history is one body, so every save sends every conversation. Save them
  // one by one if the upload time bites on slow connections.
  const history = await readValidatedBody(request, response, chatHistorySchema, MAX_HISTORY_BYTES)
  if (!history) return
  await mkdir(path.dirname(file), { recursive: true })
  await writeAtomically(file, JSON.stringify(history))
  sendNoContent(response)
}
