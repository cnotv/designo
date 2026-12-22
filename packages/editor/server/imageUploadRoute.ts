import type { IncomingMessage, ServerResponse } from 'node:http'
import { IMAGE_UPLOAD_LIFETIME_MILLISECONDS, accountDirectory, type Account } from '@designo/auth'
import type { ImageUpload } from '@designo/mcp'
import { MAX_ASSET_BYTES, findPictureProblem, writeAsset } from '@designo/storage'
import { readLimitedBytes } from './assetsApi.ts'
import { bearerToken, sendError, sendOk } from './http.ts'
import type { AuthContext } from './types.ts'

export const IMAGE_UPLOADS_ROUTE = '/api/image-uploads'

const HTTP_BAD_REQUEST = 400
const HTTP_UNAUTHORIZED = 401
const HTTP_METHOD_NOT_ALLOWED = 405
const HTTP_PAYLOAD_TOO_LARGE = 413
const MILLISECONDS_PER_SECOND = 1000

/**
 * Makes the permission for one picture upload into an account's folder. The address is the same
 * for everyone and the token stands apart from it, because proxies log addresses.
 * @param context - The sign-in settings and the stores.
 * @param accountId - The account that asked, whose folder the picture goes to.
 * @returns Where to send the picture, the token and how long it works.
 */
export const issueImageUpload = (
  context: Pick<AuthContext, 'settings' | 'imageUploadStore'>,
  accountId: string
): ImageUpload => ({
  url: `${context.settings.publicUrl}${IMAGE_UPLOADS_ROUTE}`,
  token: context.imageUploadStore.issue(accountId),
  expiresInSeconds: IMAGE_UPLOAD_LIFETIME_MILLISECONDS / MILLISECONDS_PER_SECOND
})

// The account is read again here, so blocking it also ends the uploads it had asked for.
const accountOfUpload = async (
  context: AuthContext,
  request: IncomingMessage
): Promise<Account | undefined> => {
  const token = bearerToken(request)
  const accountId = token ? context.imageUploadStore.redeem(token) : undefined
  const account = accountId ? await context.accountStore.findById(accountId) : undefined
  return account?.status === 'approved' ? account : undefined
}

/**
 * Answers `PUT /api/image-uploads`, where an agent sends the bytes of one local picture with the
 * token `create_image_upload` gave it. No cookie or access token counts here. The token is spent
 * before the body is read, so an unknown sender cannot make the server hold one.
 * @param context - The sign-in settings, the stores and the data folder.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @returns Resolves once the answer is sent.
 */
export const handleImageUpload = async (
  context: AuthContext,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  if (request.method !== 'PUT') {
    response.setHeader('Allow', 'PUT')
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Send the picture with PUT')
    return
  }
  const account = await accountOfUpload(context, request)
  if (!account) {
    sendError(
      response,
      HTTP_UNAUTHORIZED,
      'This upload is unknown, expired or already used. Call create_image_upload for a new one.'
    )
    return
  }
  const bytes = await readLimitedBytes(request, MAX_ASSET_BYTES)
  if (!bytes) {
    sendError(response, HTTP_PAYLOAD_TOO_LARGE, 'The picture is larger than 20 MB')
    return
  }
  const problem = findPictureProblem(bytes)
  if (problem) {
    sendError(response, HTTP_BAD_REQUEST, problem)
    return
  }
  const folder = accountDirectory(context.dataDirectory, account.id)
  sendOk(response, { assetId: await writeAsset(folder, bytes) })
}
