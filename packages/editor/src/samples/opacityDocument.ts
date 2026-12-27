import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const STEPS = [10, 25, 50, 75, 100]
const SWATCH_SIZE = 64
const SWATCH_GAP = 24
const LEFT = 32
const TOP = 72

// One swatch for each opacity the number keys and the presets reach, on a dark band so the
// difference shows.
const swatchOperations = (): DesignOperation[] =>
  STEPS.flatMap((percent, position): DesignOperation[] => [
    {
      kind: 'create',
      id: `swatch-${percent}`,
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: `${percent}%`,
        x: LEFT + position * (SWATCH_SIZE + SWATCH_GAP),
        y: TOP,
        width: SWATCH_SIZE,
        height: SWATCH_SIZE,
        cornerRadius: 8,
        fill: '#2d6a4f',
        opacity: percent / 100
      }
    },
    {
      kind: 'create',
      id: `label-${percent}`,
      type: 'text',
      parentId: 'page',
      properties: {
        x: LEFT + position * (SWATCH_SIZE + SWATCH_GAP),
        y: TOP + SWATCH_SIZE + 8,
        text: `${percent}%`,
        fontSize: 12,
        fill: '#111111'
      }
    }
  ])

/**
 * Builds the sample for setting opacity from the keyboard and the presets: select a swatch and
 * press a number key.
 * @returns The sample document.
 */
export const createOpacityDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-6b1f0e53', 'Sample: opacity', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: LEFT,
        y: 32,
        text: 'Select a swatch, then press 1 to 9 or 0',
        fill: '#111111'
      }
    },
    ...swatchOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
