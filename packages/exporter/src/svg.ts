import {
  getCornerRadii,
  getMaskOf,
  getDisplayText,
  hasTextDecoration,
  getStrokeDashPattern,
  getStrokeOutlinePath,
  hasSeparateStrokeOutline,
  getRoundedBoxPath,
  hasUniformCorners,
  DEFAULT_NODE_PROPERTIES,
  getChildren,
  getEffectReach,
  expandFills,
  getFillGradient,
  hasLayerEffects,
  getGradientLine,
  getPaintOrder,
  withFontSubstitutes,
  type DesignDocument,
  type DesignNode,
  type Gradient,
  type ImageFit,
  type TextAlign,
  type TextSpan
} from '@designo/core'
import { groupGlyphOutlinesByFill } from './glyphOutlines.ts'
import type { Bounds, OutlinedGlyph, SvgExportOptions, TextLineRange } from './types.ts'
import { boundsOverlap, getPaintReach, intersectBounds, toNodeSpace } from './visibleRegion.ts'

// Where a line is anchored across the node's width. Left sets no attribute, so a left-aligned
// node is written exactly as it was before alignment existed.
const TEXT_ANCHORS: Record<TextAlign, { attribute: string | undefined; widthShare: number }> = {
  left: { attribute: undefined, widthShare: 0 },
  center: { attribute: 'middle', widthShare: 0.5 },
  right: { attribute: 'end', widthShare: 1 },
  // ponytail: SVG has no justification and resvg ignores textLength, so a justified text is drawn
  // left aligned. Measure each line and set word-spacing if screenshots must justify.
  justify: { attribute: undefined, widthShare: 0 }
}
const DEGREES_TO_RADIANS = Math.PI / 180
const COORDINATE_DECIMALS = 3
const TAB = 0x9
const LINE_FEED = 0xa
const CARRIAGE_RETURN = 0xd
const FIRST_PRINTABLE = 0x20
const LAST_BEFORE_SURROGATES = 0xd7ff
const FIRST_AFTER_SURROGATES = 0xe000
const LAST_BASIC_CHARACTER = 0xfffd
const FIRST_SUPPLEMENTARY_CHARACTER = 0x10000
const EMPTY_PAGE_BOUNDS: Bounds = { x: 0, y: 0, width: 1, height: 1 }

const formatNumber = (value: number): string => String(Number(value.toFixed(COORDINATE_DECIMALS)))

// XML 1.0 allows tab, newline, carriage return and the ranges below; anything else, such as a
// control character an agent pasted in, makes the parser refuse the whole document.
const isXmlCharacter = (character: string): boolean => {
  const codePoint = character.codePointAt(0) ?? 0
  return (
    codePoint === TAB ||
    codePoint === LINE_FEED ||
    codePoint === CARRIAGE_RETURN ||
    (codePoint >= FIRST_PRINTABLE && codePoint <= LAST_BEFORE_SURROGATES) ||
    (codePoint >= FIRST_AFTER_SURROGATES && codePoint <= LAST_BASIC_CHARACTER) ||
    codePoint >= FIRST_SUPPLEMENTARY_CHARACTER
  )
}

const escapeXml = (value: string): string =>
  [...value]
    .filter(isXmlCharacter)
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

const toClipId = (nodeId: string): string => `clip-${nodeId.replaceAll(/[^\w-]/g, '-')}`

const centerOf = (node: DesignNode): { x: number; y: number } => ({
  x: node.x + node.width / 2,
  y: node.y + node.height / 2
})

/**
 * The box a node covers once rotated about its centre.
 * @param node - The node to measure.
 * @returns The enclosing axis-aligned box.
 */
const getRotatedBounds = (node: DesignNode): Bounds => {
  const radians = node.rotation * DEGREES_TO_RADIANS
  const cosine = Math.abs(Math.cos(radians))
  const sine = Math.abs(Math.sin(radians))
  const width = node.width * cosine + node.height * sine
  const height = node.width * sine + node.height * cosine
  const center = centerOf(node)
  const reach = hasFilter(node) || castsOwnShadow(node) ? getEffectReach(node) : 0
  return {
    x: center.x - width / 2 - reach,
    y: center.y - height / 2 - reach,
    width: width + reach * 2,
    height: height + reach * 2
  }
}

