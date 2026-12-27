import {
  exportNodeToSvg,
  toImageLookups,
  type ImageLookups,
  type LoadedImages
} from '@designo/exporter'
import type { DesignDocument } from '@designo/core'
import type { ExportSettings, ZipEntry } from '../editing/types.ts'
import { getRasterSize } from '../editing/export.ts'
import { getExportScales } from '../editing/export.ts'
import { createZip } from '../editing/zip.ts'
import { loadPictureBlob } from '../rendering/imageCache.ts'
import { loadImage } from '../rendering/loadImage.ts'
import type { EditorStore } from '../stores/types.ts'

/**
 * Saves a blob as a download.
 * @param blob - The file's content.
 * @param fileName - The name it is saved under.
 */
export const downloadBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: fileName }).click()
  // The click starts the download synchronously; revoking right away is safe in current browsers
  // but a tick of grace keeps older ones from losing the file.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The browser could not encode the PNG'))),
      'image/png'
    )
  })

// The browser draws the SVG itself, so PNG needs no rasteriser in the bundle; the MCP server uses
// resvg for the same job in Node.
/**
 * Draws an SVG onto a canvas at a pixel density and encodes it as a PNG.
 * @param svg - The SVG text.
 * @param scale - The pixel density.
 * @returns The PNG.
 */
export const rasterizeSvg = async (svg: string, scale: number): Promise<Blob> => {
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = await loadImage(svgUrl)
    const size = getRasterSize({ width: image.naturalWidth, height: image.naturalHeight }, scale)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The browser has no 2D canvas')
    context.drawImage(image, 0, 0, size.width, size.height)
    return await canvasToBlob(canvas)
  } finally {
    URL.revokeObjectURL(svgUrl)
  }
}

/**
 * Renders an SVG as the chosen image format.
 * @param svg - The SVG text.
 * @param settings - The export settings.
 * @returns The file's content.
 */
export const renderExport = (svg: string, settings: ExportSettings): Promise<Blob> =>
  settings.format === 'svg'
    ? Promise.resolve(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    : rasterizeSvg(svg, settings.scale)

// A picture that cannot be loaded is left out, so its node draws as its fill instead of failing
// the export.
/**
 * Loads the pictures a document uses, for the exporter to embed.
 * @param exportedDocument - The document to export.
 * @returns The lookups the exporter reads pictures through.
 */
export const loadDocumentImages = async (
  exportedDocument: NonNullable<EditorStore['document']>
): Promise<ImageLookups> => {
  const assetIds = new Set(
    Object.values(exportedDocument.nodes).flatMap((node) =>
      node.imageAsset ? [node.imageAsset] : []
    )
  )
  const loaded = await Promise.all(
    [...assetIds].map(async (assetId) => {
      const blob = await loadPictureBlob(assetId)
      return blob
        ? ([
            assetId,
            { bytes: new Uint8Array(await blob.arrayBuffer()), mimeType: blob.type }
          ] as const)
        : undefined
    })
  )
  const images: LoadedImages = new Map(loaded.filter((entry) => entry !== undefined))
  return toImageLookups(images)
}

/**
 * Draws each layer in the chosen image format, at each chosen size, and packs the files into one ZIP.
 * @param exportedDocument - The document with its masters resolved.
 * @param targets - The layers and the file names to give them, without extension.
 * @param settings - The export settings: SVG or PNG, and the PNG scale.
 * @returns The ZIP.
 */
export const exportFramesZip = async (
  exportedDocument: DesignDocument,
  targets: readonly { id: string; fileName: string }[],
  settings: ExportSettings
): Promise<Blob> => {
  const { getImageHref } = await loadDocumentImages(exportedDocument)
  const isPng = settings.format === 'png'
  const jobs = targets.flatMap((target) =>
    getExportScales(settings).map((scale) => ({ target, scale }))
  )
  // One after another: each PNG is a canvas, and many at once would hold them all in memory.
  const entries = await jobs.reduce<Promise<ZipEntry[]>>(
    (previous, { target, scale }) =>
      previous.then(async (done) => {
        const svg = exportNodeToSvg(exportedDocument, target.id, { getImageHref })
        const blob = await renderExport(svg, { ...settings, scale })
        const name = isPng ? `${target.fileName}@${scale}x.png` : `${target.fileName}.svg`
        return [...done, { name, bytes: new Uint8Array(await blob.arrayBuffer()) }]
      }),
    Promise.resolve([])
  )
  return new Blob([createZip(entries)], { type: 'application/zip' })
}
