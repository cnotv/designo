const SHARE_PARAMETER = 'share'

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
 * Says where the page loads pictures and uploaded fonts from: the account's own files, or what
 * the view link serves.
 * @param search - The page's query string.
 * @returns The route the picture and font paths follow.
 */
export const filesRouteFor = (search: string): string => {
  const token = shareTokenFromSearch(search)
  return token ? `/api/shared/${encodeURIComponent(token)}` : '/api/files'
}
