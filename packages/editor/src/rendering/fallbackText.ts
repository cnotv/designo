import { getTextDecorationRects, type DesignNode } from '@designo/core'
import { layoutFallbackText } from './text/fallbackTextLayout.ts'
import { createBrowserFontStack } from './text/fontFamilyList.ts'
import { getSharedTextRuntime } from './text/sharedTextEngine.ts'
import { toTextLayoutRequest } from '@designo/text'
import type { TextBoxSize } from '../editing/types.ts'
import type { FallbackTextLayout, TextLayoutRequest } from '@designo/text'

type TextContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

// Used where a browser reports no font metrics, which the current ones all do.
const DEFAULT_ASCENT_RATIO = 0.8
const DEFAULT_DESCENT_RATIO = 0.2

type FallbackFace = Pick<
  TextLayoutRequest,
  'fontSize' | 'fontFamily' | 'fontWeight' | 'fontStyle' | 'letterSpacing'
>

const fallbackFont = (request: FallbackFace): string =>
  `${request.fontStyle} ${request.fontWeight} ${request.fontSize}px ${createBrowserFontStack(
    request.fontFamily,
    getSharedTextRuntime().library.getRegistry(request)
  )}`

// The browser applies the spacing to what it measures and paints, so the lines break where they
// are drawn. Where a context lacks it the text is drawn without, as the browser would.
const setFallbackFace = (context: TextContext, request: FallbackFace): void => {
  context.font = fallbackFont(request)
  context.letterSpacing = `${request.letterSpacing * request.fontSize}px`
}

/**
 * Lays text out with the browser measuring it, for the paths that draw with Canvas 2D.
 * @param context - Any 2D context; its font is set here.
 * @param request - What the text is and how it sits in its box.
 * @returns The lines and the box, with the same breaking and baselines as the shaped layout.
 */
export const layoutFallbackRequest = (
  context: TextContext,
  request: TextLayoutRequest
): FallbackTextLayout => {
  setFallbackFace(context, request)
  // The font's own ascent and descent, not the glyphs', so every line sits where CSS puts it.
  const metrics = context.measureText('x')
  return layoutFallbackText(
    {
      text: request.text,
      wrapWidth: request.wrapWidth,
      alignment: request.alignment,
      fontSize: request.fontSize,
      lineHeight: request.lineHeight,
      ascent: metrics.fontBoundingBoxAscent ?? request.fontSize * DEFAULT_ASCENT_RATIO,
      descent: metrics.fontBoundingBoxDescent ?? request.fontSize * DEFAULT_DESCENT_RATIO
    },
    (text) => context.measureText(text).width
  )
}

// Shadow offsets are in device pixels, so they follow the zoom the context is already drawn at.
const applyTextShadow = (context: TextContext, node: DesignNode): void => {
  if (!node.shadow) return
  const { a, b } = context.getTransform()
  const scale = Math.hypot(a, b)
  context.shadowColor = node.shadow.color
  context.shadowBlur = node.shadow.blur * 2 * scale
  context.shadowOffsetX = node.shadow.x * scale
  context.shadowOffsetY = node.shadow.y * scale
}

/**
 * Paints a text node's lines with its box's top-left corner at the origin, honouring its
 * alignment, line height and wrap width as the shaped layout does.
 * @param context - A 2D context, already moved to the node's origin.
 * @param node - The text node.
 * @param layout - The node's fallback layout, when the caller has already worked it out.
 */
export const paintText = (
  context: TextContext,
  node: DesignNode,
  layout: FallbackTextLayout = layoutFallbackRequest(context, toTextLayoutRequest(node))
): void => {
  context.fillStyle = node.fill ?? '#000000'
  setFallbackFace(context, node)
  context.textBaseline = 'alphabetic'
  // Alignment is the layout's, so the line's x is where it starts whatever the direction.
  context.textAlign = 'left'
  const hasOutline = node.stroke !== null && node.strokeWidth > 0
  // The shadow is cast once, by the outline when there is one, or the fill alone otherwise.
  if (!hasOutline) applyTextShadow(context, node)
  if (hasOutline) {
    // Drawn under the fill, so only the half of the stroke outside the glyph shows.
    applyTextShadow(context, node)
    context.strokeStyle = node.stroke ?? '#000000'
    context.lineWidth = node.strokeWidth
    context.lineJoin = 'round'
    layout.lines.forEach((line) => context.strokeText(line.text, line.x, line.baselineY))
    context.shadowColor = 'transparent'
  }
  layout.lines.forEach((line) => context.fillText(line.text, line.x, line.baselineY))
  layout.lines
    .flatMap((line) => getTextDecorationRects(node, line))
    .forEach((rect) => context.fillRect(rect.x, rect.y, rect.width, rect.height))
  context.shadowColor = 'transparent'
}

const measuringCell: { context?: OffscreenCanvasRenderingContext2D | null } = {}

// Made on first use, so importing this module needs no canvas.
const getMeasuringContext = (): OffscreenCanvasRenderingContext2D | null => {
  if (measuringCell.context === undefined && typeof OffscreenCanvas === 'function') {
    measuringCell.context = new OffscreenCanvas(1, 1).getContext('2d')
  }
  return measuringCell.context ?? null
}

/**
 * Sizes a text box with the browser measuring it, for text the shaped layout cannot size yet.
 * @param request - The text and how it sits in its box.
 * @returns The box, or undefined where there is no canvas to measure with.
 */
export const measureFallbackTextBox = (request: TextLayoutRequest): TextBoxSize | undefined => {
  const context = getMeasuringContext()
  if (!context) return undefined
  const { width, height } = layoutFallbackRequest(context, request)
  return { width, height }
}
