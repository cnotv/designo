import type { DesignDocument, DesignNodePatch } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

const COLUMN_X = [32, 152, 272] as const
const ROW_Y = [100, 210] as const

const strokedBox = (
  id: string,
  name: string,
  place: { column: number; row: number },
  properties: DesignNodePatch,
  type: 'rectangle' | 'ellipse' = 'rectangle'
) => ({
  id,
  type,
  properties: {
    name,
    x: COLUMN_X[place.column] ?? 0,
    y: ROW_Y[place.row] ?? 0,
    width: 100,
    height: 70,
    fill: '#ffffff',
    stroke: '#0d99ff',
    strokeWidth: 8,
    cornerRadius: type === 'rectangle' ? 16 : 0,
    ...properties
  }
})

/**
 * Builds the sample for stroke position and dash: boxes with the line inside, centred and outside,
 * and dashed ones, to select and change in the Stroke row.
 * @returns The sample document.
 */
export const createStrokeStyleDocument = (): DesignDocument =>
  buildSample(
    'file-6c4a1e93',
    'Sample: stroke style',
    'Select a box, set the stroke position and dash',
    [
      strokedBox('inside', 'Inside', { column: 0, row: 0 }, { strokePosition: 'inside' }),
      strokedBox('centre', 'Centre', { column: 1, row: 0 }, { strokePosition: 'centre' }),
      strokedBox('outside', 'Outside', { column: 2, row: 0 }, { strokePosition: 'outside' }),
      strokedBox('dashed', 'Dashed', { column: 0, row: 1 }, { strokeDash: [10, 6] }),
      strokedBox(
        'dashed-outside',
        'Dashed outside',
        { column: 1, row: 1 },
        { strokePosition: 'outside', strokeDash: [10, 6] }
      ),
      strokedBox(
        'dashed-circle',
        'Dashed circle',
        { column: 2, row: 1 },
        { strokePosition: 'inside', strokeDash: [10, 6] },
        'ellipse'
      )
    ]
  )
