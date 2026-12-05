import { SIGN_IN_ROUTE } from './accessGate.ts'
import {
  shareLink,
  sharedPageFromSearch,
  sharedPageLink,
  shareTokenFromSearch
} from './shareLinks.ts'

const FILE_PARAMETER = 'file'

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
