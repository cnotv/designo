import { decodeFontBytes } from '@designo/fonts'
import type { FontBytesLoader } from '@designo/text'

/**
 * Fetches a font file from the font API's file host and makes it readable by HarfBuzz.
 * @param url - The file's address, as the font API gave it.
 * @returns The file's bytes.
 */
export const fetchFontBytes: FontBytesLoader = async (url) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load font ${url}: ${response.status}`)
  return decodeFontBytes(new Uint8Array(await response.arrayBuffer()))
}
