import type { IncomingMessage, ServerResponse } from 'node:http'
import { createDocument } from '@designo/core'
import type { SyncHub } from '@designo/sync/server'
import {
  createShortId,
  deleteDocument,
  fileIdSchema,
  filesPageRequestSchema,
  listDocuments,
  listVersions,
  readVersion,
  pageDocumentSummaries,
  type LibraryAccess,
  fileOperationBatchSchema,
  readDocument,
  writeDocument
} from '@designo/storage'
import { z } from 'zod'
import { handleAssetsRequest, isAssetsPath } from './assetsApi.ts'
import { handleFontsRequest, isFontsPath } from './fontsApi.ts'
import { crossSiteProblem, readValidatedBody, sendError, sendJson } from './http.ts'
import { handleLibrariesRequest, isLibrariesPath } from './librariesApi.ts'
import { handleThumbnailRequest, THUMBNAIL_SUFFIX } from './thumbnailsApi.ts'

export const FILES_ROUTE = '/api/files'
export const FOLDERS_ROUTE = '/api/folders'

const FOLDER_FILES_PATTERN = /^\/api\/folders\/([^/]+)\/files\/?$/

/**
 * Whether a path is a folder's file list, `/api/folders/<folder>/files`.
 * @param pathname - The request path, without its query.
 * @returns True when it names one folder's files.
 */
export const isFolderFilesRoute = (pathname: string): boolean => FOLDER_FILES_PATTERN.test(pathname)

/**
 * Turns a request URL into the path the files route answers: a folder's list becomes the files
 * list scoped by `folder`, anything else only loses the route's prefix.
 * @param url - The request URL, with its query.
 * @returns What follows the files route, such as `?folder=Games&page=2`.
 */
export const pathAfterFilesRoute = (url: string): string => {
  const [pathPart = '', searchPart = ''] = url.split('?')
  const segment = FOLDER_FILES_PATTERN.exec(pathPart)?.[1]
  if (segment === undefined) return url.slice(FILES_ROUTE.length)
  const search = new URLSearchParams(searchPart)
  search.set('folder', decodeURIComponent(segment))
  return `?${search}`
}

const HTTP_OK = 200
const HTTP_BAD_REQUEST = 400
const HTTP_CREATED = 201
const HTTP_FORBIDDEN = 403
const HTTP_NOT_FOUND = 404
const HTTP_METHOD_NOT_ALLOWED = 405
const HTTP_CONFLICT = 409

const OPERATIONS_SUFFIX = '/operations'
const VERSIONS_SUFFIX = '/versions'

const operationsBodySchema = z.object({ operations: fileOperationBatchSchema })
const newFileBodySchema = z.object({
  name: z.string().trim().min(1).max(200),
  // A file to copy: the new file holds all of its pages, variables, styles and libraries.
  copyOf: fileIdSchema.optional(),
  // With `copyOf`: copy that saved point of the file, as `GET <file id>/versions` lists it.
  version: z.string().max(40).optional()
})

const handleCreate = async (
  dataDirectory: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const body = await readValidatedBody(request, response, newFileBodySchema)
  if (!body) return
  const fileId = createShortId('file')
  const source = body.copyOf
    ? await (
        body.version
          ? readVersion(dataDirectory, body.copyOf, body.version)
          : readDocument(dataDirectory, body.copyOf)
      ).catch(() => undefined)
    : undefined
  if (body.copyOf && !source) {
    sendError(response, HTTP_NOT_FOUND, 'The file to copy does not exist')
    return
  }
  const pageId = source?.rootId ?? createShortId('page')
  await writeDocument(
    dataDirectory,
    source ? { ...source, id: fileId, name: body.name } : createDocument(fileId, body.name, pageId)
  )
  sendJson(response, HTTP_CREATED, { fileId, pageId })
}

/** Applies a batch to a file: through its live room when it is open, else to the file itself. */
export type ApplyBatch = SyncHub['applyOperations']

const handleOperationsPost = async (
  dataDirectory: string,
  target: { fileId: string; applyBatch: ApplyBatch },
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const body = await readValidatedBody(request, response, operationsBodySchema)
  if (!body) return
  const applied = await target
    .applyBatch(dataDirectory, target.fileId, body.operations, createShortId)
    .catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))))
  if (applied instanceof Error) {
    const missing = 'code' in applied && applied.code === 'ENOENT'
    sendError(
      response,
      missing ? HTTP_NOT_FOUND : HTTP_CONFLICT,
      missing ? 'Unknown file' : applied.message
    )
    return
  }
  sendJson(response, HTTP_OK, applied)
}

const handleDelete = async (
  dataDirectory: string,
  fileId: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const crossSite = crossSiteProblem(request)
  if (crossSite) {
    sendError(response, HTTP_FORBIDDEN, crossSite)
    return
  }
  const failure = await deleteDocument(dataDirectory, fileId).then(
    () => undefined,
    () => true
  )
  if (failure) sendError(response, HTTP_NOT_FOUND, 'Unknown file')
  else sendJson(response, HTTP_OK, { deleted: fileId })
}

