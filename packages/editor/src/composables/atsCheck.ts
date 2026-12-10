import type { AtsReport } from '@designo/ats'
import type { AtsModule } from './types.ts'

/**
 * Loads the ATS rules and the PDF reader, with the worker pdf.js reads in. Nothing else needs
 * them, so they come on demand.
 * @returns The rules, and a reader bound to its worker.
 */
export const loadAts = async (): Promise<AtsModule> => {
  const [reader, rules, { default: workerSource }] = await Promise.all([
    import('@designo/ats/extract'),
    import('@designo/ats'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ])
  return { extractPdfFacts: (bytes) => reader.extractPdfFacts(bytes, workerSource), ...rules }
}

/**
 * Reads a PDF from disk and checks it on its own, with no document to compare it with.
 * @param ats - The loaded rules and reader.
 * @param file - The PDF.
 * @returns The report.
 */
export const checkPdfFileAts = async (ats: AtsModule, file: File): Promise<AtsReport> => {
  const bytes = new Uint8Array(await file.arrayBuffer())
  try {
    return ats.checkPdfAts(await ats.extractPdfFacts(bytes))
  } catch {
    throw new Error('The file could not be read as a PDF; it may be damaged or protected.')
  }
}
