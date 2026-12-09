import { GlobalWorkerOptions, OPS, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readFontFace } from './fontFace.ts'
import { chooseChunk } from './importLimits.ts'
import type { ImportLimits } from './importLimits.ts'
import { readPageDrawing } from './pageDrawing.ts'
import type { DrawingCodes, TextDraw } from './pageDrawing.ts'
import { withoutTextOutlines } from './outlinedText.ts'
import { pairTextFills } from './pairTextFills.ts'
import type { PicturePixels, RawPage, RawPdf, RawTextItem } from './types.ts'

const CODES: DrawingCodes = {
  save: OPS.save,
  restore: OPS.restore,
  transform: OPS.transform,
  paintFormXObjectBegin: OPS.paintFormXObjectBegin,
  paintFormXObjectEnd: OPS.paintFormXObjectEnd,
  beginGroup: OPS.beginGroup,
  endGroup: OPS.endGroup,
  setGState: OPS.setGState,
  setFillRGBColor: OPS.setFillRGBColor,
  setStrokeRGBColor: OPS.setStrokeRGBColor,
  setLineWidth: OPS.setLineWidth,
  constructPath: OPS.constructPath,
  fill: [
    OPS.fill,
    OPS.eoFill,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke
  ],
  stroke: [
    OPS.stroke,
    OPS.closeStroke,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke
  ],
  image: [OPS.paintImageXObject],
  showText: [
    OPS.showText,
    OPS.showSpacedText,
    OPS.nextLineShowText,
    OPS.nextLineSetSpacingShowText
  ],
  clip: [OPS.clip, OPS.eoClip],
  unsupported: new Map([
    [OPS.shadingFill, 'gradients'],
    [OPS.paintImageMaskXObject, 'image masks'],
    [OPS.paintInlineImageXObject, 'inline pictures']
  ])
}

const RGB_24BPP = 2
const ROTATION_TOLERANCE = 0.01
const RGBA_32BPP = 3

// A browser's pdf.js hands a decoded picture over as a bitmap rather than as bytes.
const readBitmap = (bitmap: ImageBitmap): PicturePixels | undefined => {
  if (typeof OffscreenCanvas === 'undefined') return undefined
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
  context?.drawImage(bitmap, 0, 0)
  const pixels = context?.getImageData(0, 0, bitmap.width, bitmap.height)
  return pixels
    ? { width: pixels.width, height: pixels.height, rgba: Uint8ClampedArray.from(pixels.data) }
    : undefined
}

const toRgba = (image: {
  width: number
  height: number
  kind?: number
  data?: Uint8ClampedArray | Uint8Array
  bitmap?: ImageBitmap
}): PicturePixels | undefined => {
  const { width, height, data } = image
  if (image.bitmap) return readBitmap(image.bitmap)
  if (!data) return undefined
  const pixelCount = width * height
  if (image.kind === RGBA_32BPP && data.length === pixelCount * 4)
    return { width, height, rgba: Uint8ClampedArray.from(data) }
  if (image.kind === RGB_24BPP && data.length === pixelCount * 3) {
    const rgba = new Uint8ClampedArray(pixelCount * 4)
    Array.from({ length: pixelCount }).forEach((_unused, pixel) => {
      rgba.set(
        [data[pixel * 3] ?? 0, data[pixel * 3 + 1] ?? 0, data[pixel * 3 + 2] ?? 0, 255],
        pixel * 4
      )
    })
    return { width, height, rgba }
  }
  return undefined
}

const readPictureObject = async (
  page: PDFPageProxy,
  objectId: string
): Promise<PicturePixels | undefined> => {
  try {
    return toRgba(page.objs.get(objectId))
  } catch {
    return undefined
  }
}

const readFontName = (page: PDFPageProxy, fontKey: string): string => {
  try {
    return String(page.commonObjs.get(fontKey)?.name ?? '')
  } catch {
    return ''
  }
}

