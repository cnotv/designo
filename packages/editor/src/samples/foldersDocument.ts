import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for folders in the files list: a card to read what to try, as a folder is a
 * property of the file and not a layer.
 * @returns The sample document.
 */
export const createFoldersDocument = (): DesignDocument =>
  buildSample(
    'file-9b7e41c2',
    'Sample: folders',
    'In the files list, open a file menu and choose Move to folder',
    [
      {
        id: 'steps',
        type: 'text',
        properties: {
          x: 32,
          y: 88,
          fill: '#111111',
          text: 'Move to folder: pick one or type a new name.\nTick several files to move them together.\nA blank name takes a file out of its folder.\nFolders are cards above the files: press one to open its address, /folders/<name>, which lists only its files.\nThe ... on a folder card renames it or deletes it, and its files stay.\nAgents do the same with setDocumentFolder in apply_ops.'
        }
      }
    ]
  )
