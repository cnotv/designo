import type { DesignOperation } from '@designo/core'
import { buildImportOperations } from './buildImportOperations.ts'
import { describeFileTooLarge, getImportLimits } from './importLimits.ts'
import { readPdf } from './readPdf.ts'
import type { PdfImportReport, PicturePixels } from './types.ts'

/** What the import needs from its caller: ids, a page to reuse, and somewhere to keep pictures. */
export interface ImportPdfOptions {
  generateId: (prefix: string) => string
  /** An empty design page that takes the first PDF page, so a new file does not keep a blank one. */
  reusePageId?: string
  /** Stores a picture and returns the id of the asset. */
  storePicture: (pixels: PicturePixels) => Promise<string>
  /** Where a browser loads pdf.js's worker from; Node needs none. */
  workerSource?: string
  /** The family names the font API serves; with them a PDF's fonts are matched, and the report lists those not found. */
  availableFamilies?: readonly string[]
  /** Memory the import may count on, as the host reports it; it sets the file and chunk limits. */
  freeMemoryBytes: number
  /** The first page to read, counted from 1; the rest of the PDF follows up to the chunk limit. */
  firstPage?: number
  /** The last page to read; a range larger than the chunk limit is cut, and the report says where to go on. */
  lastPage?: number
}

// Only pdf.js's own file errors mean a damaged or protected file; anything else is a page the
// reader could not handle, and saying "damaged" about it sends the user the wrong way.
const FILE_ERROR_NAMES = [
  'InvalidPDFException',
  'PasswordException',
  'FormatError',
  'MissingPDFException'
]

const describeReadFailure = (cause: unknown): string => {
  const name = cause instanceof Error ? cause.name : ''
  if (FILE_ERROR_NAMES.includes(name) || !(cause instanceof Error))
    return 'The file could not be read as a PDF; it may be damaged or protected.'
  return `The PDF opened but a page could not be imported: ${cause.message}`
}

/**
 * Reads a PDF and makes the operations that rebuild it as design pages, each with a frame holding its text, shapes, paths and pictures.
 * A big PDF comes in chunks: one import takes as many pages as free memory allows, and the report
 * names the page to continue from. A file too large for the memory is refused before it is read.
 * @param bytes - The PDF.
 * @param options - Ids, the page to reuse, the memory and pages limits, and where pictures are stored.
 * @returns The operations to apply, and a report of what came across and what did not.
 */
export const importPdf = async (
  bytes: Uint8Array,
  options: ImportPdfOptions
): Promise<{ operations: DesignOperation[]; report: PdfImportReport }> => {
  const limits = getImportLimits(options.freeMemoryBytes)
  const tooLarge = describeFileTooLarge(bytes.length, limits)
  if (tooLarge) throw new Error(tooLarge)
  const raw = await readPdf(bytes, {
    limits,
    ...(options.workerSource ? { workerSource: options.workerSource } : {}),
    ...(options.firstPage === undefined ? {} : { firstPage: options.firstPage }),
    ...(options.lastPage === undefined ? {} : { lastPage: options.lastPage })
  }).catch((cause: unknown) => {
    throw new Error(describeReadFailure(cause), { cause })
  })
  const pictureAssetIds = await Promise.all(
    raw.pages.map((page) =>
      Promise.all(
        page.pictures.map((picture) =>
          picture.pixels ? options.storePicture(picture.pixels) : undefined
        )
      )
    )
  )
  return buildImportOperations(raw, {
    generateId: options.generateId,
    ...(options.reusePageId ? { reusePageId: options.reusePageId } : {}),
    ...(options.availableFamilies ? { availableFamilies: options.availableFamilies } : {}),
    pictureAssetIds
  })
}
