import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const operations = (): DesignOperation[] => [
  createBackgroundOperation('page', '#f1f1f1'),
  {
    kind: 'create',
    id: 'title',
    type: 'text',
    parentId: 'page',
    properties: {
      x: 32,
      y: 24,
      text: 'The green panel is locked: a click goes through to what is behind. Unlock it in Layers.',
      fill: '#111111'
    }
  },
  {
    kind: 'create',
    id: 'locked-panel',
    type: 'frame',
    parentId: 'page',
    properties: {
      name: 'Locked panel',
      x: 32,
      y: 72,
      width: 320,
      height: 160,
      fill: '#d8f3dc',
      cornerRadius: 8,
      locked: true
    }
  },
  {
    kind: 'create',
    id: 'inside-button',
    type: 'rectangle',
    parentId: 'locked-panel',
    properties: {
      name: 'Inside the panel',
      x: 56,
      y: 112,
      width: 120,
      height: 40,
      cornerRadius: 6,
      fill: '#2d6a4f'
    }
  },
  {
    kind: 'create',
    id: 'free-button',
    type: 'rectangle',
    parentId: 'page',
    properties: {
      name: 'Free layer',
      x: 380,
      y: 112,
      width: 120,
      height: 40,
      cornerRadius: 6,
      fill: '#f4a261'
    }
  }
]

/**
 * Builds the sample for locking a layer: a locked panel with a layer inside it that the canvas
 * leaves alone, beside a layer that can be picked.
 * @returns The sample document.
 */
export const createLockedLayersDocument = (): DesignDocument => {
  const result = applyOperations(
    createDocument('file-7c2e9d41', 'Sample: locked layers', 'page'),
    operations()
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
