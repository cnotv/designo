import type { DesignOperation } from '@designo/core'
import { buildImportOperations } from './buildImportOperations.ts'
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
}

/**
 * Reads a PDF and makes the operations that rebuild it as frames, text, shapes, paths and pictures.
 * @param bytes - The PDF.
 * @param options - Ids, the page and position for the frames, and where pictures are stored.
 * @returns The operations to apply, and a report of what came across and what did not.
 */
export const importPdf = async (
  bytes: Uint8Array,
  options: ImportPdfOptions
): Promise<{ operations: DesignOperation[]; report: PdfImportReport }> => {
  const raw = await readPdf(bytes, options.workerSource)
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
