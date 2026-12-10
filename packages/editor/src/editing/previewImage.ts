import type { PixelSize } from './types.ts'

/** The longest side of a chat preview once it is a raster image, enough to read it full screen. */
export const PREVIEW_MAX_SIDE = 1024

/**
 * The size a picture is drawn at so its longer side fits the limit; it is never enlarged.
 * @param size - The picture's own size.
 * @param maxSide - The most pixels either side may have.
 * @returns The size to draw it at, at least one pixel each way.
 */
export const fitWithin = (size: PixelSize, maxSide: number): PixelSize => {
  const scale = Math.min(1, maxSide / Math.max(size.width, size.height, 1))
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale))
  }
}

/**
 * An SVG as a data address, escaping only what a data address must: `%`, `#` and line breaks.
 * Percent-encoding everything doubles the SVG, and base64 hides its repeats from gzip.
 * @param svg - The SVG text.
 * @returns The data address.
 */
export const lightSvgDataUrl = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${svg.replaceAll(/[\n\r#%]/g, (character) => encodeURIComponent(character))}`

/**
 * Whether a data address holds an SVG, the only kind a preview is shrunk from.
 * @param url - The data address.
 * @returns True for an SVG.
 */
export const isSvgDataUrl = (url: string): boolean => url.startsWith('data:image/svg+xml')

/**
 * The SVG text of a data address, written either percent-encoded or in base64.
 * @param url - An SVG data address.
 * @returns The SVG, or undefined when the address cannot be read.
 */
export const svgTextOfDataUrl = (url: string): string | undefined => {
  const comma = url.indexOf(',')
  const header = url.slice(0, comma)
  const body = url.slice(comma + 1)
  try {
    return header.endsWith(';base64')
      ? new TextDecoder().decode(
          Uint8Array.from(atob(body), (character) => character.charCodeAt(0))
        )
      : decodeURIComponent(body)
  } catch {
    return undefined
  }
}

/**
 * The lightest of several forms of one picture, as saved text.
 * @param urls - Data addresses of the same picture.
 * @returns The shortest one, or undefined when there is none.
 */
export const smallestDataUrl = (urls: readonly string[]): string | undefined =>
  urls.reduce<string | undefined>(
    (smallest, url) => (smallest === undefined || url.length < smallest.length ? url : smallest),
    undefined
  )
