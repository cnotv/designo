import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

const CODE_CARD_LEFT = 40
const CODE_CARD_TOP = 40

// Text boxes are sized to their words at the sample's font sizes, as the editor would fit them.
const codeCardButton = (
  id: string,
  label: { text: string; width: number },
  fill: string,
  ink: string
): DesignOperation[] => [
  {
    kind: 'create',
    id,
    type: 'frame',
    parentId: 'code-card-actions',
    properties: {
      name: `${label.text} button`,
      fill,
      cornerRadius: 8,
      layoutMode: 'horizontal',
      layoutPadding: 8,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  },
  {
    kind: 'create',
    id: `${id}-label`,
    type: 'text',
    parentId: id,
    properties: {
      name: `${label.text} label`,
      text: label.text,
      width: label.width,
      height: 17,
      fontSize: 14,
      fill: ink
    }
  }
]

// An auto-layout card, which code export turns into nested flex boxes: a heading, a paragraph that
// fills the card's width, and a row of two buttons that hug their labels.
const codeCardOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'code-card',
    type: 'frame',
    parentId: 'page',
    properties: {
      name: 'Code card',
      x: CODE_CARD_LEFT,
      y: CODE_CARD_TOP,
      width: 260,
      height: 100,
      fill: '#ffffff',
      stroke: '#d0d0d0',
      cornerRadius: 12,
      layoutMode: 'vertical',
      layoutGap: 12,
      layoutPadding: 16,
      heightSizing: 'hug'
    }
  },
  {
    kind: 'create',
    id: 'code-card-heading',
    type: 'text',
    parentId: 'code-card',
    properties: {
      name: 'Heading',
      text: 'Export as code',
      width: 150,
      height: 24,
      fontSize: 20,
      fontWeight: 700,
      fill: '#111111',
      pdfTag: 'h2'
    }
  },
  {
    kind: 'create',
    id: 'code-card-body',
    type: 'text',
    parentId: 'code-card',
    properties: {
      name: 'Body',
      text: 'This card is an auto-layout frame, so HTML, Vue, React and JavaScript get flex boxes.',
      height: 51,
      fontSize: 14,
      fill: '#555555',
      textWrap: true,
      widthSizing: 'fill'
    }
  },
  {
    kind: 'create',
    id: 'code-card-actions',
    type: 'frame',
    parentId: 'code-card',
    properties: {
      name: 'Actions',
      fill: null,
      layoutMode: 'horizontal',
      layoutGap: 8,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  },
  ...codeCardButton('code-card-primary', { text: 'Copy', width: 34 }, '#2d6a4f', '#ffffff'),
  ...codeCardButton('code-card-secondary', { text: 'Download', width: 67 }, '#d8f3dc', '#1b4332')
]

/**
 * Builds the code export sample: an auto-layout card, so each target gets flex boxes.
 * @returns The sample document.
 */
export const createCodeExportDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-a1c47f60', 'Sample: code export', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Card' } },
    ...codeCardOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
