import { filesRouteFor } from '../editing/shareLinks.ts'

/**
 * The route this page loads pictures and uploaded fonts from. Outside a browser, as in tests, it
 * is the files route.
 * @returns The route.
 */
export const filesRoute = (): string =>
  filesRouteFor(typeof window === 'undefined' ? '' : window.location.search)
