import {
  applyOperations,
  createDocument,
  millimetresToPoints,
  type DesignDocument,
  type DesignOperation,
  type TextSpan
} from '@designo/core'

const PAGE_FILLS = ['#d8f3dc', '#f4a261']
const PAGE_BLEED_MILLIMETRES = 3
const SWATCH_LEFT = 32
const PAGE_FRAME_SIZE = 380
const MIXED_SCRIPT_TEXT = 'Hello, שלום, مرحبا, नमस्ते in one line'
const PAGE_FRAME_LEFT = 40
const PAGE_FRAME_GAP = 40

// Two frames to select and export: each is a page of the PDF. The
// second has 3 mm of bleed, so its PDF page is larger than the frame, with a bleed and a trim box.
const pageFrameOperations = (position: number): DesignOperation[] => {
  const id = `page-${position + 1}`
  const left = PAGE_FRAME_LEFT + position * (PAGE_FRAME_SIZE + PAGE_FRAME_GAP)
  return [
    {
      kind: 'create',
      id,
      type: 'frame',
      parentId: 'page',
      properties: {
        name: `Page ${position + 1}`,
        x: left,
        y: 0,
        width: PAGE_FRAME_SIZE,
        height: PAGE_FRAME_SIZE,
        fill: PAGE_FILLS[position] ?? '#ffffff',
        pdfPage: position + 1,
        bleed: position === 1 ? millimetresToPoints(PAGE_BLEED_MILLIMETRES) : 0
      }
    },
    {
      kind: 'create',
      id: `${id}-title`,
      type: 'text',
      parentId: id,
      properties: {
        x: left + SWATCH_LEFT,
        y: 28,
        text: `Page ${position + 1}`,
        fontSize: 24,
        fill: '#111111'
      }
    }
  ]
}

const FORMATTED_TEXT = 'Print ready: bold, italic, coloured, larger and serif words share one line.'
const FORMATTED_WORDS = [
  { word: 'bold', fontWeight: 700 },
  { word: 'italic', fontStyle: 'italic' as const },
  { word: 'coloured', fill: '#d62828' },
  { word: 'larger', fontSize: 28 },
  { word: 'serif', fontFamily: "'Playfair Display', serif" }
]

// Spans found by their words, so editing the sentence cannot leave offsets pointing at the wrong place.
const formattedSpans = (): TextSpan[] =>
  FORMATTED_WORDS.map(({ word, ...format }) => ({
    start: FORMATTED_TEXT.indexOf(word),
    end: FORMATTED_TEXT.indexOf(word) + word.length,
    ...format
  })).toSorted((first, second) => first.start - second.start)

// On the page with bleed: text with a weight, a slant and a colour of its own in the same line.
const formattedTextOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'page-2-formatted',
    type: 'text',
    parentId: 'page-2',
    properties: {
      x: PAGE_FRAME_LEFT + (PAGE_FRAME_SIZE + PAGE_FRAME_GAP) + SWATCH_LEFT,
      y: 96,
      width: PAGE_FRAME_SIZE - SWATCH_LEFT * 2,
      text: FORMATTED_TEXT,
      textWrap: true,
      fontSize: 18,
      fill: '#111111',
      spans: formattedSpans()
    }
  }
]

// On page 2, saturated screen colours a CMYK export cannot match, to compare the RGB and CMYK PDFs.
const printColorOperations = (): DesignOperation[] => {
  const left = PAGE_FRAME_LEFT + (PAGE_FRAME_SIZE + PAGE_FRAME_GAP) + SWATCH_LEFT
  const width = PAGE_FRAME_SIZE - SWATCH_LEFT * 2
  return [
    {
      kind: 'create',
      id: 'page-2-print-colors',
      type: 'rectangle',
      parentId: 'page-2',
      properties: {
        name: 'Print colours',
        x: left,
        y: 200,
        width,
        height: 48,
        cornerRadius: 8,
        gradient: {
          kind: 'linear',
          angle: 90,
          stops: [
            { offset: 0, color: '#0047ff' },
            { offset: 1, color: '#00e676' }
          ]
        }
      }
    },
    {
      kind: 'create',
      id: 'page-2-print-caption',
      type: 'text',
      parentId: 'page-2',
      properties: {
        x: left,
        y: 256,
        width,
        text: 'Export the PDF as CMYK: this blue and green print duller than the screen shows.',
        textWrap: true,
        fontSize: 12,
        fill: '#111111'
      }
    }
  ]
}

