const FILE_PATTERN = /^files\/([^/]+)\/?$/
const CHAT_PATTERN = /^chat\/?$/

/**
 * GitHub Pages knows only the demo's first page and answers every other address in it with the
 * "not found" page. The editor still reads its older addresses, which name the place in the query,
 * so those bring a visitor to the right file.
 * @param pathname - The path that was not found.
 * @param search - Its query string.
 * @param demoPath - The demo's own path, with its last slash.
 * @returns Where to go, or undefined when the address is not in the demo.
 */
export const demoAddressFor = (
  pathname: string,
  search: string,
  demoPath: string
): string | undefined => {
  if (!pathname.startsWith(demoPath) || pathname === demoPath) return undefined
  const route = pathname.slice(demoPath.length)
  const fileId = FILE_PATTERN.exec(route)?.[1]
  const place: Record<string, string> = fileId
    ? { file: decodeURIComponent(fileId) }
    : CHAT_PATTERN.test(route)
      ? { view: 'chat' }
      : {}
  const query = new URLSearchParams([
    ...Object.entries(place),
    ...new URLSearchParams(search).entries()
  ]).toString()
  return query ? `${demoPath}?${query}` : demoPath
}
