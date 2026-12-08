import { freemem } from 'node:os'
import { getDesignPages, getChildren } from '@designo/core'
import { importPdf } from '@designo/pdf-import'
import type { PdfImportReport } from '@designo/pdf-import'
import { encodePng } from '@designo/pdf-import/png'
import { operationInputSchema, readDocument, writeAsset } from '@designo/storage'
import { applyOperationsTool, createFileTool } from './tools.ts'
import type { DesignoToolContext } from './types.ts'

const PDF_SIGNATURE = '%PDF-'
const FRAME_GAP = 40

// An existing file gets the pages to the right of what its first page holds; otherwise a new file.
const resolveTarget = async (
  context: DesignoToolContext,
  input: { fileId?: string; name?: string }
): Promise<{ fileId: string; parentId: string; startX: number }> => {
  if (!input.fileId) {
    const created = await createFileTool(context, { name: input.name ?? 'Imported PDF' })
    return { fileId: created.fileId, parentId: created.pageId, startX: 0 }
  }
  const document = await readDocument(context.dataDirectory, input.fileId)
  const page = getDesignPages(document)[0]
  if (!page) throw new Error(`File ${input.fileId} has no design page`)
  const rights = getChildren(document, page.id).map((node) => node.x + node.width + FRAME_GAP)
  return { fileId: input.fileId, parentId: page.id, startX: Math.max(0, ...rights) }
}

/**
 * Reads a PDF and builds it as an editable file: a frame for each page holding its text, shapes,
 * paths and pictures.
 * @param context - Where files live and how ids are made.
 * @param input - The PDF as base64, either the `fileId` of a file to add the pages to (after the
 * frames already on its first page) or a `name` for a new file, and optionally the `firstPage` and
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
  frameIds: string[]
  report: PdfImportReport
  warnings: string[]
}> => {
  const bytes = Buffer.from(input.pdfBase64, 'base64')
  if (!bytes.subarray(0, PDF_SIGNATURE.length).toString('latin1').startsWith(PDF_SIGNATURE))
    throw new Error('pdfBase64 is not a PDF: it does not start with %PDF-')
  const { fileId, parentId, startX } = await resolveTarget(context, input)
  const { operations, report } = await importPdf(new Uint8Array(bytes), {
    generateId: context.generateId,
    parentId,
    startX,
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
  const frameIds = operations.flatMap((operation) =>
    operation.kind === 'create' && operation.type === 'frame' ? [operation.id] : []
  )
  return { fileId, frameIds, report, warnings: applied.warnings }
}