// On page 1, one line in four scripts, so its glyphs come from several fallback fonts; a screenshot
// draws it as glyph outlines, with no missing-glyph boxes.
const mixedScriptOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'page-1-mixed-scripts',
    type: 'text',
    parentId: 'page-1',
    properties: {
      name: 'Mixed scripts',
      x: PAGE_FRAME_LEFT + SWATCH_LEFT,
      y: 200,
      width: PAGE_FRAME_SIZE - SWATCH_LEFT * 2,
      height: 24,
      text: MIXED_SCRIPT_TEXT,
      textWrap: true,
      fontSize: 16,
      fill: '#111111'
    }
  }
]

// On page 1, for the ATS check: a contact line a parser reads as it is, and a blurred line, which a
// PDF draws as an image, so no parser can read it and the check fails it.
const atsOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'page-1-contact',
    type: 'text',
    parentId: 'page-1',
    properties: {
      x: PAGE_FRAME_LEFT + SWATCH_LEFT,
      y: 96,
      width: PAGE_FRAME_SIZE - SWATCH_LEFT * 2,
      text: 'Jane Doe, jane@example.com',
      textWrap: true,
      fontSize: 18,
      fill: '#111111'
    }
  },
  {
    kind: 'create',
    id: 'page-1-blurred',
    type: 'text',
    parentId: 'page-1',
    properties: {
      x: PAGE_FRAME_LEFT + SWATCH_LEFT,
      y: 140,
      width: PAGE_FRAME_SIZE - SWATCH_LEFT * 2,
      text: 'Blurred: not readable by a parser',
      textWrap: true,
      fontSize: 18,
      fill: '#111111',
      blur: 1
    }
  }
]

// A master holds a rule and a page number once; both page frames name it, so each shows its own number.
const masterOperations = (): DesignOperation[] => {
  const left = PAGE_FRAME_LEFT + 2 * (PAGE_FRAME_SIZE + PAGE_FRAME_GAP)
  return [
    {
      kind: 'create',
      id: 'master',
      type: 'frame',
      parentId: 'page',
      properties: {
        name: 'Master: page number',
        x: left,
        y: 0,
        width: PAGE_FRAME_SIZE,
        height: PAGE_FRAME_SIZE,
        fill: '#f4f4f4'
      }
    },
    { kind: 'update', id: 'master', patch: { isMaster: true } },
    {
      kind: 'create',
      id: 'master-rule',
      type: 'rectangle',
      parentId: 'master',
      properties: {
        x: left + SWATCH_LEFT,
        y: PAGE_FRAME_SIZE - 56,
        width: 300,
        height: 1,
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'master-page-number',
      type: 'text',
      parentId: 'master',
      properties: {
        x: left + SWATCH_LEFT,
        y: PAGE_FRAME_SIZE - 44,
        width: 300,
        text: 'Page {page}',
        textWrap: true,
        textAlign: 'center',
        fontSize: 14,
        fill: '#111111'
      }
    }
  ]
}

/**
 * Builds the print sample: two frames numbered as the pages of a PDF, the second with bleed, and a master that gives both a page number. Page 1 holds one line the ATS check passes and one it fails.
 * @returns The sample document.
 */
export const createPdfDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-5d0b8e13', 'Sample: PDF print', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Print pages' } },
    ...pageFrameOperations(0),
    ...pageFrameOperations(1),
    ...formattedTextOperations(),
    ...printColorOperations(),
    ...mixedScriptOperations(),
    ...atsOperations(),
    ...masterOperations(),
    { kind: 'update', id: 'page-1', patch: { masterId: 'master' } },
    { kind: 'update', id: 'page-2', patch: { masterId: 'master' } }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
