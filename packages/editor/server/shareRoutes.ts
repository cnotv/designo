import type { IncomingMessage, ServerResponse } from 'node:http'
import { accountDirectory, type Account, type Share, type ShareStore } from '@designo/auth'
import {
  listSharedAssetIds,
  listSharedFontFamilies,
  toSharedDocument,
  type DesignDocument
} from '@designo/core'
import { listUploadedFonts } from '@designo/mcp'
import { fileIdSchema, readDocument, readDocumentStamp } from '@designo/storage'
import { shareLink, shareTokenFromSearch } from '../src/editing/shareLinks.ts'
import { handleAssetsRequest } from './assetsApi.ts'
import { accountFromRequest, sendAccountRefusal } from './authentication.ts'
import { handleFontsRequest } from './fontsApi.ts'
import { crossSiteProblem, sendError, sendOk } from './http.ts'
import { addSharePreview } from './sharePreview.ts'
import { handleThumbnailRequest, THUMBNAIL_SUFFIX } from './thumbnailsApi.ts'
import type { AuthContext } from './types.ts'

export const SHARED_ROUTE = '/api/shared'

const HTTP_FORBIDDEN = 403
const HTTP_NOT_FOUND = 404
const HTTP_METHOD_NOT_ALLOWED = 405

const OWNER_PATTERN = /^\/api\/files\/([^/]+)\/share$/

/**
 * Whether a path is where an owner switches a file's view link on and off.
 * @param pathname - The request path without its query.
 * @returns True for `/api/files/<file id>/share`.
 */
export const isShareSettingRoute = (pathname: string): boolean => OWNER_PATTERN.test(pathname)

/**
 * Whether a path belongs to what a view link serves.
 * @param pathname - The request path without its query.
 * @returns True for the routes under the shared route.
 */
export const isSharedRoute = (pathname: string): boolean => pathname.startsWith(`${SHARED_ROUTE}/`)

const findOwnFile = async (
  folder: string,
  requested: string | undefined
): Promise<string | undefined> => {
  const fileId = fileIdSchema.safeParse(requested)
  if (!fileId.success) return undefined
  return readDocument(folder, fileId.data).then(
    () => fileId.data,
    () => undefined
  )
}

const answerShareSetting = async (
  shares: ShareStore,
  request: IncomingMessage,
  response: ServerResponse,
  { accountId, fileId }: { accountId: string; fileId: string }
): Promise<void> => {
  if (request.method === 'GET') {
    sendOk(response, { token: (await shares.findByFile(accountId, fileId))?.token ?? null })
  } else if (request.method === 'POST') {
    sendOk(response, { token: (await shares.enable(accountId, fileId)).token })
  } else if (request.method === 'DELETE') {
    await shares.disable(accountId, fileId)
    sendOk(response, { token: null })
  } else {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
  }
}

/**
 * Answers `/api/files/<file id>/share` for the signed-in owner: GET reads the file's link, POST
 * switches it on and DELETE ends it. The file is looked for in the account's own folder, so
 * nobody can share a file that is not theirs.
 * @param context - The sign-in settings and the stores.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @param pathname - The request path without its query.
 * @returns Resolves once the answer is sent.
 */
export const handleShareSettingRoute = async (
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
  const crossSite = crossSiteProblem(request)
  if (crossSite) {
    sendError(response, HTTP_FORBIDDEN, crossSite)
    return
  }
  const folder = accountDirectory(context.dataDirectory, account.id)
  const fileId = await findOwnFile(folder, OWNER_PATTERN.exec(pathname)?.[1])
  if (!fileId) {
    sendError(response, HTTP_NOT_FOUND, 'Unknown file')
    return
  }
  await answerShareSetting(context.shareStore, request, response, { accountId: account.id, fileId })
}

const describeViewer = (visitor: Account | undefined, share: Share) => {
  if (visitor?.status !== 'approved') return { kind: visitor ? 'signed-in' : 'signed-out' }
  return visitor.id === share.accountId
    ? { kind: 'owner', fileId: share.fileId }
    : { kind: 'signed-in' }
}

// A blocked owner's links stop with the account, and a deleted file takes its link with it.
const openShare = async (context: AuthContext, token: string) => {
  const share = await context.shareStore.findByToken(token)
  if (!share) return undefined
  const owner = await context.accountStore.findById(share.accountId)
  if (owner?.status !== 'approved') return undefined
  const folder = accountDirectory(context.dataDirectory, share.accountId)
  const document = await readDocument(folder, share.fileId).catch(() => undefined)
  return document && { share, folder, document }
}

