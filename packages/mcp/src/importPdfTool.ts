import { freemem } from 'node:os'
import { getDesignPages, getChildren } from '@designo/core'
import { loadFontFamilyList } from '@designo/fonts'
import { importPdf } from '@designo/pdf-import'
import type { PdfImportReport } from '@designo/pdf-import'
import { encodePng } from '@designo/pdf-import/png'
import { operationInputSchema, readDocument, writeAsset } from '@designo/storage'
import { applyOperationsTool, createFileTool } from './tools.ts'
import type { DesignoToolContext } from './types.ts'

/**
 * Asks the font API which families it serves, so an imported PDF's fonts can be matched.
 * @returns The family names.
 */
export const fetchFontFamilyNames = async (): Promise<string[]> =>
  (await loadFontFamilyList((url) => fetch(url))).map((entry) => entry.family)

const PDF_SIGNATURE = '%PDF-'

// A new file takes the PDF into its blank first page; an existing file keeps its pages and gets the
// PDF's after them, unless its first page is still empty.
const resolveTarget = async (
  context: DesignoToolContext,
  input: { fileId?: string; name?: string }
): Promise<{ fileId: string; reusePageId?: string }> => {
  if (!input.fileId) {
    const created = await createFileTool(context, { name: input.name ?? 'Imported PDF' })
    return { fileId: created.fileId, reusePageId: created.pageId }
  }
  const document = await readDocument(context.dataDirectory, input.fileId)
  const firstPage = getDesignPages(document)[0]
  const isEmpty = firstPage !== undefined && getChildren(document, firstPage.id).length === 0
  return { fileId: input.fileId, ...(isEmpty ? { reusePageId: firstPage.id } : {}) }
}

/**
 * Reads a PDF and builds it as an editable file: a design page for each PDF page, holding a frame
 * with its text, shapes, paths and pictures.
 * @param context - Where files live and how ids are made.
 * @param input - The PDF as base64, either the `fileId` of a file to add the pages to (after its
 * pages) or a `name` for a new file, and optionally the `firstPage` and
 * `lastPage` to read. One call takes as many pages as free memory allows; the report names the page
 * to go on from.
 * @returns The file, the frames made, a report of what came across and what did not, and warnings.
 */
export const importPdfTool = async (
  context: DesignoToolContext,
  input: {
    pdfBase64: string
    fileId?: string
    name?: string
    firstPage?: number
    lastPage?: number
  }
): Promise<{
  fileId: string
  pageIds: string[]
  report: PdfImportReport
  warnings: string[]
}> => {
  const bytes = Buffer.from(input.pdfBase64, 'base64')
  if (!bytes.subarray(0, PDF_SIGNATURE.length).toString('latin1').startsWith(PDF_SIGNATURE))
    throw new Error('pdfBase64 is not a PDF: it does not start with %PDF-')
  const { fileId, reusePageId } = await resolveTarget(context, input)
  // A font list that cannot load only means fonts are not matched, never that the import fails.
  const availableFamilies = await context.loadFontFamilies?.().catch(() => undefined)
  const { operations, report } = await importPdf(new Uint8Array(bytes), {
    generateId: context.generateId,
    ...(reusePageId ? { reusePageId } : {}),
    ...(availableFamilies ? { availableFamilies } : {}),
    freeMemoryBytes: (context.getFreeMemoryBytes ?? freemem)(),
    ...(input.firstPage === undefined ? {} : { firstPage: input.firstPage }),
    ...(input.lastPage === undefined ? {} : { lastPage: input.lastPage }),
    storePicture: (pixels) => writeAsset(context.dataDirectory, encodePng(pixels))
  })
  // The operations are built here, but they go through the same schema as an agent's.
  const applied = await applyOperationsTool(context, {
    fileId,
    operations: operations.map((operation) => operationInputSchema.parse(operation))
  })
  const pageIds = operations.flatMap((operation) =>
    operation.kind === 'createPage'
      ? [operation.id]
      : operation.kind === 'update'
        ? [operation.id]
        : []
  )
  return { fileId, pageIds, report, warnings: applied.warnings }
}
