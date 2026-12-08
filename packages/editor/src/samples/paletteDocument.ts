import {
  applyOperations,
  createDocument,
  DEFAULT_NODE_PROPERTIES,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

const SWATCH_COLORS = ['#1b4332', '#2d6a4f', '#52b788', '#d8f3dc', '#f4a261']
const SWATCH_STEP = 120
const SWATCH_LEFT = 32

const swatchOperations = (color: string, position: number): DesignOperation[] => [
  {
    kind: 'create',
    id: `swatch-${position}`,
    type: 'rectangle',
    parentId: 'frame',
    properties: {
      x: SWATCH_LEFT + position * SWATCH_STEP,
      y: 80,
      width: 96,
      height: 112,
      fill: color,
      cornerRadius: 12
    }
  },
  {
    kind: 'create',
    id: `label-${position}`,
    type: 'text',
    parentId: 'frame',
    properties: {
      x: SWATCH_LEFT + position * SWATCH_STEP,
      y: 204,
      text: color,
      fontSize: 14,
      fill: '#555555',
      bindings: { fill: 'caption' }
    }
  }
]

// The palette's ink and caption colours are variables, and the title is a text style, so a change
// to one reaches every node that uses it.
const styleOperations = (): DesignOperation[] => [
  { kind: 'setVariable', variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#111111' } },
  {
    kind: 'setVariable',
    variable: { id: 'caption', name: 'Caption', kind: 'color', value: '#555555' }
  },
  {
    kind: 'setTextStyle',
    style: {
      id: 'heading',
      name: 'Heading',
      fontFamily: DEFAULT_NODE_PROPERTIES.fontFamily,
      fontSize: 24,
      fontWeight: 400,
      fontStyle: 'normal',
      lineHeight: 1.2,
      letterSpacing: 0
    }
  }
]

const WASH_STOPS = [
  { offset: 0, color: '#ff5a36' },
  { offset: 0.5, color: '#ffd23f' },
  { offset: 1, color: '#3b82f6' }
]

// A row on its own page that shows each effect: gradients, blur, a shadow and multiply.
const effectOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'effect-linear',
    type: 'rectangle',
    parentId: 'effects-frame',
    properties: {
      x: 32,
      y: 32,
      width: 120,
      height: 80,
      cornerRadius: 12,
      gradient: { kind: 'linear', angle: 30, stops: WASH_STOPS }
    }
  },
  {
    kind: 'create',
    id: 'effect-radial',
    type: 'ellipse',
    parentId: 'effects-frame',
    properties: {
      x: 168,
      y: 32,
      width: 120,
      height: 80,
      gradient: { kind: 'radial', angle: 0, stops: WASH_STOPS }
    }
  },
  {
    kind: 'create',
    id: 'effect-blur',
    type: 'ellipse',
    parentId: 'effects-frame',
    properties: { x: 304, y: 32, width: 110, height: 80, fill: '#2563eb', blur: 8 }
  },
  {
    kind: 'create',
    id: 'effect-shadow',
    type: 'rectangle',
    parentId: 'effects-frame',
    properties: {
      x: 436,
      y: 34,
      width: 80,
      height: 70,
      fill: '#ffffff',
      cornerRadius: 10,
      shadow: { x: 6, y: 8, blur: 6, color: '#000000a0' }
    }
  },
  {
    kind: 'create',
    id: 'effect-multiply-red',
    type: 'ellipse',
    parentId: 'effects-frame',
    properties: { x: 530, y: 30, width: 70, height: 70, fill: '#ef4444', blendMode: 'multiply' }
  },
  {
    kind: 'create',
    id: 'effect-multiply-blue',
    type: 'ellipse',
    parentId: 'effects-frame',
    properties: { x: 566, y: 58, width: 60, height: 60, fill: '#3b82f6', blendMode: 'multiply' }
  }
]

const effectsFrameOperations = (): DesignOperation[] => [
  { kind: 'createPage', id: 'effects', properties: { name: 'Effects' } },
  {
    kind: 'create',
    id: 'effects-frame',
    type: 'frame',
    parentId: 'effects',
    properties: { width: 640, height: 120, fill: '#ffffff', stroke: '#e3e3e3', cornerRadius: 20 }
  },
  ...effectOperations()
]

/**
 * Builds the default sample, shown when the editor has no Designo server behind it, as on the public demo: a palette on one page, and the effects on another. Variables and a text style are bound, so one change reaches every node that uses it.
 * @returns The sample document.
 */
export const createPaletteDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-3f9a1c2e', 'Sample: palette', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Palette' } },
    ...styleOperations(),
    {
      kind: 'create',
      id: 'frame',
      type: 'frame',
      parentId: 'page',
      properties: { width: 640, height: 380, fill: '#ffffff', stroke: '#e3e3e3', cornerRadius: 20 }
    },
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'frame',
      properties: {
        x: SWATCH_LEFT,
        y: 28,
        text: 'Forest palette',
        fill: '#111111',
        bindings: { fill: 'ink' },
        textStyleId: 'heading'
      }
    },
    {
      kind: 'create',
      id: 'share-note',
      type: 'text',
      parentId: 'frame',
      properties: {
        x: 330,
        y: 36,
        width: 280,
        textWrap: true,
        text: 'Share this file: its link button in the Files list copies /?file=file-3f9a1c2e',
        fontSize: 12,
        fill: '#555555'
      }
    },
    ...SWATCH_COLORS.flatMap(swatchOperations),
    {
      kind: 'create',
      id: 'hand-note',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 0,
        y: 400,
        text: 'Press H for the Hand: drag to move, scroll or pinch to zoom',
        fontSize: 14,
        fill: '#808080'
      }
    },
    // Outside every frame, in a gray that reads on both the light and the dark canvas.
    {
      kind: 'create',
      id: 'theme-note',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 240,
        y: -64,
        text: 'Try the theme button in the toolbar: designs keep their colours',
        fontSize: 14,
        fill: '#808080'
      }
    },
    ...effectsFrameOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
