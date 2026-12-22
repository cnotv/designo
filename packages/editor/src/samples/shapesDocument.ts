import {
  applyOperations,
  createDocument,
  getBooleanOperations,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

const SWATCH_LEFT = 32
const PATH_ROW_TOP = 40
const PATH_STEP = 130

// A star drawn with straight segments and a leaf with curves.
const pathOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'path-star',
    type: 'path',
    parentId: 'paths',
    properties: {
      name: 'Star',
      x: SWATCH_LEFT,
      y: PATH_ROW_TOP,
      width: 80,
      height: 78,
      fill: '#f4a261',
      pathData: 'M40,0L50,28L80,30L56,48L64,78L40,60L16,78L24,48L0,30L30,28Z'
    }
  },
  {
    kind: 'create',
    id: 'path-leaf',
    type: 'path',
    parentId: 'paths',
    properties: {
      name: 'Leaf',
      x: SWATCH_LEFT + PATH_STEP,
      y: PATH_ROW_TOP,
      width: 60,
      height: 80,
      fill: '#52b788',
      stroke: '#1b4332',
      strokeWidth: 3,
      pathData: 'M30,0C70,30 70,60 30,80C-10,60 -10,30 30,0Z'
    }
  }
]

// Two circle pairs that become one path each: a union, and a ring cut from a disc.
const circleOperations = (): DesignOperation[] =>
  [0, 1].flatMap((position): DesignOperation[] => [
    {
      kind: 'create',
      id: `combine-${position}-a`,
      type: 'ellipse',
      parentId: 'page',
      properties: {
        x: SWATCH_LEFT + PATH_STEP * position,
        y: PATH_ROW_TOP,
        width: 70,
        height: 70,
        fill: '#2d6a4f'
      }
    },
    {
      kind: 'create',
      id: `combine-${position}-b`,
      type: 'ellipse',
      parentId: 'page',
      properties: {
        x: SWATCH_LEFT + PATH_STEP * position + 35,
        y: PATH_ROW_TOP + 10,
        width: 70,
        height: 70
      }
    }
  ])

// A card to turn, from its corner or by typing an angle: the label turns with it either way.
const turnOperations = (): DesignOperation[] => [
  { kind: 'createPage', id: 'turn', properties: { name: 'Turn' } },
  {
    kind: 'create',
    id: 'turn-card',
    type: 'frame',
    parentId: 'turn',
    properties: { name: 'Card', x: 80, y: 80, width: 200, height: 120, fill: '#2d6a4f' }
  },
  {
    kind: 'create',
    id: 'turn-label',
    type: 'text',
    parentId: 'turn-card',
    properties: { x: 100, y: 100, text: 'Turn the card', fill: '#ffffff' }
  }
]

// The two circle pairs are combined as the editor combines a selection, so the sample holds what
// the union and subtract commands make.
const combineOperations = (document: DesignDocument): DesignOperation[] => [
  ...getBooleanOperations(document, ['combine-0-a', 'combine-0-b'], 'union', 'path-union'),
  ...getBooleanOperations(document, ['combine-1-a', 'combine-1-b'], 'subtract', 'path-subtract')
]

/**
 * Builds the shapes sample: combined shapes on the first page, drawn paths on another and a card to turn on a third. The editor combines shapes of the first page only, so those stay there.
 * @returns The sample document.
 */
export const createShapesDocument = (): DesignDocument => {
  const base = applyOperations(createDocument('file-e83b5a29', 'Sample: shapes', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Combine' } },
    ...circleOperations(),
    { kind: 'createPage', id: 'paths', properties: { name: 'Paths' } },
    ...pathOperations(),
    ...turnOperations()
  ])
  if (!base.ok) throw new Error(base.error)
  const result = applyOperations(base.document, combineOperations(base.document))
  if (!result.ok) throw new Error(result.error)
  return result.document
}
