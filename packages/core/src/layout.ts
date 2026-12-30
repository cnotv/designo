import { getChildren, getPageNodes } from './document.ts'
import type { DesignDocument, DesignNode, LayoutSizing } from './types.ts'

type NodeMap = Readonly<Record<string, DesignNode>>

interface AxisNames {
  size: 'width' | 'height'
  position: 'x' | 'y'
  sizing: 'widthSizing' | 'heightSizing'
}

const WIDTH_AXIS: AxisNames = { size: 'width', position: 'x', sizing: 'widthSizing' }
const HEIGHT_AXIS: AxisNames = { size: 'height', position: 'y', sizing: 'heightSizing' }

/** The space between a layout frame's edge and its children, on each side. */
export interface LayoutPadding {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * Reads a frame's padding on each side.
 * @param frame - A node with `layoutPadding`, and `layoutPaddings` when the sides differ.
 * @returns The four sides.
 */
export const getLayoutPadding = (
  frame: Pick<DesignNode, 'layoutPadding' | 'layoutPaddings'>
): LayoutPadding => {
  const [top, right, bottom, left] = frame.layoutPaddings ?? [
    frame.layoutPadding,
    frame.layoutPadding,
    frame.layoutPadding,
    frame.layoutPadding
  ]
  return { top, right, bottom, left }
}

// The padding at each end of one axis, and what both take together.
const paddingOn = (
  frame: DesignNode,
  axis: AxisNames
): { start: number; end: number; total: number } => {
  const { top, right, bottom, left } = getLayoutPadding(frame)
  const [start, end] = axis === WIDTH_AXIS ? [left, right] : [top, bottom]
  return { start, end, total: start + end }
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

// Keeps the same object when nothing changes, so an untouched document stays the same document.
const withValues = (node: DesignNode, values: Partial<DesignNode>): DesignNode =>
  Object.entries(values).every(([key, value]) => node[key as keyof DesignNode] === value)
    ? node
    : { ...node, ...values }

const axesOf = (frame: DesignNode): { main: AxisNames; cross: AxisNames } =>
  frame.layoutMode === 'horizontal'
    ? { main: WIDTH_AXIS, cross: HEIGHT_AXIS }
    : { main: HEIGHT_AXIS, cross: WIDTH_AXIS }

const childIdsOf = (document: DesignDocument, frameId: string): string[] =>
  getChildren(document, frameId).map((child) => child.id)

// A child that fills an axis takes no part in what a hugging parent measures there.
const hugExtent = (child: DesignNode, axis: AxisNames): number =>
  child[axis.sizing] === 'fill' ? 0 : child[axis.size]

// A repeat lays its copies out as a grid, whatever its layout mode: a column is as wide as its widest
// copy and a row as tall as its tallest, and one column stacks them. ponytail: no fill sizing or
// alignment inside a grid.
const isGrid = (frame: DesignNode): boolean => frame.repeatOf !== undefined

const isLaidOut = (frame: DesignNode): boolean => frame.layoutMode !== 'none' || isGrid(frame)

const gridColumnsOf = (frame: DesignNode): number => Math.max(1, frame.repeatColumns ?? 1)

interface GridTracks {
  columns: number[]
  rows: number[]
}

const trackSizes = (count: number, columnCount: number): GridTracks => {
  const columns = Array.from({ length: Math.min(columnCount, count) }, () => 0)
  const rows = Array.from({ length: Math.ceil(count / columnCount) }, () => 0)
  return { columns, rows }
}

const getGridTracks = (children: readonly DesignNode[], columnCount: number): GridTracks => {
  const empty = trackSizes(children.length, columnCount)
  return {
    columns: empty.columns.map((_, column) =>
      Math.max(
        0,
        ...children.filter((_, index) => index % columnCount === column).map((child) => child.width)
      )
    ),
    rows: empty.rows.map((_, row) =>
      Math.max(
        0,
        ...children
          .filter((_, index) => Math.floor(index / columnCount) === row)
          .map((child) => child.height)
      )
    )
  }
}

const trackExtent = (tracks: readonly number[], gap: number): number =>
  sum(tracks) + gap * Math.max(tracks.length - 1, 0)

const shownChildren = (nodes: NodeMap, childIds: readonly string[]): DesignNode[] =>
  childIds.flatMap((id) => (nodes[id]?.visible ? [nodes[id]] : []))

const measureGrid = (nodes: NodeMap, frame: DesignNode, childIds: readonly string[]): NodeMap => {
  const tracks = getGridTracks(shownChildren(nodes, childIds), gridColumnsOf(frame))
  const hugged: Partial<DesignNode> = {
    ...(frame.widthSizing === 'hug'
      ? {
          width: trackExtent(tracks.columns, frame.layoutGap) + paddingOn(frame, WIDTH_AXIS).total
        }
      : {}),
    ...(frame.heightSizing === 'hug'
      ? { height: trackExtent(tracks.rows, frame.layoutGap) + paddingOn(frame, HEIGHT_AXIS).total }
      : {})
  }
  return { ...nodes, [frame.id]: withValues(frame, hugged) }
}

const placeGrid = (nodes: NodeMap, frame: DesignNode, childIds: readonly string[]): NodeMap => {
  const columnCount = gridColumnsOf(frame)
  const children = shownChildren(nodes, childIds)
  const tracks = getGridTracks(children, columnCount)
  const start = (sizes: readonly number[], index: number, padding: number): number =>
    sum(sizes.slice(0, index)) + frame.layoutGap * index + padding
  return children.reduce(
    (current, child, index) => ({
      ...current,
      [child.id]: withValues(child, {
        x: frame.x + start(tracks.columns, index % columnCount, paddingOn(frame, WIDTH_AXIS).start),
        y:
          frame.y +
          start(tracks.rows, Math.floor(index / columnCount), paddingOn(frame, HEIGHT_AXIS).start)
      })
    }),
    nodes
  )
}

// A wrapping frame breaks its children into lines at its own main size. One that hugs along that
// axis has no edge to break at, so it keeps a single line.
const isWrapping = (frame: DesignNode): boolean =>
  frame.layoutWrap === true && frame[axesOf(frame).main.sizing] !== 'hug'

// In a wrapped line a child keeps its own size, because there is no free space to share.
const mainExtentOf = (child: DesignNode, main: AxisNames, wrapping: boolean): number =>
  wrapping ? child[main.size] : hugExtent(child, main)

const splitIntoLines = (
  children: readonly DesignNode[],
  main: AxisNames,
  frame: DesignNode
): DesignNode[][] => {
  if (!isWrapping(frame)) return [[...children]]
  const room = Math.max(0, frame[main.size] - paddingOn(frame, main).total)
  return children.reduce<{ lines: DesignNode[][]; used: number }>(
    (state, child) => {
      const last = state.lines.at(-1)
      const needed = child[main.size] + (last && last.length > 0 ? frame.layoutGap : 0)
      if (!last || (last.length > 0 && state.used + needed > room))
        return { lines: [...state.lines, [child]], used: child[main.size] }
      return {
        lines: [...state.lines.slice(0, -1), [...last, child]],
        used: state.used + needed
      }
    },
    { lines: [[]], used: 0 }
  ).lines
}

const lineMainExtent = (
  line: readonly DesignNode[],
  main: AxisNames,
  gap: number,
  wrapping: boolean
): number =>
  sum(line.map((child) => mainExtentOf(child, main, wrapping))) + gap * Math.max(line.length - 1, 0)

const lineCrossExtent = (line: readonly DesignNode[], cross: AxisNames): number =>
  Math.max(0, ...line.map((child) => hugExtent(child, cross)))

const shownIn = (nodes: NodeMap, childIds: readonly string[]): DesignNode[] =>
  childIds.flatMap((id) => {
    const child = nodes[id]
    return child?.visible ? [child] : []
  })

const measure = (document: DesignDocument, nodes: NodeMap, frameId: string): NodeMap => {
  const childIds = childIdsOf(document, frameId)
  const measured = childIds.reduce((current, id) => measure(document, current, id), nodes)
  const frame = measured[frameId]
  if (!frame || !isLaidOut(frame)) return measured
  if (isGrid(frame)) return measureGrid(measured, frame, childIds)
  const { main, cross } = axesOf(frame)
  const wrapping = isWrapping(frame)
  const lines = splitIntoLines(shownIn(measured, childIds), main, frame)
  const mainContent = Math.max(
    0,
    ...lines.map((line) => lineMainExtent(line, main, frame.layoutGap, wrapping))
  )
  const crossContent =
    sum(lines.map((line) => lineCrossExtent(line, cross))) +
    frame.layoutGap * Math.max(lines.length - 1, 0)
  const hugged = (axis: AxisNames, content: number): Partial<DesignNode> =>
    frame[axis.sizing] === 'hug' ? { [axis.size]: content + paddingOn(frame, axis).total } : {}
  return {
    ...measured,
    [frameId]: withValues(frame, { ...hugged(main, mainContent), ...hugged(cross, crossContent) })
  }
}

const crossOffset = (align: DesignNode['layoutCrossAlign'], free: number): number =>
  align === 'center' ? free / 2 : align === 'end' ? free : 0

const mainStart = (
  align: DesignNode['layoutAlign'],
  free: number,
  count: number,
  gap: number
): { start: number; step: number } => {
  if (align === 'space-between' && count > 1) return { start: 0, step: gap + free / (count - 1) }
  const start = align === 'center' ? free / 2 : align === 'end' ? free : 0
  return { start, step: gap }
}

interface LineSpace {
  /** Where the line starts across the frame, in world units. */
  crossStart: number
  /** The room the line has across the frame: the frame's inside, or the line's own height. */
  crossRoom: number
}

const placeLine = (
  nodes: NodeMap,
  frame: DesignNode,
  line: readonly DesignNode[],
  space: LineSpace
): NodeMap => {
  const { main, cross } = axesOf(frame)
  const wrapping = isWrapping(frame)
  const innerMain = Math.max(0, frame[main.size] - paddingOn(frame, main).total)
  const fillCount = wrapping ? 0 : line.filter((child) => child[main.sizing] === 'fill').length
  const gaps = frame.layoutGap * Math.max(line.length - 1, 0)
  const fixedMain = sum(line.map((child) => mainExtentOf(child, main, wrapping)))
  const fillSize = fillCount > 0 ? Math.max(0, (innerMain - fixedMain - gaps) / fillCount) : 0
  const mainSizeOf = (child: DesignNode): number =>
    !wrapping && child[main.sizing] === 'fill' ? fillSize : child[main.size]
  const free = fillCount > 0 ? 0 : innerMain - fixedMain - gaps
  const { start, step } = mainStart(
    frame.layoutAlign,
    Math.max(0, free),
    line.length,
    frame.layoutGap
  )
  const mainOrigin = frame[main.position] + paddingOn(frame, main).start
  return line.reduce(
    (state, child) => {
      const mainSize = mainSizeOf(child)
      const crossSize = child[cross.sizing] === 'fill' ? space.crossRoom : child[cross.size]
      const placed = withValues(child, {
        [main.position]: mainOrigin + start + state.cursor,
        [cross.position]:
          space.crossStart + crossOffset(frame.layoutCrossAlign, space.crossRoom - crossSize),
        [main.size]: mainSize,
        [cross.size]: crossSize
      })
      return {
        cursor: state.cursor + mainSize + step,
        nodes: { ...state.nodes, [child.id]: placed }
      }
    },
    { cursor: 0, nodes }
  ).nodes
}

const placeChildren = (
  document: DesignDocument,
  nodes: NodeMap,
  frame: DesignNode,
  childIds: readonly string[]
): NodeMap => {
  const { main, cross } = axesOf(frame)
  const lines = splitIntoLines(shownIn(nodes, childIds), main, frame)
  const crossPadding = paddingOn(frame, cross)
  const crossOrigin = frame[cross.position] + crossPadding.start
  if (!isWrapping(frame)) {
    const crossRoom = Math.max(0, frame[cross.size] - crossPadding.total)
    return placeLine(nodes, frame, lines[0] ?? [], { crossStart: crossOrigin, crossRoom })
  }
  return lines.reduce(
    (state, line) => {
      const crossRoom = lineCrossExtent(line, cross)
      return {
        cursor: state.cursor + crossRoom + frame.layoutGap,
        nodes: placeLine(state.nodes, frame, line, {
          crossStart: crossOrigin + state.cursor,
          crossRoom
        })
      }
    },
    { cursor: 0, nodes }
  ).nodes
}

const placeFrame = (
  document: DesignDocument,
  nodes: NodeMap,
  frame: DesignNode,
  childIds: readonly string[]
): NodeMap => {
  if (!isLaidOut(frame)) return nodes
  return isGrid(frame)
    ? placeGrid(nodes, frame, childIds)
    : placeChildren(document, nodes, frame, childIds)
}

const place = (document: DesignDocument, nodes: NodeMap, nodeId: string): NodeMap => {
  const node = nodes[nodeId]
  if (!node) return nodes
  const childIds = childIdsOf(document, nodeId)
  const placed = placeFrame(document, nodes, node, childIds)
  return childIds.reduce((current, id) => place(document, current, id), placed)
}

const usesAutoLayout = (document: DesignDocument): boolean =>
  Object.values(document.nodes).some(isLaidOut)

const layoutOnce = (document: DesignDocument): DesignDocument => {
  const nodes = getPageNodes(document).reduce(
    (current, page) => place(document, measure(document, current, page.id), page.id),
    document.nodes as NodeMap
  )
  const changed = Object.keys(nodes).some((id) => nodes[id] !== document.nodes[id])
  return changed ? { ...document, nodes } : document
}

const usesWrap = (document: DesignDocument): boolean =>
  Object.values(document.nodes).some((node) => node.layoutWrap === true)

/**
 * Lays out every auto-layout frame: hugging frames take the size of their children from the
 * inside out, then each frame positions its children and sizes those that fill, from the outside
 * in. Positions are absolute, like every node's, and rotation is ignored.
 * @param document - The document to lay out.
 * @returns The document with positions and sizes set; the same document when nothing moves.
 */
export const layoutDocument = (document: DesignDocument): DesignDocument => {
  // ponytail: a full pass per operation, O(nodes); scope it to the changed subtrees if a drag on a huge document lags.
  if (!usesAutoLayout(document)) return document
  const laidOut = layoutOnce(document)
  // A wrapping frame that fills its parent learns its width only when the parent places it, after it
  // measured its height, so one more pass settles the height.
  return usesWrap(laidOut) && laidOut !== document ? layoutOnce(laidOut) : laidOut
}

/**
 * Tells how a node's size on one axis is decided, for a panel to show.
 * @param node - The node.
 * @param axis - Which size.
 * @returns The node's sizing on that axis.
 */
export const getSizing = (node: DesignNode, axis: 'width' | 'height'): LayoutSizing =>
  axis === 'width' ? node.widthSizing : node.heightSizing
