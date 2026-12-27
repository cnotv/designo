import type { ExportSettings, PixelSize } from './types.ts'
import { getRasterSize } from './export.ts'

const SVG_SIZE_PATTERN = /^<svg[^>]* width="([\d.]+)" height="([\d.]+)"/

/**
 * Reads the size an exported SVG is drawn at.
 * @param svg - The exported SVG text.
 * @returns The width and height in world units, or undefined when the SVG has none.
 */
export const readSvgSize = (svg: string): PixelSize | undefined => {
  const match = SVG_SIZE_PATTERN.exec(svg)
  return match ? { width: Number(match[1]), height: Number(match[2]) } : undefined
}

/**
 * Turns an exported SVG into an address an image can show.
 * @param svg - The exported SVG text.
 * @returns A data address for the SVG.
 */
export const toSvgDataAddress = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/**
 * Describes the size of the file an export makes: pixels for a PNG, world units for an SVG.
 * @param svg - The exported SVG text.
 * @param settings - The export settings.
 * @returns A label such as `400 x 300 px`, or an empty one when the size is unknown.
 */
export const describeExportSize = (
  svg: string,
  settings: Pick<ExportSettings, 'format' | 'scale'>
): string => {
  const size = readSvgSize(svg)
  if (!size) return ''
  const shown = settings.format === 'png' ? getRasterSize(size, settings.scale) : size
  return `${Math.round(shown.width)} x ${Math.round(shown.height)} px`
}
