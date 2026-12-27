import { getChildren, type DesignDocument } from '@designo/core'
import { CODE_TARGETS, type CodeTarget } from '@designo/exporter'
import type { ExportFormat, ExportSettings, PixelSize } from './types.ts'

/**
 * Whether a format is code, which downloads the files of a component rather than one image.
 * @param format - The export format.
 * @returns True for HTML, Vue, React and JavaScript.
 */
export const isCodeFormat = (format: ExportFormat): format is CodeTarget =>
  CODE_TARGETS.some((target) => target === format)

const CODE_MEDIA_TYPES: Readonly<Record<string, string>> = {
  html: 'text/html',
  css: 'text/css',
  vue: 'text/plain',
  jsx: 'text/javascript',
  js: 'text/javascript'
}

/**
 * The media type a downloaded code file is saved with, from its extension.
 * @param path - The file's path.
 * @returns The media type, plain text for an extension it does not know.
 */
export const getCodeMediaType = (path: string): string =>
  `${CODE_MEDIA_TYPES[path.split('.').at(-1) ?? ''] ?? 'text/plain'};charset=utf-8`

export const EXPORT_SCALES: readonly number[] = [1, 2, 3]
export const MIN_EXPORT_SCALE = 1
export const MAX_EXPORT_SCALE = 3
// Browsers refuse canvases past roughly this side, so a huge page at 3x is shrunk to fit.
export const MAX_RASTER_SIDE = 8192

const FALLBACK_FILE_NAME = 'export'
const FORBIDDEN_FILE_NAME_CHARACTERS = /["*/:<>?\\|]+/g
const FIRST_PRINTABLE_CODE = 32
const LEADING_OR_TRAILING_DOTS_AND_SPACES = /^[\s.]+|[\s.]+$/g

/**
 * Turns a layer name into something every file system accepts.
 * @param name - The layer name.
 * @returns The name without path separators, reserved characters or edge dots.
 */
export const sanitizeFileName = (name: string): string => {
  const cleaned = [...name]
    .filter((character) => (character.codePointAt(0) ?? 0) >= FIRST_PRINTABLE_CODE)
    .join('')
    .replaceAll(FORBIDDEN_FILE_NAME_CHARACTERS, '-')
    .replaceAll(LEADING_OR_TRAILING_DOTS_AND_SPACES, '')
  return cleaned === '' ? FALLBACK_FILE_NAME : cleaned
}

/**
 * Keeps a pixel density inside what the export offers.
 * @param scale - The requested density.
 * @returns A whole number from the minimum to the maximum scale.
 */
export const clampExportScale = (scale: number): number =>
  Number.isFinite(scale)
    ? Math.min(MAX_EXPORT_SCALE, Math.max(MIN_EXPORT_SCALE, Math.round(scale)))
    : MIN_EXPORT_SCALE

/**
 * Names the downloaded file: the layer name (the document's, for a PDF), plus `@2x` and the like
 * for a PNG.
 * @param name - The layer name.
 * @param format - The export format.
 * @param scale - The PNG pixel density.
 * @returns The file name with its extension.
 */
export const buildExportFileName = (name: string, format: ExportFormat, scale: number): string => {
  const baseName = sanitizeFileName(name)
  if (format === 'png') return `${baseName}@${clampExportScale(scale)}x.png`
  return `${baseName}.${format}`
}

/**
 * Picks what to export: every selected layer that still exists, or the page when nothing is.
 * @param document - The document.
 * @param selection - The selected node ids.
 * @returns The node ids to export, in selection order.
 */
export const getExportTargetIds = (
  document: DesignDocument,
  selection: readonly string[]
): string[] => {
  const existing = selection.filter((nodeId) => document.nodes[nodeId] !== undefined)
  return existing.length > 0 ? existing : [document.rootId]
}

/**
 * Sizes the bitmap of a PNG, shrinking it when the scaled image would pass the canvas limit.
 * @param size - The SVG size in world units.
 * @param scale - The requested pixel density.
 * @returns The whole-pixel bitmap size, at least one pixel on each side.
 */
export const getRasterSize = (size: PixelSize, scale: number): PixelSize => {
  const requested = clampExportScale(scale)
  const longestSide = Math.max(size.width, size.height) * requested
  const fit = longestSide > MAX_RASTER_SIDE ? MAX_RASTER_SIDE / longestSide : 1
  return {
    width: Math.max(1, Math.round(size.width * requested * fit)),
    height: Math.max(1, Math.round(size.height * requested * fit))
  }
}

/**
 * Lists the frames that sit directly on pages: the artboards a whole page or file exports as
 * files of their own.
 * @param document - The document.
 * @param pageIds - The pages to take frames from.
 * @returns Each frame's id and the file name stem it is saved under, made unique within the batch.
 */
export const getFrameExportTargets = (
  document: DesignDocument,
  pageIds: readonly string[]
): { id: string; fileName: string }[] => {
  const frames = pageIds.flatMap((pageId) =>
    getChildren(document, pageId).filter((node) => node.type === 'frame')
  )
  return frames.map((frame, position) => {
    const stem = sanitizeFileName(frame.name)
    const earlier = frames
      .slice(0, position)
      .filter((other) => sanitizeFileName(other.name) === stem).length
    return { id: frame.id, fileName: earlier === 0 ? stem : `${stem} ${earlier + 1}` }
  })
}

/**
 * The pages whose frames an export of every frame covers: the page on show, or every page in the
 * all pages view, where the root holds the pages.
 * @param document - The document on show.
 * @param isAllPages - Whether the all pages view shows.
 * @returns The page ids.
 */
export const getFramePageIds = (document: DesignDocument, isAllPages: boolean): string[] =>
  isAllPages ? getChildren(document, document.rootId).map((page) => page.id) : [document.rootId]

/**
 * Lists the densities an export makes: the chosen one and any extra sizes for a PNG, smallest
 * first, each once; a single density for every other format.
 * @param settings - The export settings.
 * @returns The densities, never empty.
 */
export const getExportScales = (
  settings: Pick<ExportSettings, 'format' | 'scale' | 'extraScales'>
): number[] =>
  settings.format === 'png'
    ? [...new Set([settings.scale, ...settings.extraScales].map(clampExportScale))].toSorted(
        (first, second) => first - second
      )
    : [clampExportScale(settings.scale)]
