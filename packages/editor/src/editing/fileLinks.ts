import { SIGN_IN_ROUTE } from './accessGate.ts'
import {
  shareLink,
  sharedPageFromSearch,
  sharedPageLink,
  shareTokenFromSearch
} from './shareLinks.ts'

const FILE_PARAMETER = 'file'
const VIEW_PARAMETER = 'view'
const FILES_VIEW = 'files'

/**
 * Reads which file a page address asks for.
 * @param search - The page's query string.
 * @returns The file's id, or undefined when the address names none.
 */
export const fileIdFromSearch = (search: string): string | undefined =>
  new URLSearchParams(search).get(FILE_PARAMETER) || undefined

/**
 * Builds the address that opens a file. It is a query parameter, so any host serving the editor's
 * one page can answer it without rewrite rules.
 * @param href - The page's current address.
 * @param fileId - The file to open.
 * @returns The full link.
 */
export const fileLink = (href: string, fileId: string): string => {
  const url = new URL(href)
  url.searchParams.set(FILE_PARAMETER, fileId)
  url.searchParams.delete('sign_in')
  return url.href
}

/**
 * Builds the sign-in address, which brings a visitor who followed a file link back to that file.
 * @param search - The page's query string.
 * @returns The sign-in route, with the place to return to when there is a file to return to.
 */
export const signInLink = (search: string): string => {
  const fileId = fileIdFromSearch(search)
  const token = shareTokenFromSearch(search)
  if (!fileId && !token) return SIGN_IN_ROUTE
  const pageId = sharedPageFromSearch(search)
  const sharedLink = token ? shareLink('https://return.invalid/', token) : ''
  const returnPath = token
    ? (pageId ? sharedPageLink(sharedLink, pageId) : sharedLink).slice(
        'https://return.invalid'.length
      )
    : `/?${new URLSearchParams({ [FILE_PARAMETER]: fileId ?? '' })}`
  return `${SIGN_IN_ROUTE}?${new URLSearchParams({ return_to: returnPath })}`
}

/**
 * Whether a page address shows the files view rather than the editor.
 * @param search - The page's query string.
 * @returns True for `?view=files`.
 */
export const isFilesViewSearch = (search: string): boolean =>
  new URLSearchParams(search).get(VIEW_PARAMETER) === FILES_VIEW

/**
 * Builds the address of the files view, or of the editor when it closes, keeping the open file.
 * @param href - The page's current address.
 * @param isOpen - Whether the files view shows.
 * @returns The full link.
 */
export const filesViewLink = (href: string, isOpen: boolean): string => {
  const url = new URL(href)
  if (isOpen) url.searchParams.set(VIEW_PARAMETER, FILES_VIEW)
  else url.searchParams.delete(VIEW_PARAMETER)
  return url.href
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
