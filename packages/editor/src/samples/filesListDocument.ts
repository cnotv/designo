import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const NOTE_LINES = [
  'Go back to the files list with the Files row in the left panel, or Back.',
  'The list has its own bar: New file, Import PDF and Scan PDF.',
  "Pin in a file's menu keeps it in a Pinned row at the top; Unpin returns it to its place.",
  'Its address is /files; this file is /files/file-5e81d3a4.'
]

/**
 * Builds the sample of the files list, the page Designo opens on, before any file.
 * @returns The sample document.
 */
export const createFilesListDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-5e81d3a4', 'Sample: files list', 'page'), [
    createBackgroundOperation('page', '#eef3fb'),
    {
      kind: 'create',
      id: 'files-list-note',
      type: 'text',
      parentId: 'page',
      properties: { x: 40, y: 40, text: NOTE_LINES.join('\n'), fill: '#111111' }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
