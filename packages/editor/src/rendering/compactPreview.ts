import {
  PREVIEW_MAX_SIDE,
  fitWithin,
  isSvgDataUrl,
  smallestDataUrl,
  svgTextOfDataUrl
} from '../editing/previewImage.ts'
import { loadImage } from './loadImage.ts'

const RASTER_QUALITY = 0.75

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('The browser could not read the image'))
    reader.readAsDataURL(blob)
  })

const encodeCanvas = (canvas: HTMLCanvasElement, type: string): Promise<Blob | undefined> =>
  new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ?? undefined), type, RASTER_QUALITY)
  )

// Safari cannot encode WebP and hands back a PNG instead, so JPEG stands in for it there.
const encodeLossy = async (canvas: HTMLCanvasElement): Promise<Blob | undefined> => {
  const webp = await encodeCanvas(canvas, 'image/webp')
  return webp?.type === 'image/webp' ? webp : encodeCanvas(canvas, 'image/jpeg')
}

const rasterize = async (svg: string): Promise<string | undefined> => {
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = await loadImage(svgUrl)
    if (image.naturalWidth === 0 || image.naturalHeight === 0) return undefined
    const size = fitWithin(
      { width: image.naturalWidth, height: image.naturalHeight },
      PREVIEW_MAX_SIDE
    )
    const canvas = Object.assign(document.createElement('canvas'), size)
    const context = canvas.getContext('2d')
    if (!context) return undefined
    // JPEG has no transparency; white is the page a design is shown on.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    context.drawImage(image, 0, 0, size.width, size.height)
    const blob = await encodeLossy(canvas)
    return blob ? await blobToDataUrl(blob) : undefined
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(svgUrl)
  }
}

const shrinkPreview = async (url: string): Promise<string> => {
  const svg = svgTextOfDataUrl(url)
  if (svg === undefined) return url
  const vector = await blobToDataUrl(new Blob([svg], { type: 'image/svg+xml' }))
  const raster = await rasterize(svg)
  return smallestDataUrl([url, vector, ...(raster ? [raster] : [])]) ?? url
}

// ponytail: every preview shrunk in this tab is remembered, so a chat saved after each step does
// not draw its pictures again; the tab's memory holds them until it closes.
const shrunkPreviews = new Map<string, Promise<string>>()

/**
 * The lightest form of a chat preview to save: the SVG in base64, or a WebP (JPEG where the
 * browser has no WebP encoder) at most 1024 pixels long, whichever is smaller. A picture already
 * raster is kept as it is.
 * @param url - The preview's data address.
 * @returns The data address to save.
 */
export const compactPreview = (url: string): Promise<string> => {
  if (!isSvgDataUrl(url)) return Promise.resolve(url)
  const shrunk = shrunkPreviews.get(url) ?? shrinkPreview(url)
  shrunkPreviews.set(url, shrunk)
  // A saved vector preview comes back through here, and is already as light as it gets.
  void shrunk.then((done) => shrunkPreviews.set(done, Promise.resolve(done)))
  return shrunk
}