const unionBounds = (boxes: readonly Bounds[]): Bounds => {
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * The box an export of a node covers: a page's visible content, any other node as rotated, with
 * what its blur and shadow reach.
 * @param document - The document to read.
 * @param node - The node to measure.
 * @returns The box, in the page's coordinates.
 */
export const getExportBounds = (document: DesignDocument, node: DesignNode): Bounds => {
  if (node.type !== 'page') return getRotatedBounds(node)
  const descendants = getPaintOrder(document, node.id)
  return descendants.length === 0
    ? EMPTY_PAGE_BOUNDS
    : unionBounds(descendants.map((descendant) => getRotatedBounds(descendant)))
}

const toGradientId = (nodeId: string): string => `gradient-${nodeId.replaceAll(/[^\w-]/g, '-')}`
const toEffectsId = (nodeId: string): string => `effects-${nodeId.replaceAll(/[^\w-]/g, '-')}`

const renderStops = (gradient: Gradient): string =>
  gradient.stops
    .map(
      (stop) =>
        `<stop offset="${formatNumber(stop.offset)}" stop-color="${escapeXml(stop.color)}"/>`
    )
    .join('')

// A linear gradient is placed in the node's space, so a rotated node turns its gradient with it
// and a box that is not square keeps the angle; a radial one fills the box's inscribed ellipse.
const renderGradientDefinition = (node: DesignNode, gradient: Gradient): string => {
  const id = toGradientId(node.id)
  if (gradient.kind === 'radial') {
    return `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5">${renderStops(gradient)}</radialGradient>`
  }
  const line = getGradientLine(node, gradient)
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${formatNumber(node.x + line.startX)}" y1="${formatNumber(node.y + line.startY)}" x2="${formatNumber(node.x + line.endX)}" y2="${formatNumber(node.y + line.endY)}">${renderStops(gradient)}</linearGradient>`
}

/**
 * Whether a node is drawn through a filter: it takes blur and shadow, and has one. A PDF cannot
 * draw these, so its writer draws such a node as an image.
 * @param node - The node to check.
 * @returns True for a rectangle or ellipse with a blur or a shadow.
 */
export const hasFilter = (node: DesignNode): boolean =>
  hasLayerEffects(node) && (node.blur > 0 || node.shadow !== null)

/**
 * Whether a frame casts a shadow. It is drawn on the frame's own background rectangle, never on
 * the group, which would shadow the children it clips as well.
 * @param node - The node to check.
 * @returns True for a frame with a shadow.
 */
const castsFrameShadow = (node: DesignNode): boolean =>
  node.type === 'frame' && node.shadow !== null

const castsTextShadow = (node: DesignNode): boolean => node.type === 'text' && node.shadow !== null

const castsOwnShadow = (node: DesignNode): boolean =>
  castsFrameShadow(node) || castsTextShadow(node)

// The region reaches past the box by what the effects can paint, or the filter would cut a soft
// edge short. The shadow is cast by the sharp shape, and the blur only softens the shape itself.
const renderFilterDefinition = (node: DesignNode): string => {
  const reach = getEffectReach(node)
  const region = `filterUnits="userSpaceOnUse" x="${formatNumber(node.x - reach)}" y="${formatNumber(node.y - reach)}" width="${formatNumber(node.width + reach * 2)}" height="${formatNumber(node.height + reach * 2)}"`
  const body =
    hasLayerEffects(node) && node.blur > 0
      ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${formatNumber(node.blur)}" result="body"/>`
      : '<feMerge result="body"><feMergeNode in="SourceGraphic"/></feMerge>'
  const shadow = node.shadow
    ? `<feGaussianBlur in="SourceAlpha" stdDeviation="${formatNumber(node.shadow.blur)}" result="softened"/><feOffset in="softened" dx="${formatNumber(node.shadow.x)}" dy="${formatNumber(node.shadow.y)}" result="moved"/><feFlood flood-color="${escapeXml(node.shadow.color)}"/><feComposite in2="moved" operator="in" result="shadow"/><feMerge><feMergeNode in="shadow"/><feMergeNode in="body"/></feMerge>`
    : ''
  return `<filter id="${toEffectsId(node.id)}" ${region}>${body}${shadow}</filter>`
}

/**
 * The `defs` a node's gradient and filter need, written ahead of the node.
 * @param node - The node about to be drawn.
 * @returns A `defs` element, or an empty string when the node needs none.
 */
const renderDefinitions = (node: DesignNode): string => {
  const gradient = getFillGradient(node)
  const parts = [
    ...(gradient ? [renderGradientDefinition(node, gradient)] : []),
    ...(hasFilter(node) || castsOwnShadow(node) ? [renderFilterDefinition(node)] : [])
  ]
  return parts.length === 0 ? '' : `<defs>${parts.join('')}</defs>`
}

const paintAttributes = (node: DesignNode): string =>
  [
    `fill="${getFillGradient(node) ? `url(#${toGradientId(node.id)})` : node.fill === null ? 'none' : escapeXml(node.fill)}"`,
    // A dashed or off-centre stroke is its own element: see renderStrokeOverlay.
    ...(node.stroke === null || hasSeparateStrokeOutline(node)
      ? []
      : [
          `stroke="${escapeXml(node.stroke)}"`,
          `stroke-width="${formatNumber(node.strokeWidth)}"`,
          // A text outline sits behind the letters, so only its outer half shows.
          ...(node.type === 'text' ? ['paint-order="stroke"', 'stroke-linejoin="round"'] : [])
        ])
  ].join(' ')

// SVG strokes a shape on its own edge and cannot dash a rect's corners or put the line inside, so
// the line is a path on the outline it is centred on, drawn over the shape's fill.
const renderStrokeOverlay = (node: DesignNode): string => {
  if (!hasSeparateStrokeOutline(node) || node.stroke === null) return ''
  const dash = getStrokeDashPattern(node)
  return `<path ${joinAttributes([
    `d="${getStrokeOutlinePath(node)}"`,
    'fill="none"',
    `stroke="${escapeXml(node.stroke)}"`,
    `stroke-width="${formatNumber(node.strokeWidth)}"`,
    ...(dash.length > 0 ? [`stroke-dasharray="${dash.map(formatNumber).join(' ')}"`] : [])
  ])}/>`
}

// The fill and the overlay share one group, which carries the opacity, filter and turn once.
const renderWithStroke = (
  node: DesignNode,
  renderFill: (extraAttributes: readonly string[]) => string
): string =>
  hasSeparateStrokeOutline(node)
    ? wrapInGroup(
        presentationAttributes(node),
        `${renderFill([paintAttributes(node)])}${renderStrokeOverlay(node)}`
      )
    : renderFill([paintAttributes(node), ...presentationAttributes(node)])

const rotationAttributes = (node: DesignNode): string[] => {
  const center = centerOf(node)
  return node.rotation === 0
    ? []
    : [
        `transform="rotate(${formatNumber(node.rotation)} ${formatNumber(center.x)} ${formatNumber(center.y)})"`
      ]
}

const presentationAttributes = (node: DesignNode): string[] => [
  ...(node.opacity === 1 ? [] : [`opacity="${formatNumber(node.opacity)}"`]),
  ...(hasFilter(node) || castsTextShadow(node) ? [`filter="url(#${toEffectsId(node.id)})"`] : []),
  ...(node.blendMode === 'normal' || !hasLayerEffects(node)
    ? []
    : [`style="mix-blend-mode:${node.blendMode}"`]),
  ...rotationAttributes(node)
]

const joinAttributes = (attributes: readonly string[]): string => attributes.join(' ')

const renderRectangleOutline = (node: DesignNode, extraAttributes: readonly string[]): string => {
  const radii = getCornerRadii(node)
  return hasUniformCorners(radii)
    ? `<rect ${joinAttributes([...roundedRectangleAttributes(node), ...extraAttributes])}/>`
    : `<path ${joinAttributes([`d="${getRoundedBoxPath(node, radii)}"`, ...extraAttributes])}/>`
}

const roundedRectangleAttributes = (node: DesignNode): string[] => [
  `x="${formatNumber(node.x)}"`,
  `y="${formatNumber(node.y)}"`,
  `width="${formatNumber(node.width)}"`,
  `height="${formatNumber(node.height)}"`,
  ...(node.cornerRadius > 0
    ? [`rx="${formatNumber(node.cornerRadius)}"`, `ry="${formatNumber(node.cornerRadius)}"`]
    : [])
]

const renderRectangleShape = (node: DesignNode, extraAttributes: readonly string[]): string =>
  renderRectangleOutline(node, extraAttributes)

const renderEllipseShape = (node: DesignNode, extraAttributes: readonly string[]): string => {
  const center = centerOf(node)
  return `<ellipse ${joinAttributes([
    `cx="${formatNumber(center.x)}"`,
    `cy="${formatNumber(center.y)}"`,
    `rx="${formatNumber(node.width / 2)}"`,
    `ry="${formatNumber(node.height / 2)}"`,
    ...extraAttributes
  ])}/>`
}

const renderEllipse = (node: DesignNode): string =>
  `${renderDefinitions(node)}${renderWithStroke(node, (extraAttributes) => renderEllipseShape(node, extraAttributes))}`

// The outline is in the node's own space, so it is moved to the node's position; the turn sits on
// the outer group, about the centre of the box, as it does for every other shape.
const renderPath = (node: DesignNode): string =>
  wrapInGroup(
    presentationAttributes(node),
    `<path transform="translate(${formatNumber(node.x)} ${formatNumber(node.y)})" d="${escapeXml(node.pathData)}" ${paintAttributes(node)}/>`
  )

// A list's lines sit past the marker, so the box they align in starts there.
const getListIndent = (node: DesignNode): number =>
  node.listStyle === 'none' ? 0 : node.listIndent * node.fontSize

const getTextAnchorX = (node: DesignNode): number =>
  node.x +
  getListIndent(node) +
  (node.width - getListIndent(node)) * TEXT_ANCHORS[node.textAlign].widthShare

// The editor centres a line's glyphs in its line box, so a taller line box moves the first line
// down by half of the extra. SVG has no line box, so the same move is made to the baseline.
const getFirstLineOffset = (node: DesignNode): number =>
  ((node.lineHeight - DEFAULT_NODE_PROPERTIES.lineHeight) * node.fontSize) / 2

// Where a line's text sits, from the top of the box: its alphabetic baseline when the font's
// metrics are known, placed as the editor places it (the line box centred on the font's ascent
// and descent), or the top of the line, hanging, when they are not.
const lineOffsets = (
  node: DesignNode,
  options: SvgExportOptions
): { firstLine: number; hanging: boolean } => {
  const metrics = options.getFontMetrics?.(node)
  if (!metrics) return { firstLine: getFirstLineOffset(node), hanging: true }
  const lineHeight = node.fontSize * node.lineHeight
  const ascent = (metrics.ascender / metrics.unitsPerEm) * node.fontSize
  const descent = (-metrics.descender / metrics.unitsPerEm) * node.fontSize
  return { firstLine: (lineHeight - ascent - descent) / 2 + ascent, hanging: false }
}

// A fixed-width node wraps where the layout engine says; any other breaks at its line breaks.
const splitIntoLines = (node: DesignNode, options: SvgExportOptions): string[] => {
  const ranges = node.textWrap ? options.getTextLines?.(node) : undefined
  return ranges
    ? ranges.map((range) => getDisplayText(node).slice(range.start, range.end))
    : getDisplayText(node).split('\n')
}

const toLineRanges = (node: DesignNode, options: SvgExportOptions): TextLineRange[] => {
  const ranges = node.textWrap ? options.getTextLines?.(node) : undefined
  if (ranges) return [...ranges]
  return getDisplayText(node)
    .split('\n')
    .map((line, index, lines) => {
      const start = lines
        .slice(0, index)
        .reduce((total, previous) => total + previous.length + 1, 0)
      return { start, end: start + line.length }
    })
}

const getSpanAttributes = (span: TextSpan): string[] =>
  [
    span.fontFamily === undefined
      ? undefined
      : `font-family="${escapeXml(withFontSubstitutes(span.fontFamily))}"`,
    span.fontSize === undefined ? undefined : `font-size="${formatNumber(span.fontSize)}"`,
    span.fontWeight === undefined ? undefined : `font-weight="${formatNumber(span.fontWeight)}"`,
    span.fontStyle === undefined ? undefined : `font-style="${span.fontStyle}"`,
    span.fill === undefined ? undefined : `fill="${escapeXml(span.fill)}"`
  ].filter((attribute) => attribute !== undefined)

// A line is cut where a span starts or ends, and each part carries the span's own style.
const renderLineSegments = (node: DesignNode, range: TextLineRange): string => {
  const cuts = [
    ...new Set([range.start, range.end, ...node.spans.flatMap((span) => [span.start, span.end])])
  ]
    .filter((cut) => cut >= range.start && cut <= range.end)
    .toSorted((first, second) => first - second)
  return cuts
    .slice(1)
    .map((end, index) => {
      const start = cuts[index] ?? range.start
      const span = node.spans.find((candidate) => candidate.start <= start && end <= candidate.end)
      const attributes = span ? getSpanAttributes(span) : []
      const text = escapeXml(getDisplayText(node).slice(start, end))
      return attributes.length === 0 ? text : `<tspan ${attributes.join(' ')}>${text}</tspan>`
    })
    .join('')
}

const getListMarker = (node: DesignNode, range: TextLineRange): string | undefined => {
  const startsParagraph = range.start === 0 || node.text[range.start - 1] === '\n'
  if (node.listStyle === 'none' || !startsParagraph) return undefined
  const paragraphNumber = node.text.slice(0, range.start).split('\n').length
  return node.listStyle === 'bullet' ? '\u2022' : `${paragraphNumber}.`
}

// The largest size in a line: the node's, or a span's that overlaps the line.
const getLineFontSize = (node: DesignNode, range: TextLineRange): number =>
  Math.max(
    node.fontSize,
    ...node.spans
      .filter((span) => span.start < range.end && span.end > range.start)
      .map((span) => span.fontSize ?? 0)
  )

// Rich text places every line itself, because a marker needs a position of its own.
const renderRichTextContent = (node: DesignNode, options: SvgExportOptions): string => {
  const { firstLine } = lineOffsets(node, options)
  const ranges = toLineRanges(node, options)
  const sizes = ranges.map((range) => getLineFontSize(node, range))
  return ranges
    .map((range, index) => {
      // A line is as tall as its largest text, and its baseline sits in it in proportion.
      const top = sizes.slice(0, index).reduce((total, size) => total + size * node.lineHeight, 0)
      const y = formatNumber(
        node.y + top + (firstLine * (sizes[index] ?? node.fontSize)) / node.fontSize
      )
      const marker = getListMarker(node, range)
      const markerTspan =
        marker === undefined
          ? ''
          : `<tspan x="${formatNumber(node.x)}" y="${y}" text-anchor="start">${marker}</tspan>`
      const line =
        range.start === range.end
          ? ''
          : `<tspan x="${formatNumber(getTextAnchorX(node))}" y="${y}">${renderLineSegments(node, range)}</tspan>`
      return markerTspan + line
    })
    .join('')
}

// Each line sets its own y instead of a dy from the line before: an empty tspan contributes
// nothing, so a blank line carried by dy would vanish and the paragraphs would close up.
const renderTextContent = (node: DesignNode, options: SvgExportOptions): string => {
  if (node.spans.length > 0 || node.listStyle !== 'none') {
    return renderRichTextContent(node, options)
  }
  const lines = splitIntoLines(node, options)
  if (lines.length === 1) return escapeXml(lines[0] ?? '')
  const lineHeight = node.fontSize * node.lineHeight
  const { firstLine } = lineOffsets(node, options)
  return lines
    .flatMap((line, index) =>
      line === ''
        ? []
        : [
            `<tspan x="${formatNumber(getTextAnchorX(node))}" y="${formatNumber(node.y + firstLine + index * lineHeight)}">${escapeXml(line)}</tspan>`
          ]
    )
    .join('')
}

// Written only when they differ from the defaults, so a plain text is written as it always was.
// The weight and style are also what picks the face when a renderer has the family's own files.
const textStyleAttributes = (node: DesignNode): string[] => [
  ...(node.fontWeight === DEFAULT_NODE_PROPERTIES.fontWeight
    ? []
    : [`font-weight="${formatNumber(node.fontWeight)}"`]),
  ...(node.fontStyle === 'normal' ? [] : [`font-style="${node.fontStyle}"`]),
  ...(hasTextDecoration(node)
    ? [
        `text-decoration="${[node.underline === true ? 'underline' : '', node.strikethrough === true ? 'line-through' : ''].filter(Boolean).join(' ')}"`
      ]
    : []),
  ...(node.letterSpacing === 0
    ? []
    : [`letter-spacing="${formatNumber(node.letterSpacing * node.fontSize)}"`])
]

const textAnchorAttributes = (node: DesignNode): string[] => {
  const { attribute } = TEXT_ANCHORS[node.textAlign]
  return attribute === undefined ? [] : [`text-anchor="${attribute}"`]
}

// A span's colour is a path of its own; the rest takes the node's paint from the group.
const renderTextOutlines = (node: DesignNode, glyphs: readonly OutlinedGlyph[]): string => {
  const paths = [...groupGlyphOutlinesByFill(glyphs, node)]
    .filter(([, pathData]) => pathData !== '')
    .map(([fill, pathData]) =>
      fill === undefined
        ? `<path d="${pathData}"/>`
        : `<path d="${pathData}" fill="${escapeXml(fill)}"/>`
    )
  return `<g ${joinAttributes([paintAttributes(node), ...presentationAttributes(node)])}>${paths.join('')}</g>`
}

const renderText = (node: DesignNode, options: SvgExportOptions): string => {
  // Outlined glyphs carry no line geometry, so a decorated text stays SVG text, which can underline.
  const glyphs = hasTextDecoration(node) ? undefined : options.getTextGlyphs?.(node)
  if (glyphs) return renderTextOutlines(node, glyphs)
  const { firstLine, hanging } = lineOffsets(node, options)
  return `<text ${joinAttributes([
    `x="${formatNumber(getTextAnchorX(node))}"`,
    `y="${formatNumber(node.y + firstLine)}"`,
    `font-family="${escapeXml(options.resolveFontFamily?.(node) ?? withFontSubstitutes(node.fontFamily))}"`,
    `font-size="${formatNumber(node.fontSize)}"`,
    ...textStyleAttributes(node),
    ...textAnchorAttributes(node),
    ...(hanging ? ['dominant-baseline="hanging"'] : []),
    paintAttributes(node),
    ...presentationAttributes(node)
  ])}>${renderTextContent(node, options)}</text>`
}

// An svg image is clipped to its own box, which is what fill needs.
const IMAGE_ASPECT_RATIO: Record<ImageFit, string> = {
  stretch: 'none',
  fit: 'xMidYMid meet',
  fill: 'xMidYMid slice'
}

const renderImage = (node: DesignNode, options: SvgExportOptions): string => {
  const href = node.imageAsset === null ? undefined : options.getImageHref?.(node.imageAsset)
  if (href === undefined) {
    return renderWithStroke(node, (extraAttributes) => renderRectangleShape(node, extraAttributes))
  }
  return `<image ${joinAttributes([
    `x="${formatNumber(node.x)}"`,
    `y="${formatNumber(node.y)}"`,
    `width="${formatNumber(node.width)}"`,
    `height="${formatNumber(node.height)}"`,
    `preserveAspectRatio="${IMAGE_ASPECT_RATIO[node.imageFit]}"`,
    `href="${escapeXml(href)}"`,
    ...presentationAttributes(node)
  ])}/>`
}

const wrapInGroup = (attributes: readonly string[], content: string): string =>
  attributes.length === 0 ? content : `<g ${joinAttributes(attributes)}>${content}</g>`

// The region is what can show, in the space the children are drawn in: the export bounds, cut
// down by every clipping frame above. A child outside it is invisible, and it must not be written:
// resvg aborts the whole process on a clipped group whose content lies more than a canvas size
// beyond the canvas, which an agent's stray child of a frame far from the origin is enough to do.
const renderChildren = (
  document: DesignDocument,
  node: DesignNode,
  region: Bounds | undefined,
  options: SvgExportOptions
): string =>
  region === undefined
    ? ''
    : getChildren(document, node.id)
        .map((child) => renderNode(document, child, region, options))
        .join('')

const renderFrame = (
  document: DesignDocument,
  node: DesignNode,
  region: Bounds,
  options: SvgExportOptions
): string => {
  const clipId = toClipId(node.id)
  const shadowFilter = castsFrameShadow(node) ? [`filter="url(#${toEffectsId(node.id)})"`] : []
  const background = `${renderDefinitions(node)}${renderRectangleShape(node, [paintAttributes(node), ...shadowFilter])}${renderStrokeOverlay(node)}`
  const clip = `<clipPath id="${clipId}">${renderRectangleShape(node, [])}</clipPath>`
  if (node.clipContent === false)
    return wrapInGroup(
      presentationAttributes(node),
      `${background}${renderChildren(document, node, region, options)}`
    )
  const childRegion = intersectBounds(region, node)
  const children = `<g clip-path="url(#${clipId})">${renderChildren(document, node, childRegion, options)}</g>`
  return wrapInGroup(presentationAttributes(node), `${background}${clip}${children}`)
}

// A mask is only its outline, turned as it is on the canvas. The clip sits on a group around the
// layer, outside the layer's own turn, so both are measured in the space the layer is placed in.
const renderMasked = (mask: DesignNode, node: DesignNode, content: string): string => {
  const clipId = toClipId(`mask-${node.id}`)
  const outline =
    mask.type === 'ellipse' ? renderEllipseShape(mask, []) : renderRectangleShape(mask, [])
  return `<clipPath id="${clipId}">${wrapInGroup(rotationAttributes(mask), outline)}</clipPath><g clip-path="url(#${clipId})">${content}</g>`
}

const isOutsideRegion = (node: DesignNode, region: Bounds): boolean =>
  node.type !== 'page' && node.type !== 'group' && !boundsOverlap(getPaintReach(node), region)

const renderNodeContent = (
  document: DesignDocument,
  node: DesignNode,
  parentRegion: Bounds,
  options: SvgExportOptions
): string => {
  const region = toNodeSpace(parentRegion, node)
  if (isOutsideRegion(node, region)) return ''
  const renderers: Record<DesignNode['type'], () => string> = {
    page: () => renderChildren(document, node, region, options),
    group: () =>
      wrapInGroup(presentationAttributes(node), renderChildren(document, node, region, options)),
    frame: () => renderFrame(document, node, region, options),
    rectangle: () =>
      `${renderDefinitions(node)}${renderWithStroke(node, (extraAttributes) => renderRectangleShape(node, extraAttributes))}`,
    ellipse: () => renderEllipse(node),
    path: () => renderPath(node),
    text: () => `${renderDefinitions(node)}${renderText(node, options)}`,
    image: () => renderImage(node, options)
  }
  return renderers[node.type]()
}

const renderPiece = (
  document: DesignDocument,
  node: DesignNode,
  parentRegion: Bounds,
  options: SvgExportOptions
): string => {
  const mask = getMaskOf(document, node)
  const content = renderNodeContent(document, node, parentRegion, options)
  return mask && content !== '' ? renderMasked(mask, node, content) : content
}

// A layer with extra fills is drawn as a stack of pieces, so each fill and the stroke on top is a
// plain shape.
const renderNode = (
  document: DesignDocument,
  node: DesignNode,
  parentRegion: Bounds,
  options: SvgExportOptions
): string =>
  !node.visible || node.isMask === true
    ? ''
    : expandFills(node)
        .map((piece) => renderPiece(document, piece, parentRegion, options))
        .join('')

/**
 * Draws a node and everything inside it as a standalone SVG. Coordinates stay absolute on the
 * page and the viewBox is the node's bounds (for a page, the bounds of its visible content).
 * Text is plain SVG text without shaping, so it will not match the canvas exactly: lines follow
 * `textAlign` and `lineHeight`. Given `getTextGlyphs`, a text is drawn as its shaped glyphs'
 * outlines instead. A fixed-width text node wraps where `getTextLines` says, and is
 * drawn line by line as written without it.
 * @param document - The document to read.
 * @param nodeId - The page, frame or any node to export.
 * @param options - Which font draws each text and where its baseline sits; the node's own family
 *   list, hanging from the top of its box, without them.
 * @returns The SVG source.
 */
export const exportNodeToSvg = (
  document: DesignDocument,
  nodeId: string,
  options: SvgExportOptions = {}
): string => {
  const node = document.nodes[nodeId]
  if (!node) throw new Error(`Node ${nodeId} does not exist`)
  const bounds = getExportBounds(document, node)
  const width = formatNumber(bounds.width)
  const height = formatNumber(bounds.height)
  const viewBox = `${formatNumber(bounds.x)} ${formatNumber(bounds.y)} ${width} ${height}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${renderNode(document, node, bounds, options)}</svg>`
}
