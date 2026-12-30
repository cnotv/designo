import { createCopyPagesOperation, getPageNodes, getSubtreeIds } from '@designo/core'
import { fileOperationBatchSchema, readDocument } from '@designo/storage'
import { applyBatch } from './tools.ts'
import type { CopiedPages, DesignoToolContext, PageSummary } from './types.ts'

/**
 * Lists the pages of a file, which the node tree does not: it starts at the first page.
 * @param context - Where files live.
 * @param input - The file.
 * @returns Each page in print order with its id, name and how many nodes it holds.
 */
export const listPagesTool = async (
  context: DesignoToolContext,
  input: { fileId: string }
): Promise<PageSummary[]> => {
  const document = await readDocument(context.dataDirectory, input.fileId)
  return getPageNodes(document).map((page) => ({
    pageId: page.id,
    name: page.name,
    nodeCount: getSubtreeIds(document, page.id).length
  }))
}

/**
 * Copies whole pages of one file into another, after the pages it has, as one change.
 * @param context - Where files live and how ids are made.
 * @param input - The file to copy into, the file to copy from, and the pages (all of them when left out).
 * @returns The id each copied page took, in order, with the number of nodes copied.
 */
export const copyPagesTool = async (
  context: DesignoToolContext,
  input: { fileId: string; sourceFileId: string; pageIds?: string[] }
): Promise<CopiedPages> => {
  if (input.fileId === input.sourceFileId)
    throw new Error('A file cannot copy its own pages; duplicate the nodes with apply_ops instead')
  const source = await readDocument(context.dataDirectory, input.sourceFileId)
  const target = await readDocument(context.dataDirectory, input.fileId)
  const pageIds = input.pageIds ?? getPageNodes(source).map((page) => page.id)
  const created = createCopyPagesOperation(source, target, pageIds, context.generateId('copy'))
  if (!created.ok) throw new Error(created.error)
  await applyBatch(context, input.fileId, fileOperationBatchSchema.parse([created.operation]))
  const { nodes } = created.operation.pages
  const copiedPages = nodes.filter((node) => node.type === 'page')
  return {
    pages: copiedPages.map((page, position) => ({
      sourcePageId: pageIds[position] ?? '',
      pageId: page.id,
      name: page.name
    })),
    nodeCount: nodes.length
  }
}
