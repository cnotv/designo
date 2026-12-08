import { GlobalWorkerOptions, OPS, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readFontFace } from './fontFace.ts'
import { readPageDrawing } from './pageDrawing.ts'
import type { DrawingCodes } from './pageDrawing.ts'
import type { PicturePixels, RawPage, RawPdf, RawTextItem } from './types.ts'

const CODES: DrawingCodes = {
  save: OPS.save,
  restore: OPS.restore,
  transform: OPS.transform,
  paintFormXObjectBegin: OPS.paintFormXObjectBegin,
  paintFormXObjectEnd: OPS.paintFormXObjectEnd,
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

const toRgba = (image: {
  width: number
  height: number
  kind?: number
  data?: Uint8ClampedArray | Uint8Array
}): PicturePixels | undefined => {
  const { width, height, data } = image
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
  fills: readonly string[]
): Promise<RawTextItem[]> => {
  const content = await page.getTextContent()
  const pieces = content.items.flatMap((item) => ('str' in item ? [item] : []))
  // Colours are read from the drawing operators in order; when that count and the text's differ the
  // pairing would be a guess, so every piece falls back to the most used colour.
  const drawn = pieces.filter((piece) => piece.str !== '')
  const isPaired = fills.length === drawn.length
  const fallback = mostUsed(fills)
  return pieces.map((piece) => {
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
      fill: (isPaired ? fills[drawn.indexOf(piece)] : undefined) ?? fallback,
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
  return {
    width,
    height,
    texts: await textItems(page, height, drawing.textFills),
    shapes: drawing.shapes,
    pictures,
    notImported: drawing.notImported
  }
}

/**
 * Reads a PDF with pdf.js into the text, shapes and pictures of each page.
 * @param bytes - The PDF.
 * @param workerSource - Where a browser loads pdf.js's worker from; Node needs none.
 * @returns The pages and the file's metadata.
 */
export const readPdf = async (bytes: Uint8Array, workerSource?: string): Promise<RawPdf> => {
  if (workerSource) Reflect.set(GlobalWorkerOptions, 'workerSrc', workerSource)
  const pdf = await getDocument({ data: Uint8Array.from(bytes), useSystemFonts: false }).promise
  const info = (await pdf.getMetadata()).info as Record<string, string | undefined>
  const numbers = Array.from({ length: pdf.numPages }, (_unused, index) => index + 1)
  const pages = await Promise.all(
    numbers.map(async (number) => readPage(await pdf.getPage(number)))
  )
  return {
    pages,
    ...(info['Title'] ? { title: info['Title'] } : {}),
    ...(info['Author'] ? { author: info['Author'] } : {}),
    ...(info['Subject'] ? { subject: info['Subject'] } : {}),
    ...(info['Language'] ? { language: info['Language'] } : {})
  }
}
