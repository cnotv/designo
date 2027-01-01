import { SIGN_IN_ROUTE } from './accessGate.ts'
import type { PageView } from './types.ts'
import {
  shareLink,
  sharedPageFromSearch,
  sharedPageLink,
  shareTokenFromSearch
} from './shareLinks.ts'

// Older links named the file and the files view in the query; they still open the right place.
const LEGACY_FILE_PARAMETER = 'file'
const LEGACY_VIEW_PARAMETER = 'view'
const FILES_PATH = '/files'
const FOLDER_PATH_PATTERN = /^\/folders\/([^/]+)\/?$/
const FOLDERS_PATH = '/folders'
const FILE_PATH_PATTERN = /^\/files\/([^/]+)\/?$/
export const CHAT_PATH = '/chat'
const LEGACY_CHAT_VIEW = 'chat'

// The folder the editor is served from, without its last slash: the demo is at `/designo/demo/`.
const basePath = (): string => import.meta.env.BASE_URL.replace(/\/$/, '')

const routeOfPath = (pathname: string): string => {
  const base = basePath()
  if (pathname === base) return '/'
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname
}

/**
 * Whether a page address is the AI chat.
 * @param pathname - The page's path.
 * @returns True for `/chat`.
 */
export const isChatPath = (pathname: string): boolean =>
  routeOfPath(pathname).replace(/\/$/, '') === CHAT_PATH

const CHAT_PARAMETER = 'chat'

/**
 * Reads which conversation a chat address names.
 * @param search - The page's query string.
 * @returns The conversation's id, or undefined when it names none.
 */
export const chatIdFromSearch = (search: string): string | undefined =>
  new URLSearchParams(search).get(CHAT_PARAMETER) ?? undefined

/**
 * The address of the AI chat, on one conversation when one is given.
 * @param href - Any address of the page.
 * @param chatId - The conversation to show.
 * @returns `/chat`, or `/chat?chat=<id>`.
 */
export const chatLink = (href: string, chatId?: string): string => {
  const url = new URL(`${basePath()}${CHAT_PATH}`, href)
  if (chatId) url.searchParams.set(CHAT_PARAMETER, chatId)
  return url.href
}

/**
 * Reads which file a page address opens: `/files/<id>`, or the older `?file=<id>`.
 * @param pathname - The page's path.
 * @param search - The page's query string.
 * @returns The file's id, or undefined when the address shows the files list.
 */
export const fileIdFromAddress = (pathname: string, search: string): string | undefined => {
  const pathMatch = FILE_PATH_PATTERN.exec(routeOfPath(pathname))?.[1]
  if (pathMatch) return decodeURIComponent(pathMatch)
  return new URLSearchParams(search).get(LEGACY_FILE_PARAMETER) || undefined
}

/**
 * Reads which folder a page address shows: `/folders/<folder>`, where `-` is the files in no folder.
 * @param pathname - The page's path.
 * @returns The folder's address segment, decoded, or undefined when the address is no folder's.
 */
export const folderSegmentFromAddress = (pathname: string): string | undefined => {
  const match = FOLDER_PATH_PATTERN.exec(routeOfPath(pathname))?.[1]
  return match === undefined ? undefined : decodeURIComponent(match)
}

const filePath = (fileId: string): string => `${FILES_PATH}/${encodeURIComponent(fileId)}`

// The address of another route, without the query that older links put the route in.
const movedAddress = (href: string, route: string): URL => {
  const current = new URL(href)
  const url = new URL(`${basePath()}${route}${current.search}${current.hash}`, current.origin)
  url.searchParams.delete(LEGACY_FILE_PARAMETER)
  url.searchParams.delete(LEGACY_VIEW_PARAMETER)
  return url
}

const PAGE_PARAMETER = 'page'
const ALL_PAGES_VALUE = 'all'

// A link to follow later, which a failed sign-in's notice, the page of the file left and the
// chat left do not belong in.
const routeLink = (href: string, route: string): string => {
  const url = movedAddress(href, route)
  url.searchParams.delete('sign_in')
  url.searchParams.delete(PAGE_PARAMETER)
  url.searchParams.delete(CHAT_PARAMETER)
  return url.href
}

/**
 * Builds the address that opens a file.
 * @param href - The page's current address.
 * @param fileId - The file to open.
 * @returns The full link, `/files/<id>`.
 */
