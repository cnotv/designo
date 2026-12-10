import { SIGN_IN_ROUTE } from './accessGate.ts'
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
const FILE_PATH_PATTERN = /^\/files\/([^/]+)\/?$/
export const CHAT_PATH = '/chat'
const LEGACY_CHAT_VIEW = 'chat'

/**
 * Whether a page address is the AI chat.
 * @param pathname - The page's path.
 * @returns True for `/chat`.
 */
export const isChatPath = (pathname: string): boolean => pathname.replace(/\/$/, '') === CHAT_PATH

/**
 * Reads which file a page address opens: `/files/<id>`, or the older `?file=<id>`.
 * @param pathname - The page's path.
 * @param search - The page's query string.
 * @returns The file's id, or undefined when the address shows the files list.
 */
export const fileIdFromAddress = (pathname: string, search: string): string | undefined => {
  const pathMatch = FILE_PATH_PATTERN.exec(pathname)?.[1]
  if (pathMatch) return decodeURIComponent(pathMatch)
  return new URLSearchParams(search).get(LEGACY_FILE_PARAMETER) || undefined
}

const filePath = (fileId: string): string => `${FILES_PATH}/${encodeURIComponent(fileId)}`

// The address at another path, without the query that older links put the route in.
const movedAddress = (href: string, pathname: string): URL => {
  const current = new URL(href)
  const url = new URL(`${pathname}${current.search}${current.hash}`, current.origin)
  url.searchParams.delete(LEGACY_FILE_PARAMETER)
  url.searchParams.delete(LEGACY_VIEW_PARAMETER)
  return url
}

// A link to follow later, which a failed sign-in's notice does not belong in.
const routeLink = (href: string, pathname: string): string => {
  const url = movedAddress(href, pathname)
  url.searchParams.delete('sign_in')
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
  const isRoot = url.pathname === '/'
  const pathname =
    view === LEGACY_CHAT_VIEW
      ? CHAT_PATH
      : fileId && !isListView
        ? filePath(fileId)
        : isRoot || isListView
          ? FILES_PATH
          : url.pathname
  // The rest of the query stays: the sign-in screen reads a failed sign-in from it.
  const canonical = movedAddress(href, pathname).href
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
