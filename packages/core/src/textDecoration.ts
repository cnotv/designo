import type { DesignNode } from './types.ts'

type DecoratedText = Pick<DesignNode, 'fontSize' | 'underline' | 'strikethrough'>

/** A filled box a line of text is underlined or struck through with. */
export interface DecorationRect {
  x: number
  y: number
  width: number
  height: number
}

// Fractions of the font size, close to what browsers draw for a typical font: a thin line a
// little below the baseline, and one through the middle of the lower-case letters.
const THICKNESS_EM = 1 / 14
const UNDERLINE_BELOW_BASELINE_EM = 0.12
const STRIKE_ABOVE_BASELINE_EM = 0.3
const MIN_THICKNESS = 1

/**
 * Tells whether a text draws any line over or under its letters.
 * @param node - The text node.
 * @returns True for an underline or a strikethrough.
 */
export const hasTextDecoration = (node: Pick<DesignNode, 'underline' | 'strikethrough'>): boolean =>
  node.underline === true || node.strikethrough === true

/**
 * Where the lines of a text's underline and strikethrough go, for renderers that draw them as
 * boxes. Underline comes first.
 * @param node - The text node.
 * @param line - One laid-out line: where it starts, how wide its ink is and its baseline.
 * @returns A box for each decoration the node has, in the node's own space.
 */
export const getTextDecorationRects = (
  node: DecoratedText,
  line: { x: number; width: number; baselineY: number }
): DecorationRect[] => {
  const height = Math.max(MIN_THICKNESS, node.fontSize * THICKNESS_EM)
  const box = (centreY: number): DecorationRect => ({
    x: line.x,
    y: centreY - height / 2,
    width: line.width,
    height
  })
  return [
    ...(node.underline === true
      ? [box(line.baselineY + node.fontSize * UNDERLINE_BELOW_BASELINE_EM + height / 2)]
      : []),
    ...(node.strikethrough === true
      ? [box(line.baselineY - node.fontSize * STRIKE_ABOVE_BASELINE_EM)]
      : [])
  ]
}

const isLetter = (character: string): boolean => /\p{L}|\p{N}/u.test(character)

// A letter whose other case is more than one character, such as the German sharp s in capitals,
// stays as typed: the text keeps its length, so spans and layout offsets still line up.
const sameLengthCase = (character: string, convert: (text: string) => string): string => {
  const converted = convert(character)
  return converted.length === character.length ? converted : character
}

/**
 * The text as it is drawn: in upper, lower or title case, character for character, so the
 * offsets of spans, lines and the caret stay valid for the stored text.
 * @param node - The text node.
 * @returns The text to lay out and draw.
 */
export const getDisplayText = (node: Pick<DesignNode, 'text' | 'textCase'>): string => {
  const { text, textCase = 'none' } = node
  if (textCase === 'uppercase') {
    return Array.from(text, (character) =>
      sameLengthCase(character, (value) => value.toUpperCase())
    ).join('')
  }
  if (textCase === 'lowercase') {
    return Array.from(text, (character) =>
      sameLengthCase(character, (value) => value.toLowerCase())
    ).join('')
  }
  if (textCase === 'capitalize') {
    // A letter that follows a letter or digit is inside a word; the first of each word is raised.
    const raised = [...text].reduce<{ written: string[]; inWord: boolean }>(
      ({ written, inWord }, character) => ({
        written: [
          ...written,
          inWord ? character : sameLengthCase(character, (value) => value.toUpperCase())
        ],
        inWord: isLetter(character) || (inWord && character === "'")
      }),
      { written: [], inWord: false }
    )
    return raised.written.join('')
  }
  return text
}