export const fileLink = (href: string, fileId: string): string => routeLink(href, filePath(fileId))

/**
 * Builds the address of one folder's files.
 * @param href - The page's current address.
 * @param segment - The folder's address segment, from `folderSegment`.
 * @returns The full link, `/folders/<folder>`.
 */
export const folderLink = (href: string, segment: string): string =>
  routeLink(href, `${FOLDERS_PATH}/${encodeURIComponent(segment)}`)

/**
 * Builds the address of the files list.
 * @param href - The page's current address.
 * @returns The full link, `/files`.
 */
export const filesListLink = (href: string): string => routeLink(href, FILES_PATH)

/**
 * The address a page should show: an older query link, or the bare root, becomes its path.
 * @param href - The page's current address.
 * @returns The address to replace it with, or undefined when it is already right.
 */
export const canonicalAddress = (href: string): string | undefined => {
  const url = new URL(href)
  // A view link lives at the root and is not part of the files' routes.
  if (shareTokenFromSearch(url.search)) return undefined
  const fileId = fileIdFromAddress(url.pathname, url.search)
  const view = url.searchParams.get(LEGACY_VIEW_PARAMETER)
  const isListView = view === 'files'
  const currentRoute = routeOfPath(url.pathname)
  const isRoot = currentRoute === '/'
  const route =
    view === LEGACY_CHAT_VIEW
      ? CHAT_PATH
      : fileId && !isListView
        ? filePath(fileId)
        : isRoot || isListView
          ? FILES_PATH
          : currentRoute
  // The rest of the query stays: the sign-in screen reads a failed sign-in from it.
  const canonical = movedAddress(href, route).href
  return canonical === url.href ? undefined : canonical
}

/**
 * Builds the sign-in address, which brings a visitor who followed a file link back to that file.
 * @param pathname - The page's path.
 * @param search - The page's query string.
 * @returns The sign-in route, with the place to return to when there is a file to return to.
 */
export const signInLink = (pathname: string, search: string): string => {
  const fileId = fileIdFromAddress(pathname, search)
  const token = shareTokenFromSearch(search)
  const folderSegment = folderSegmentFromAddress(pathname)
  if (folderSegment !== undefined)
    return `${SIGN_IN_ROUTE}?${new URLSearchParams({ return_to: `${FOLDERS_PATH}/${encodeURIComponent(folderSegment)}` })}`
  if (isChatPath(pathname))
    return `${SIGN_IN_ROUTE}?${new URLSearchParams({ return_to: CHAT_PATH })}`
  if (!fileId && !token) return SIGN_IN_ROUTE
  const pageId = sharedPageFromSearch(search)
  const sharedLink = token ? shareLink('https://return.invalid/', token) : ''
  const returnPath = token
    ? (pageId ? sharedPageLink(sharedLink, pageId) : sharedLink).slice(
        'https://return.invalid'.length
      )
    : filePath(fileId ?? '')
  return `${SIGN_IN_ROUTE}?${new URLSearchParams({ return_to: returnPath })}`
}

/**
 * The address of a file's thumbnail. The save time is in it, so a browser keeps a picture until
 * the file changes and then asks for the new one.
 * @param summary - The file.
 * @param summary.id - Its id.
 * @param summary.updatedAt - When it was last saved.
 * @returns The path of the PNG.
 */
export const thumbnailPath = (summary: { id: string; updatedAt: number }): string =>
  `/api/files/${encodeURIComponent(summary.id)}/thumbnail?v=${summary.updatedAt}`

/**
 * Reads what of a file the address shows: `?page=all` for every page, `?page=<id>` for one.
 * @param search - The page's query string.
 * @returns The view, or undefined when the address names none.
 */
export const pageViewFromSearch = (search: string): PageView | undefined => {
  const value = new URLSearchParams(search).get(PAGE_PARAMETER)
  if (!value) return undefined
  return value === ALL_PAGES_VALUE ? { kind: 'all' } : { kind: 'page', pageId: value }
}

/**
 * Names a view of the file in the address, so a copied link opens on it.
 * @param href - The page's current address.
 * @param view - What the editor shows.
 * @returns The full link.
 */
export const pageViewLink = (href: string, view: PageView): string => {
  const url = new URL(href)
  url.searchParams.set(PAGE_PARAMETER, view.kind === 'all' ? ALL_PAGES_VALUE : view.pageId)
  return url.href
}
