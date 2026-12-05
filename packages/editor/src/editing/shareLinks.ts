const SHARE_PARAMETER = 'share'
const PAGE_PARAMETER = 'page'

/** The token the static demo answers with a bundled sample, having no server to share from. */
export const SAMPLE_SHARE_TOKEN = 'sample'

/**
 * Reads which view link a page address carries.
 * @param search - The page's query string.
 * @returns The token, or undefined when the address is not a view link.
 */
export const shareTokenFromSearch = (search: string): string | undefined =>
  new URLSearchParams(search).get(SHARE_PARAMETER) || undefined

/**
 * Builds the address someone without an account opens to look at a file.
 * @param href - The page's current address.
 * @param token - The file's share token.
 * @returns The full link.
 */
export const shareLink = (href: string, token: string): string =>
  `${new URL('.', href).href}?${new URLSearchParams({ [SHARE_PARAMETER]: token })}`

/**
 * Reads which page a view link asks to open on.
 * @param search - The page's query string.
 * @returns The page's id, or undefined when the address names none.
 */
export const sharedPageFromSearch = (search: string): string | undefined =>
  new URLSearchParams(search).get(PAGE_PARAMETER) || undefined

/**
 * Names a page in a view link's address, so the copied address opens on it.
 * @param href - The view link's address.
 * @param pageId - The page to name.
 * @returns The full link.
 */
export const sharedPageLink = (href: string, pageId: string): string => {
  const url = new URL(href)
  url.searchParams.set(PAGE_PARAMETER, pageId)
  return url.href
}

/**
 * Says where the page loads pictures and uploaded fonts from: the account's own files, or what
 * the view link serves.
 * @param search - The page's query string.
 * @returns The route the picture and font paths follow.
 */
export const filesRouteFor = (search: string): string => {
  const token = shareTokenFromSearch(search)
  return token ? `/api/shared/${encodeURIComponent(token)}` : '/api/files'
}