// With no query the whole list, as agents and older editors ask; with one, a page of it.
const handleList = async (
  dataDirectory: string,
  search: URLSearchParams,
  response: ServerResponse
): Promise<void> => {
  const summaries = await listDocuments(dataDirectory)
  if (search.size === 0) {
    sendJson(response, HTTP_OK, summaries)
    return
  }
  const request = filesPageRequestSchema.safeParse(Object.fromEntries(search))
  if (request.success) sendJson(response, HTTP_OK, pageDocumentSummaries(summaries, request.data))
  else sendError(response, HTTP_BAD_REQUEST, 'Invalid page request')
}

const handleRead = async (
  dataDirectory: string,
  target: FileRequestTarget,
  response: ServerResponse
): Promise<void> => {
  const { fileId } = target
  if (fileId === '') {
    await handleList(dataDirectory, target.search, response)
    return
  }
  try {
    sendJson(response, HTTP_OK, await readDocument(dataDirectory, fileId))
  } catch {
    sendError(response, HTTP_NOT_FOUND, 'Unknown file')
  }
}

type FileRequestTarget = {
  fileId: string
  subpath: 'operations' | 'thumbnail' | 'versions' | undefined
  search: URLSearchParams
  applyBatch: ApplyBatch
}

type FileRequestHandler = (
  dataDirectory: string,
  target: FileRequestTarget,
  request: IncomingMessage,
  response: ServerResponse
) => Promise<void>

const readFile: FileRequestHandler = (dataDirectory, target, _request, response) =>
  handleRead(dataDirectory, target, response)

// Keyed by what the path names, then the method; anything else is refused with 405.
const fileRequestHandlers: Record<
  'list' | 'file' | 'operations' | 'thumbnail' | 'versions',
  Record<string, FileRequestHandler>
> = {
  list: {
    GET: readFile,
    POST: (dataDirectory, _target, request, response) =>
      handleCreate(dataDirectory, request, response)
  },
  file: {
    GET: readFile,
    DELETE: (dataDirectory, target, request, response) =>
      handleDelete(dataDirectory, target.fileId, request, response)
  },
  operations: { POST: handleOperationsPost },
  thumbnail: {
    GET: (dataDirectory, target, _request, response) =>
      handleThumbnailRequest(dataDirectory, target.fileId, response)
  },
  versions: {
    GET: async (dataDirectory, target, _request, response) =>
      sendJson(response, HTTP_OK, await listVersions(dataDirectory, target.fileId))
  }
}

const routeFileRequest = async (
  dataDirectory: string,
  target: FileRequestTarget,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> => {
  const { fileId, subpath } = target
  const pathKind = subpath ?? (fileId === '' ? 'list' : 'file')
  const handler = fileRequestHandlers[pathKind][request.method ?? '']
  if (handler) await handler(dataDirectory, target, request, response)
  else sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
}

/**
 * Answers a request under the files route, and a folder's list at `/api/folders/<folder>/files`,
 * where `-` is the files in no folder. GET lists files or reads one; POST to the route itself
 * creates an empty file with one page; DELETE removes one; GET with `page`, `pageSize`, `sort` or
 * `query` answers one page of the list; GET `<file id>/thumbnail` a PNG of its first page; POST to
 * `<file id>/operations` applies a batch of operations to that file; GET `<file id>/versions` lists its
 * saved points; `assets` stores and serves
 * pictures, `fonts` the account's uploaded fonts, and `libraries` the components of other files.
 * @param dataDirectory - Where Designo files live.
 * @param request - The incoming request.
 * @param response - Where the JSON answer goes.
 * @param pathAfterRoute - The request path with the files route already removed.
 * @param server - What the server brings to the request.
 * @param server.applyBatch - How a batch of operations reaches the file: the sync hub's, so the
 *   people who have the file open see it at once.
 * @param server.listOwners - The other accounts whose shared libraries may be read; left out when
 *   the server has one account.
 * @returns Resolves once the answer is sent.
 */
export const handleFilesRequest = async (
  dataDirectory: string,
  request: IncomingMessage,
  response: ServerResponse,
  pathAfterRoute: string,
  server: { applyBatch: ApplyBatch; listOwners?: LibraryAccess['listOwners'] }
): Promise<void> => {
  const { applyBatch, listOwners } = server
  const [pathPart = '', searchPart = ''] = pathAfterRoute.split('?')
  const path = pathPart.replace(/^\/+/, '')
  // `assets` is the picture store's path, so a file cannot be reached under that name.
  if (isAssetsPath(path)) {
    await handleAssetsRequest(dataDirectory, request, response, path)
    return
  }
  // Likewise `fonts` is the font store's.
  if (isFontsPath(path)) {
    await handleFontsRequest(dataDirectory, request, response, path)
    return
  }
  // And `libraries` copies components from other files.
  if (isLibrariesPath(path)) {
    await handleLibrariesRequest({ dataDirectory, listOwners }, request, response, path)
    return
  }
  const subpaths = {
    operations: OPERATIONS_SUFFIX,
    thumbnail: THUMBNAIL_SUFFIX,
    versions: VERSIONS_SUFFIX
  } as const
  const subpath = (['operations', 'thumbnail', 'versions'] as const).find((kind) =>
    path.endsWith(subpaths[kind])
  )
  const fileId = subpath ? path.slice(0, -subpaths[subpath].length) : path
  if (fileId !== '' && !fileIdSchema.safeParse(fileId).success) {
    sendError(response, HTTP_NOT_FOUND, 'Unknown file')
    return
  }
  const search = new URLSearchParams(searchPart)
  await routeFileRequest(dataDirectory, { fileId, subpath, search, applyBatch }, request, response)
}
