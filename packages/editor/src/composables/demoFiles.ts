import { exportNodeToSvg } from '@designo/exporter'
import {
  applyOperations,
  createDocument,
  getLibraryState,
  listLibraryComponents,
  readLibraryComponent,
  type DesignDocument,
  type DesignOperation,
  type LibraryComponent,
  type LibrarySource
} from '@designo/core'
import type { DocumentSummary } from '@designo/storage'
import { ref, type Ref } from 'vue'
import { nextUntitledFileName } from '../editing/fileNames.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import { sampleSource } from '../samples/sampleDocuments.ts'
import { readChatTabDocuments } from './chatTabDocuments.ts'
import type { LibraryClient } from './types.ts'

const summarizeDocument = (document: DesignDocument): DocumentSummary => ({
  id: document.id,
  name: document.name,
  folder: document.folder,
  nodeCount: Object.keys(document.nodes).length,
  // Nothing is saved in the demo, so its files sort by name.
  updatedAt: 0
})

// The libraries of a page with no server: the files of this tab, which are all one's own.
const createDemoLibraries = (readDocuments: () => readonly DesignDocument[]): LibraryClient => {
  const find = (source: LibrarySource): LibraryComponent | undefined => {
    const document = readDocuments().find((entry) => entry.id === source.fileId)
    return document && source.accountId === undefined
      ? readLibraryComponent(document, source)
      : undefined
  }
  return {
    list: async () =>
      readDocuments().flatMap((document) => {
        const components = listLibraryComponents(document)
        return components.length > 0
          ? [{ fileId: document.id, fileName: document.name, components }]
          : []
      }),
    read: async (source) => {
      const component = find(source)
      if (!component) throw new Error('That component is not available')
      return component
    },
    statuses: async (links) =>
      Object.entries(links).map(([componentId, link]) => ({
        componentId,
        state: getLibraryState(link, find(link.source)),
        source: link.source,
        fileName: link.fileName
      }))
  }
}

/**
 * The bundled sample files for a page with no server: switching, creating, renaming and deleting work in this tab
 * only, and edits to the open file are kept while it is switched away.
 * @param state - The refs the editor reads, which this fills in.
 * @param state.documentSummaries - The list of files.
 * @param state.selectedFileId - Id of the open file.
 * @param state.activeDocument - The open file.
 * @returns Ways to start the demo, open and close a file, and create, rename and delete a file, and
 * the libraries among these files.
 */
export const createDemoFiles = (state: {
  documentSummaries: Ref<DocumentSummary[]>
  selectedFileId: Ref<string | undefined>
  activeDocument: Ref<DesignDocument | undefined>
}) => {
  const documents = ref<DesignDocument[]>([])
  // The chat's copy of each of its files as last taken into the list, to tell a newer one apart.
  const seenChatDocuments = ref<Readonly<Record<string, string>>>({})
  const markSeen = (entries: readonly DesignDocument[]): void => {
    seenChatDocuments.value = {
      ...seenChatDocuments.value,
      ...Object.fromEntries(entries.map((entry) => [entry.id, JSON.stringify(entry)]))
    }
  }

  const keepOpenFile = (): void => {
    const open = state.activeDocument.value
    documents.value = documents.value.map((entry) => (entry.id === open?.id ? open : entry))
  }

  const open = (fileId: string | undefined): void => {
    const next = documents.value.find((entry) => entry.id === fileId)
    state.selectedFileId.value = next?.id
    state.activeDocument.value = next
    state.documentSummaries.value = documents.value.map(summarizeDocument)
  }

  // The open file is edited outside this list, so it is read from where the editor keeps it.
  const readDocuments = (): DesignDocument[] =>
    documents.value.map((entry) =>
      entry.id === state.activeDocument.value?.id ? state.activeDocument.value : entry
    )

  return {
    libraries: createDemoLibraries(readDocuments),
    // With no server to draw a PNG, the browser draws the page's SVG.
    thumbnailUrl: (fileId: string): string | undefined => {
      const document = readDocuments().find((entry) => entry.id === fileId)
      return document
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(exportNodeToSvg(document, document.rootId))}`
        : undefined
    },
    start: (): void => {
      const chatDocuments = Object.values(readChatTabDocuments())
      markSeen(chatDocuments)
      documents.value = [...chatDocuments, ...sampleSource.value()]
      open(undefined)
    },
    // The chat keeps working on its files after the list read them, so each newer chat copy
    // replaces the listed one; a file the chat has not changed since keeps the edits made here.
    includeNewChatDocuments: (): void => {
      const chatDocuments = Object.values(readChatTabDocuments())
      const changed = chatDocuments.filter(
        (entry) => seenChatDocuments.value[entry.id] !== JSON.stringify(entry)
      )
      if (changed.length === 0) return
      keepOpenFile()
      markSeen(changed)
      const changedIds = new Set(changed.map((entry) => entry.id))
      const known = new Set(documents.value.map((entry) => entry.id))
      documents.value = [
        ...changed.filter((entry) => !known.has(entry.id)),
        ...documents.value.map((entry) =>
          changedIds.has(entry.id) ? (changed.find((next) => next.id === entry.id) ?? entry) : entry
        )
      ]
      open(state.selectedFileId.value)
    },
    select: (fileId: string): void => {
      keepOpenFile()
      open(fileId)
    },
    // The edits stay in the list, which is the only copy a page with no server has.
    close: (): void => {
      keepOpenFile()
      open(undefined)
    },
    create: (name?: string): string => {
      keepOpenFile()
      const fileName = name ?? nextUntitledFileName(documents.value.map((entry) => entry.name))
      const created = createDocument(createNodeId('file'), fileName, createNodeId('page'))
      documents.value = [...documents.value, created]
      open(state.selectedFileId.value)
      return created.id
    },
    duplicate: (fileId: string, name: string): string | undefined => {
      const source = documents.value.find((entry) => entry.id === fileId)
      if (!source) return undefined
      keepOpenFile()
      documents.value = [...documents.value, { ...source, id: createNodeId('file'), name }]
      open(state.selectedFileId.value)
      return documents.value.at(-1)?.id
    },
    rename: (fileId: string, operation: DesignOperation): void => {
      keepOpenFile()
      documents.value = documents.value.map((entry) => {
        const renamed = entry.id === fileId ? applyOperations(entry, [operation]) : undefined
        return renamed?.ok ? renamed.document : entry
      })
      open(state.selectedFileId.value)
    },
    remove: (fileId: string): void => {
      keepOpenFile()
      documents.value = documents.value.filter((entry) => entry.id !== fileId)
      open(
        state.selectedFileId.value === fileId ? documents.value[0]?.id : state.selectedFileId.value
      )
    }
  }
}
