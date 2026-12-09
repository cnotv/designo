import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation,
  type TextSpan
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const LEFT = 40
const ROW_TOP = 40
const ROW_STEP = 56

interface FormattedLine {
  id: string
  text: string
  /** The words that differ, with how they differ; spans are found by the words so editing the line cannot misplace them. */
  words: readonly { word: string; style: Omit<TextSpan, 'start' | 'end'> }[]
}

const LINES: readonly FormattedLine[] = [
  {
    id: 'weight',
    text: 'One bold word inside a regular line.',
    words: [{ word: 'bold', style: { fontWeight: 700 } }]
  },
  {
    id: 'style',
    text: 'An italic word and a coloured word share it.',
    words: [
      { word: 'italic', style: { fontStyle: 'italic' } },
      { word: 'coloured', style: { fill: '#d62828' } }
    ]
  },
  {
    id: 'size',
    text: 'A much larger word makes its line taller.',
    words: [{ word: 'larger', style: { fontSize: 32 } }]
  },
  {
    id: 'paste',
    text: 'Paste formatted text here to keep its bold and colour.',
    words: [{ word: 'Paste', style: { fontWeight: 700, fill: '#2a6fdb' } }]
  },
  {
    id: 'family',
    text: 'A serif word in a sans serif line.',
    words: [{ word: 'serif', style: { fontFamily: "'Playfair Display', serif" } }]
  }
]

const toSpans = (line: FormattedLine): TextSpan[] =>
  line.words
    .map(({ word, style }) => ({
      start: line.text.indexOf(word),
      end: line.text.indexOf(word) + word.length,
      ...style
    }))
    .toSorted((first, second) => first.start - second.start)

const lineOperations = (): DesignOperation[] =>
  LINES.map((line, index): DesignOperation => ({
    kind: 'create',
    id: `format-${line.id}`,
    type: 'text',
    parentId: 'format',
    properties: {
      name: line.text.slice(0, 40),
      x: LEFT,
      y: ROW_TOP + index * ROW_STEP,
      text: line.text,
      fontSize: 18,
      fill: '#222222',
      spans: toSpans(line)
    }
  }))

/**
 * Builds the sample for formatting part of a text: each line has one word in its own weight, style,
 * colour, size or font family. Double click a line, select a word and change it with the toolbar
 * or Cmd or Ctrl with B and I.
 * @returns The sample document.
 */
export const createTextFormattingDocument = (): DesignDocument => {
  const result = applyOperations(
    createDocument('file-7b2e4d19', 'Sample: text formatting', 'format'),
    [createBackgroundOperation('format', '#f1f4fb'), ...lineOperations()]
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
