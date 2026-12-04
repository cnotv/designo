import { readFontDescription } from '@designo/fonts'
import { createImportOperation, type LibrarySource } from '@designo/core'
import {
  fetchLibraryComponent,
  fileOperationBatchSchema,
  getLibraryStatuses,
  listLibraryFiles,
  readDocument,
  type LibraryAccess,
  type LibraryFile,
  type LibraryStatus
} from '@designo/storage'
import { applyBatch } from './tools.ts'
import type { DesignoToolContext, ImportedComponent } from './types.ts'

const libraryAccess = (context: DesignoToolContext): LibraryAccess => ({
  dataDirectory: context.dataDirectory,
  listOwners: context.listLibraryOwners,
  readFontFamily: (bytes) => readFontDescription(bytes).family
})

/**
 * Lists the files whose components can be copied into another file.
 * @param context - Where files live and whose libraries may be read.
 * @returns Each file with its components, one's own first.
 */
export const listLibrariesTool = (context: DesignoToolContext): Promise<LibraryFile[]> =>
  listLibraryFiles(libraryAccess(context))

const putComponent = async (
  context: DesignoToolContext,
  fileId: string,
  source: LibrarySource
): Promise<ImportedComponent> => {
  const document = await readDocument(context.dataDirectory, fileId)
  const component = await fetchLibraryComponent(libraryAccess(context), source)
  const operation = createImportOperation(document, component, context.generateId('page'))
  const applied = await applyBatch(context, fileId, fileOperationBatchSchema.parse([operation]))
  return {
    componentId: component.componentId,
    pageId: applied.document.nodes[component.componentId]?.parentId ?? ''
  }
}

/**
 * Copies a component of another file into a file, as a read only copy instances can be placed of.
 * @param context - Where files live and whose libraries may be read.
 * @param input - The file to copy into and the component to copy.
 * @returns The id of the local copy, to pass to createInstance, and the page it sits on.
 */
export const importComponentTool = (
  context: DesignoToolContext,
  input: { fileId: string; sourceFileId: string; componentId: string; accountId?: string }
): Promise<ImportedComponent> =>
  putComponent(context, input.fileId, {
    ...(input.accountId ? { accountId: input.accountId } : {}),
    fileId: input.sourceFileId,
    componentId: input.componentId
  })

/**
 * Says which copied components of a file have an update or have lost their source.
 * @param context - Where files live and whose libraries may be read.
 * @param input - The file.
 * @returns One status for each copied component.
 */
export const getLibraryUpdatesTool = async (
  context: DesignoToolContext,
  input: { fileId: string }
): Promise<LibraryStatus[]> => {
  const document = await readDocument(context.dataDirectory, input.fileId)
  return getLibraryStatuses(libraryAccess(context), document.libraries ?? {})
}

/**
 * Accepts the latest version of a copied component; its instances follow, keeping their overrides.
 * @param context - Where files live and whose libraries may be read.
 * @param input - The file and the id of the local copy.
 * @returns The copy's id and the page it sits on.
 */
export const updateComponentTool = async (
  context: DesignoToolContext,
  input: { fileId: string; componentId: string }
): Promise<ImportedComponent> => {
  const document = await readDocument(context.dataDirectory, input.fileId)
  const link = document.libraries?.[input.componentId]
  if (!link) throw new Error(`Node ${input.componentId} is not a component copied from a library`)
  return putComponent(context, input.fileId, link.source)
}
