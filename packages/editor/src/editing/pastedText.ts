import type { DesignNode, TextSpan } from '@designo/core'
import { applySpanStyle, remapSpansForEdit } from './textSpanEditing.ts'
import type { PastedNode } from './types.ts'

type Style = Omit<TextSpan, 'start' | 'end'>
type Base = Pick<DesignNode, 'fontFamily' | 'fontSize' | 'fontWeight' | 'fontStyle' | 'fill'>

const BLOCK_TAGS = new Set(['p', 'div', 'li', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const PIXELS_PER_POINT = 4 / 3
const BOLD = 700
const REGULAR = 400
const HEX_RADIX = 16

const toHex = (channel: string): string => Number(channel).toString(HEX_RADIX).padStart(2, '0')

const readColor = (value: string): string | undefined => {
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(value)
  if (rgb) return `#${toHex(rgb[1] ?? '0')}${toHex(rgb[2] ?? '0')}${toHex(rgb[3] ?? '0')}`
  return /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : undefined
}

const readWeight = (value: string): number | undefined =>
  value === 'bold' ? BOLD : value === 'normal' ? REGULAR : Number(value) || undefined

const readSize = (value: string): number | undefined => {
  const size = /^([\d.]+)(px|pt)$/.exec(value)
  return size ? Number(size[1]) * (size[2] === 'pt' ? PIXELS_PER_POINT : 1) : undefined
}

const readFamily = (value: string): string | undefined => value.trim() || undefined

const TAG_STYLES: Record<string, Style> = {
  b: { fontWeight: BOLD },
  strong: { fontWeight: BOLD },
  i: { fontStyle: 'italic' },
  em: { fontStyle: 'italic' },
  h1: { fontWeight: BOLD },
  h2: { fontWeight: BOLD },
  h3: { fontWeight: BOLD }
}

const readFontStyle = (value: string | undefined): Style =>
  value === 'italic' || value === 'normal' ? { fontStyle: value } : {}

const readInlineStyle = (style: Readonly<Record<string, string>>): Style => {
  const family = readFamily(style['font-family'] ?? '')
  const size = readSize(style['font-size'] ?? '')
  const weight = readWeight(style['font-weight'] ?? '')
  const fill = readColor(style['color'] ?? '')
  return {
    ...(family && { fontFamily: family }),
    ...(size && { fontSize: size }),
    ...(weight && { fontWeight: weight }),
    ...readFontStyle(style['font-style']),
    ...(fill && { fill })
  }
}

interface Collected {
  text: string
  spans: TextSpan[]
}

const shiftSpans = (spans: readonly TextSpan[], by: number): TextSpan[] =>
  spans.map((span) => ({ ...span, start: span.start + by, end: span.end + by }))

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'"
}
const INVISIBLE_CHARACTERS = new Set([0xad, 0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x7f])
const LINE_BREAK = 0x0a
const FIRST_PRINTABLE = 0x20

// Control characters other than the line break, plus the zero width ones and the soft hyphen.
const isInvisible = (character: string): boolean => {
  const code = character.codePointAt(0) ?? FIRST_PRINTABLE
  return INVISIBLE_CHARACTERS.has(code) || (code < FIRST_PRINTABLE && code !== LINE_BREAK)
}

/**
 * Takes the characters out of pasted text that only come from markup or the source app: invisible
 * characters, non breaking spaces and entities that were escaped twice.
 * @param value - The pasted text.
 * @returns The text as the words read.
 */
export const cleanPastedText = (value: string): string =>
  [
    ...value
      .replaceAll(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)
      .replaceAll('\u00A0', ' ')
  ]
    .filter((character) => !isInvisible(character))
    .join('')

const collectText = (done: Collected, value: string, inherited: Style): Collected => {
  const text = cleanPastedText(value).replaceAll(/\s+/g, ' ')
  const start = done.text.length
  return {
    text: done.text + text,
    spans: text ? [...done.spans, { start, end: start + text.length, ...inherited }] : done.spans
  }
}

const collect = (nodes: readonly PastedNode[], inherited: Style): Collected =>
  nodes.reduce<Collected>(
    (done, node) => {
      if (node.kind === 'text') return collectText(done, node.text, inherited)
      const inner = collect(node.children, {
        ...inherited,
        ...TAG_STYLES[node.tag],
        ...readInlineStyle(node.style)
      })
      const isBreak = node.tag === 'br'
      const needsBreak =
        (BLOCK_TAGS.has(node.tag) || isBreak) && done.text && !done.text.endsWith('\n')
      const separator = needsBreak ? '\n' : ''
      return {
        text: done.text + separator + inner.text + (isBreak && !separator ? '\n' : ''),
        spans: [...done.spans, ...shiftSpans(inner.spans, done.text.length + separator.length)]
      }
    },
    { text: '', spans: [] }
  )

const STYLE_KEYS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fill'] as const

// A property the span repeats from the node needs no span.
const withoutNodeDefaults = (span: TextSpan, base: Base): TextSpan => ({
  start: span.start,
  end: span.end,
  ...Object.fromEntries(
    STYLE_KEYS.filter((key) => span[key] !== undefined && span[key] !== base[key]).map((key) => [
      key,
      span[key]
    ])
  )
})

const hasStyle = (span: TextSpan): boolean => Object.keys(span).length > 2

/**
 * Turns pasted HTML into plain text with spans for the formatting it carried: weight, style,
 * colour, size and family. Whatever matches the text node's own values is left out.
 * @param nodes - The pasted HTML, as the tree the editor reads.
 * @param base - The text node's own properties, so a span only holds what differs.
 * @returns The text and its spans, in order.
 */
export const readPastedText = (
  nodes: readonly PastedNode[],
  base: Base
): { text: string; spans: TextSpan[] } => {
  const { text, spans } = collect(nodes, {})
  return { text, spans: spans.map((span) => withoutNodeDefaults(span, base)).filter(hasStyle) }
}

const CLEAR_ALL = {
  fontFamily: null,
  fontSize: null,
  fontWeight: null,
  fontStyle: null,
  fill: null
}

/**
 * Puts pasted text over a selection: the text around it keeps its spans, and the pasted words
 * bring their own, none borrowed from the span the caret was in.
 * @param text - The text before the paste.
 * @param spans - Its spans.
 * @param range - The selected characters the paste replaces.
 * @param pasted - The pasted text and its spans.
 * @returns The new text, its spans and where the caret goes.
 */
export const insertPastedText = (
  text: string,
  spans: readonly TextSpan[],
  range: { start: number; end: number },
  pasted: { text: string; spans: readonly TextSpan[] }
): { text: string; spans: TextSpan[]; caret: number } => {
  const next = text.slice(0, range.start) + pasted.text + text.slice(range.end)
  const caret = range.start + pasted.text.length
  const around = applySpanStyle(remapSpansForEdit(spans, text, next), range.start, caret, CLEAR_ALL)
  const own = pasted.spans.map((span) => ({
    ...span,
    start: span.start + range.start,
    end: span.end + range.start
  }))
  return {
    text: next,
    spans: [...around, ...own].toSorted((first, second) => first.start - second.start),
    caret
  }
}
