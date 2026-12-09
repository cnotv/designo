import type { DesignNode, TextSpan } from '@designo/core'
import { splitIntoStyledRuns } from './textSpanEditing.ts'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

const escapeHtml = (text: string): string =>
  text.replaceAll(/["&<>]/g, (character) => ESCAPES[character] ?? character)

const STYLE_KEYS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fill'] as const

// Only the properties that hold a value, so a null fill or a missing one in a span never hides the layer's.
const pickStyle = (source: Partial<Record<(typeof STYLE_KEYS)[number], unknown>> | undefined) =>
  Object.fromEntries(
    STYLE_KEYS.filter((key) => source?.[key] !== undefined && source[key] !== null).map((key) => [
      key,
      source?.[key]
    ])
  )

const PROPERTY_CSS: [keyof TextSpan, string][] = [
  ['fontFamily', 'font-family'],
  ['fontSize', 'font-size'],
  ['fontWeight', 'font-weight'],
  ['fontStyle', 'font-style'],
  ['fill', 'color']
]

const toCss = (style: Partial<TextSpan>): string =>
  PROPERTY_CSS.filter(([key]) => style[key] !== undefined)
    .map(([key, css]) => `${css}:${key === 'fontSize' ? `${style[key]}px` : style[key]}`)
    .join(';')

// A span leaves out what the layer sets, so each run is written with the two merged.
const resolveRunStyle = (node: DesignNode, span: TextSpan | undefined): Partial<TextSpan> => {
  const merged = { ...pickStyle(node), ...pickStyle(span) }
  return merged
}

const toHtml = (node: DesignNode): string => {
  const runs = splitIntoStyledRuns(node.text, node.spans ?? [])
  const inner = runs
    .map(
      (run) =>
        `<span style="${escapeHtml(toCss(resolveRunStyle(node, run.span)))}">${escapeHtml(run.text)}</span>`
    )
    .join('')
  return `<p>${inner}</p>`
}

/**
 * What a copy of text layers puts on the system clipboard for other apps and for the text box:
 * their words as plain text, and as HTML that keeps each layer's font and its spans.
 * @param nodes - The copied layers.
 * @returns The plain text and HTML, or undefined when no copied layer is a text.
 */
export const createClipboardText = (
  nodes: readonly DesignNode[]
): { plain: string; html: string } | undefined => {
  const texts = nodes.filter((node) => node.type === 'text' && node.text)
  return texts.length === 0
    ? undefined
    : { plain: texts.map((node) => node.text).join('\n'), html: texts.map(toHtml).join('') }
}
