import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const CARD_WIDTH = 220
const CARD_HEIGHT = 80
const CARD_GAP = 24

const card = (id: string, label: string, position: number, textFill: string, textSize = 16) => [
  {
    kind: 'create' as const,
    id: `${id}-card`,
    type: 'frame' as const,
    parentId: 'page',
    properties: {
      name: `${label} card`,
      x: 32 + position * (CARD_WIDTH + CARD_GAP),
      y: 88,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      cornerRadius: 8,
      fill: '#eeeeee'
    }
  },
  {
    kind: 'create' as const,
    id,
    type: 'text' as const,
    parentId: `${id}-card`,
    properties: {
      name: label,
      x: 48 + position * (CARD_WIDTH + CARD_GAP),
      y: 112,
      text: label,
      fill: textFill,
      fontSize: textSize
    }
  }
]

/**
 * Builds the sample for the contrast badge: grey text on a pale card that fails, the same text
 * made large, which needs less, and dark text that passes.
 * @returns The sample document.
 */
export const createContrastDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-71a3f5c8', 'Sample: contrast', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: { x: 32, y: 32, text: 'Select a text to see its contrast', fill: '#111111' }
    },
    ...card('quiet', 'Quiet text', 0, '#cccccc'),
    ...card('large', 'Large quiet text', 1, '#999999', 28),
    ...card('clear', 'Clear text', 2, '#222222')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