const mostUsed = (values: readonly string[]): string =>
  [...values].sort(
    (first, second) =>
      values.filter((value) => value === second).length -
      values.filter((value) => value === first).length
  )[0] ?? '#000000'

const textItems = async (
  page: PDFPageProxy,
  height: number,
  draws: readonly TextDraw[]
): Promise<RawTextItem[]> => {
  const content = await page.getTextContent()
  const pieces = content.items.flatMap((item) => ('str' in item ? [item] : []))
  // A piece takes the colour its characters were drawn in; when the two cannot be lined up every
  // piece falls back to the most used colour.
  const paired = pairTextFills(
    draws,
    pieces.map((piece) => piece.str)
  )
  const fallback = mostUsed(draws.map((draw) => draw.fill))
  return pieces.map((piece, index) => {
    const [a = 1, b = 0, , , x = 0, y = 0] = piece.transform
    return {
      text: piece.str,
      x,
      baselineY: height - y,
      width: piece.width,
      fontSize: Math.hypot(a, b),
      fontKey: piece.fontName,
      ...readFontFace(
        readFontName(page, piece.fontName),
        content.styles[piece.fontName]?.fontFamily ?? 'sans-serif'
      ),
      fill: paired?.[index] ?? fallback,
      isRotated: Math.abs(b) > ROTATION_TOLERANCE * Math.abs(a)
    }
  })
}

const readPage = async (page: PDFPageProxy): Promise<RawPage> => {
  const { width, height } = page.getViewport({ scale: 1 })
  const drawing = readPageDrawing(await page.getOperatorList(), CODES, { width, height })
  const pictures = await Promise.all(
    drawing.pictures.map(async ({ objectId, ...box }) => ({
      ...box,
      pixels: await readPictureObject(page, objectId)
    }))
  )
  const texts = await textItems(page, height, drawing.textDraws)
  return {
    width,
    height,
    texts,
    shapes: withoutTextOutlines(drawing.shapes, texts),
    pictures,
    notImported: drawing.notImported
  }
}

/** Which pages to read, and what one import may take. */
export interface ReadPdfOptions {
  workerSource?: string
  limits: ImportLimits
  firstPage?: number
  lastPage?: number
}

/**
 * Reads a PDF with pdf.js into the text, shapes and pictures of a chunk of its pages, one page at a
 * time so memory stays bounded.
 * @param bytes - The PDF.
 * @param options - The worker, the limits, and optionally the range of pages asked for.
 * @returns The chunk's pages, where it sits in the file, and the file's metadata.
 */
export const readPdf = async (bytes: Uint8Array, options: ReadPdfOptions): Promise<RawPdf> => {
  if (options.workerSource) Reflect.set(GlobalWorkerOptions, 'workerSrc', options.workerSource)
  const pdf = await getDocument({
    data: Uint8Array.from(bytes),
    useSystemFonts: false,
    // Without it the font objects carry no name, and every face reads as regular sans serif.
    fontExtraProperties: true
  }).promise
  const info = (await pdf.getMetadata()).info as Record<string, string | undefined>
  const chunk = chooseChunk(options, pdf.numPages, options.limits)
  const numbers = Array.from(
    { length: chunk.lastPage - chunk.firstPage + 1 },
    (_unused, index) => chunk.firstPage + index
  )
  const pages = await numbers.reduce<Promise<RawPage[]>>(
    async (done, number) => [...(await done), await readPage(await pdf.getPage(number))],
    Promise.resolve([])
  )
  return {
    pages,
    ...chunk,
    totalPages: pdf.numPages,
    ...(info['Title'] ? { title: info['Title'] } : {}),
    ...(info['Author'] ? { author: info['Author'] } : {}),
    ...(info['Subject'] ? { subject: info['Subject'] } : {}),
    ...(info['Language'] ? { language: info['Language'] } : {})
  }
}
