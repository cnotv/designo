import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

const colour = (id: string, name: string, value: string, darkValue: string): DesignOperation => ({
  kind: 'setVariable',
  variable: { id, name, kind: 'color', value, darkValue }
})

const line = (
  id: string,
  y: number,
  text: string,
  fontSize: number,
  ink: string
): DesignOperation => ({
  kind: 'create',
  id,
  type: 'text',
  parentId: 'themes-frame',
  properties: { x: 40, y, text, fontSize, bindings: { fill: ink } }
})

/**
 * Builds the sample for light and dark: one page whose colours are variables with a dark value.
 * @returns The sample document.
 */
export const createThemesDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-d4a17c62', 'Sample: themes', 'page'), [
    colour('paper', 'Paper', '#ffffff', '#101813'),
    colour('ink', 'Ink', '#16211a', '#edf1e9'),
    colour('soft', 'Soft ink', '#56625a', '#a5b2a7'),
    {
      kind: 'create',
      id: 'themes-frame',
      type: 'frame',
      parentId: 'page',
      properties: { width: 480, height: 240, bindings: { fill: 'paper' } }
    },
    line('themes-title', 40, 'One page, two themes', 32, 'ink'),
    line('themes-note', 104, 'Switch the theme from the Styles panel.', 16, 'soft')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