const sendSharedFontList = async (
  response: ServerResponse,
  folder: string,
  families: ReadonlySet<string>
): Promise<void> => {
  const fonts = await listUploadedFonts(folder)
  sendOk(
    response,
    fonts.filter((font) => families.has(font.family.toLowerCase()))
  )
}

const sendSharedFont = async (
  folder: string,
  families: ReadonlySet<string>,
  request: IncomingMessage,
  response: ServerResponse,
  fontId: string
): Promise<void> => {
  const font = (await listUploadedFonts(folder)).find((candidate) => candidate.id === fontId)
  if (font && families.has(font.family.toLowerCase())) {
    await handleFontsRequest(folder, request, response, `fonts/${fontId}`)
  } else sendError(response, HTTP_NOT_FOUND, 'Unknown font')
}

// Only what the shared file itself uses is served from its owner's folder.
const sendSharedResource = async (
  { folder, document }: { folder: string; document: DesignDocument },
  request: IncomingMessage,
  response: ServerResponse,
  segments: readonly string[]
): Promise<void> => {
  const [kind, id] = segments
  const path = segments.join('/')
  if (kind === 'assets' && id && listSharedAssetIds(document).has(id)) {
    await handleAssetsRequest(folder, request, response, path)
  } else if (path === 'fonts') {
    await sendSharedFontList(response, folder, listSharedFontFamilies(document))
  } else if (kind === 'fonts' && id) {
    await sendSharedFont(folder, listSharedFontFamilies(document), request, response, id)
  } else {
    sendError(response, HTTP_NOT_FOUND, 'Unknown path')
  }
}

/**
 * Writes the page a view link opens, with the file's name and picture in its tags.
 * @param context - The sign-in settings and the stores.
 * @param indexHtml - The editor's page.
 * @param request - The incoming request.
 * @returns The page, or undefined when the address is not a view link that works.
 */
export const renderSharePage = async (
  context: AuthContext,
  indexHtml: string,
  request: IncomingMessage
): Promise<string | undefined> => {
  const token = shareTokenFromSearch((request.url ?? '').split('?')[1] ?? '')
  const opened = token === undefined ? undefined : await openShare(context, token)
  if (token === undefined || !opened) return undefined
  const { publicUrl } = context.settings
  const stamp = await readDocumentStamp(opened.folder, opened.share.fileId)
  return addSharePreview(indexHtml, {
    name: opened.document.name,
    url: shareLink(publicUrl, token),
    // The save time is in the address, so a preview fetched after a change is not an old one.
    imageUrl: `${publicUrl}${SHARED_ROUTE}/${token}${THUMBNAIL_SUFFIX}?v=${stamp}`
  })
}

/**
 * Answers a view link, with no session needed and nothing but GET: `/api/shared/<token>` is the
 * file, and below it `thumbnail` is the picture of its first page that the files view shows, and
 * `assets/<id>`, `fonts` and `fonts/<id>` serve the pictures and uploaded fonts that file uses,
 * and no others of the account.
 * @param context - The sign-in settings and the stores.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @param pathname - The request path without its query.
 * @returns Resolves once the answer is sent.
 */
export const handleSharedRoute = async (
  context: AuthContext,
  request: IncomingMessage,
  response: ServerResponse,
  pathname: string
): Promise<void> => {
  if (request.method !== 'GET') {
    sendError(response, HTTP_METHOD_NOT_ALLOWED, 'A view link cannot change anything')
    return
  }
  const [token = '', ...rest] = pathname.slice(SHARED_ROUTE.length + 1).split('/')
  const opened = await openShare(context, token)
  if (!opened) {
    sendError(response, HTTP_NOT_FOUND, 'This link does not work')
    return
  }
  if (`/${rest.join('/')}` === THUMBNAIL_SUFFIX) {
    await handleThumbnailRequest(opened.folder, opened.share.fileId, response)
    return
  }
  if (rest.length > 0) {
    await sendSharedResource(opened, request, response, rest)
    return
  }
  const visitor = await accountFromRequest(context, request)
  sendOk(response, {
    document: toSharedDocument(opened.document),
    viewer: describeViewer(visitor, opened.share)
  })
}
