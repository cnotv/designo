import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFontDescription } from '@designo/fonts'
import {
  fetchLibraryComponent,
  getLibraryStatuses,
  libraryLinkSchema,
  librarySourceSchema,
  listLibraryFiles,
  nodeIdSchema,
  type LibraryAccess
} from '@designo/storage'
import { z } from 'zod'
import { readValidatedBody, sendError, sendJson } from './http.ts'

const HTTP_OK = 200
const HTTP_NOT_FOUND = 404
const HTTP_METHOD_NOT_ALLOWED = 405

const LIBRARIES_PATH = 'libraries'

const statusBodySchema = z.object({ links: z.record(nodeIdSchema, libraryLinkSchema) })

type LibraryRoute = (
  access: LibraryAccess,
  request: IncomingMessage,
  response: ServerResponse
) => Promise<void>

const listRoute: LibraryRoute = async (access, _request, response) => {
  sendJson(response, HTTP_OK, await listLibraryFiles(access))
}

// A POST, though it reads: it also brings the component's pictures and fonts into this folder.
const componentRoute: LibraryRoute = async (access, request, response) => {
  const source = await readValidatedBody(request, response, librarySourceSchema)
  if (!source) return
  const reading = {
    ...access,
    readFontFamily: (bytes: Uint8Array) => readFontDescription(bytes).family
  }
  const component = await fetchLibraryComponent(reading, source).catch(() => undefined)
  if (component) sendJson(response, HTTP_OK, component)
  else sendError(response, HTTP_NOT_FOUND, 'That component is not available')
}

const statusRoute: LibraryRoute = async (access, request, response) => {
  const body = await readValidatedBody(request, response, statusBodySchema)
  if (!body) return
  sendJson(response, HTTP_OK, await getLibraryStatuses(access, body.links))
}

const libraryRoutes: Readonly<Record<string, Readonly<Record<string, LibraryRoute>>>> = {
  [LIBRARIES_PATH]: { GET: listRoute },
  [`${LIBRARIES_PATH}/component`]: { POST: componentRoute },
  [`${LIBRARIES_PATH}/status`]: { POST: statusRoute }
}

/**
 * Whether a path under the files route belongs to the libraries.
 * @param path - The path after the files route, without a leading slash.
 * @returns True for `libraries` and anything under it.
 */
export const isLibrariesPath = (path: string): boolean =>
  path === LIBRARIES_PATH || path.startsWith(`${LIBRARIES_PATH}/`)

/**
 * Answers a libraries request. GET `libraries` lists the files components can be copied from; POST
 * `libraries/component` with a source reads one to copy, bringing its pictures and fonts along; POST
 * `libraries/status` with a file's links says which have an update or have lost their source.
 * @param access - The folder of whoever asks, and the accounts that may be read.
 * @param request - The incoming request.
 * @param response - Where the answer goes.
 * @param path - The path after the files route.
 * @returns Resolves once the answer is sent.
 */
export const handleLibrariesRequest = async (
  access: LibraryAccess,
  request: IncomingMessage,
  response: ServerResponse,
  path: string
): Promise<void> => {
  const methods = libraryRoutes[path]
  if (!methods) {
    sendError(response, HTTP_NOT_FOUND, 'Unknown path')
    return
  }
  const route = methods[request.method ?? '']
  if (route) await route(access, request, response)
  else sendError(response, HTTP_METHOD_NOT_ALLOWED, 'Method not allowed')
}
