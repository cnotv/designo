import type { IncomingMessage, ServerResponse } from 'node:http'
import { accountDirectory, type Account } from '@designo/auth'
import { createGithubAppTool } from '@designo/mcp'
import {
  createGithubTokenPublisher,
  createShortId,
  fileIdSchema,
  readDocument
} from '@designo/storage'
import { z } from 'zod'
import { accountFromRequest, sendAccountRefusal } from './authentication.ts'
import { crossSiteProblem, readValidatedBody, sendError, sendOk } from './http.ts'
import type { AuthContext } from './types.ts'

export const GITHUB_TOKEN_ROUTE = '/api/github-token'

const HTTP_FORBIDDEN = 403
const HTTP_NOT_FOUND = 404
const HTTP_METHOD_NOT_ALLOWED = 405
const HTTP_CONFLICT = 409
const HTTP_BAD_GATEWAY = 502
const MAX_TOKEN_LENGTH = 512
const MAX_BODY_BYTES = 4096

const APP_PATTERN = /^\/api\/files\/([^/]+)\/app$/

const tokenBodySchema = z.object({
  token: z.string().trim().min(1).max(MAX_TOKEN_LENGTH).regex(/^\S+$/)
})

const appBodySchema = z.object({
  framework: z.enum(['vue', 'react', 'js']),
  repositoryName: z.string().trim().min(1).max(100),
  isPrivate: z.boolean(),
  appName: z.string().trim().min(1).optional()
})

/**
 * Whether a path belongs to publishing a generated app: the account's GitHub token, or a file's
 * app.
 * @param pathname - The request path without its query.
 * @returns True for `/api/github-token` and `/api/files/<file id>/app`.
 */
export const isGithubRoute = (pathname: string): boolean =>
  pathname === GITHUB_TOKEN_ROUTE || APP_PATTERN.test(pathname)

const answerToken = async (
  context: AuthContext,
  account: Account,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const store = context.githubTokenStore
  if (request.method === 'GET') {
    sendOk(response, { hasToken: (await store.find(account.id)) !== undefined })
  } else if (request.method === 'PUT') {
    const body = await readValidatedBody(request, response, tokenBodySchema, MAX_BODY_BYTES)
    if (!body) return
    await store.save(account.id, body.token)
    sendOk(response, { hasToken: true })
  } else if (request.method === 'DELETE') {
    await store.remove(account.id)
    sendOk(response, { hasToken: false })
  } else {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
  }
}

const answerApp = async (
  context: AuthContext,
  account: Account,
  request: IncomingMessage,
  response: ServerResponse,
  requestedFileId: string | undefined
): Promise<void> => {
  if (request.method !== 'POST') {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
    return
  }
  const folder = accountDirectory(context.dataDirectory, account.id)
  const fileId = fileIdSchema.safeParse(requestedFileId)
  const exists =
    fileId.success &&
    (await readDocument(folder, fileId.data).then(
      () => true,
      () => false
    ))
  if (!fileId.success || !exists) {
    sendError(response, HTTP_NOT_FOUND, 'Unknown file')
    return
  }
  const body = await readValidatedBody(request, response, appBodySchema, MAX_BODY_BYTES)
  if (!body) return
  const token = await context.githubTokenStore.find(account.id)
  if (!token) {
    sendError(response, HTTP_CONFLICT, 'Add a GitHub token in Settings first')
    return
  }
  const result = await createGithubAppTool(
    {
      dataDirectory: folder,
      generateId: createShortId,
      publishToGithub: createGithubTokenPublisher(token)
    },
    {
      fileId: fileId.data,
      framework: body.framework,
      appName: body.appName,
      destination: {
        kind: 'github',
        repositoryName: body.repositoryName,
        isPrivate: body.isPrivate
      }
    }
  ).catch((error: unknown) => error)
  if (result instanceof Error) {
    // GitHub's own reason (a name already taken, a token without rights) is what the person can act on.
    sendError(response, HTTP_BAD_GATEWAY, result.message)
    return
  }
  sendOk(response, result)
}

/**
 * Answers the GitHub routes for the signed-in account: `/api/github-token` keeps the account's
 * token (GET says only whether there is one, PUT saves it, DELETE forgets it), and POST
 * `/api/files/<file id>/app` builds the file's app and pushes it to a new repository.
 * @param context - The sign-in settings and the stores.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @param pathname - The request path without its query.
 * @returns Resolves once the answer is sent.
 */
export const handleGithubRoute = async (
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
  const crossSite = request.method === 'GET' ? undefined : crossSiteProblem(request)
  if (crossSite) {
    sendError(response, HTTP_FORBIDDEN, crossSite)
    return
  }
  if (pathname === GITHUB_TOKEN_ROUTE) {
    await answerToken(context, account, request, response)
    return
  }
  await answerApp(context, account, request, response, APP_PATTERN.exec(pathname)?.[1])
}
