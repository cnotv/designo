import type { DesignOperation } from '@designo/core'
import { buildImportOperations } from './buildImportOperations.ts'
import { describeFileTooLarge, getImportLimits } from './importLimits.ts'
import { readPdf } from './readPdf.ts'
import type { PdfImportReport, PicturePixels } from './types.ts'

/** What the import needs from its caller: ids, a place for the frames, and somewhere to keep pictures. */
export interface ImportPdfOptions {
  generateId: (prefix: string) => string
  /** The design page that receives the frames. */
  parentId: string
  /** The left edge of the first new frame. */
  startX: number
  /** Stores a picture and returns the id of the asset. */
  storePicture: (pixels: PicturePixels) => Promise<string>
  /** Where a browser loads pdf.js's worker from; Node needs none. */
  workerSource?: string
  /** Memory the import may count on, as the host reports it; it sets the file and chunk limits. */
  freeMemoryBytes: number
  /** The first page to read, counted from 1; the rest of the PDF follows up to the chunk limit. */
  firstPage?: number
  /** The last page to read; a range larger than the chunk limit is cut, and the report says where to go on. */
  lastPage?: number
}

/**
 * Reads a PDF and makes the operations that rebuild it as frames, text, shapes, paths and pictures.
 * A big PDF comes in chunks: one import takes as many pages as free memory allows, and the report
 * names the page to continue from. A file too large for the memory is refused before it is read.
 * @param bytes - The PDF.
 * @param options - Ids, the page and position for the frames, and where pictures are stored.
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
  }).catch(() => {
    throw new Error('The file could not be read as a PDF; it may be damaged or protected.')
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
    parentId: options.parentId,
    startX: options.startX,
    pictureAssetIds
  })
}
