import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const LEFT = 32
const TOP = 72
const SIZE = 64
const GAP = 24
const COLOURS = ['#2d6a4f', '#2d6a4f', '#f4a261', '#2d6a4f', '#f4a261']

// Five swatches in two colours: select one, press Select same fill, and every swatch of its colour
// is picked.
const swatchOperations = (): DesignOperation[] =>
  COLOURS.map((fill, position) => ({
    kind: 'create',
    id: `swatch-${position}`,
    type: 'rectangle',
    parentId: 'page',
    properties: {
      name: `Swatch ${position + 1}`,
      x: LEFT + position * (SIZE + GAP),
      y: TOP,
      width: SIZE,
      height: SIZE,
      cornerRadius: 8,
      fill
    }
  }))

/**
 * Builds the sample for picking every layer of one colour.
 * @returns The sample document.
 */
export const createSameFillDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-4e7a92d1', 'Sample: same fill', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: LEFT,
        y: 32,
        text: 'Select a swatch, then Select same fill',
        fill: '#111111'
      }
    },
    ...swatchOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
