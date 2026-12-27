import type { CodeTarget, PdfColorSpace } from '@designo/exporter'
import type {
  DesignComment,
  DesignNode,
  DesignNodePatch,
  DesignOperation,
  FontStyle,
  ListStyle,
  TextAlign,
  TextFace,
  TextSpan
} from '@designo/core'

export interface Point {
  x: number
  y: number
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

/** Screen position of the world origin, and CSS pixels per world unit. */
export interface Viewport {
  offsetX: number
  offsetY: number
  scale: number
}

/** Where a grid's lines fall on the canvas, in CSS pixels: the x of each vertical, the y of each horizontal. */
export interface GridLines {
  vertical: number[]
  horizontal: number[]
}

/** Whether the canvas grid shows, and the distance between its lines on the page. */
export interface GridSetting {
  visible: boolean
  size: number
}

/** What Copy as writes a layer as. */
export type CopyAsKind = 'css' | 'vue' | 'svg'
/** The lines dragged out of the rulers, by position in world units: x for vertical, y for horizontal. */
export interface RulerGuides {
  x: readonly number[]
  y: readonly number[]
}

/** One mark on a ruler. */
export interface RulerTick {
  /** Where it falls along the ruler, in CSS pixels. */
  position: number
  /** The world value it stands for. */
  value: number
}

/** One thing the search palette can do: run an action, show a page or select a layer. */
export interface PaletteEntry {
  id: string
  label: string
  group: 'Actions' | 'Pages' | 'Layers'
  /** The keys that do it without the palette, shown beside it. */
  shortcut?: string
  run: () => void
}

/** A line between two layers, with how far apart they are, in world units. */
export interface GapMeasure {
  from: Point
  to: Point
  distance: number
}
/** One file to put in a ZIP. */
export interface ZipEntry {
  name: string
  bytes: Uint8Array
}

export type DrawingTool = 'frame' | 'rectangle' | 'ellipse' | 'text' | 'line'

/** Tools that build a path point by point, with clicks, rather than by dragging out a box. */
export type PathTool = 'pen' | 'polygon'

/** `hand` moves the view and never touches the design. */
export type Tool = 'select' | 'hand' | DrawingTool | PathTool

/**
 * A point of a path being drawn, in world units. A pen point dragged out when it was placed has a
 * `handleOut`, the control point its curve leaves along; the curve arrives mirrored.
 */
export interface PenPoint extends Point {
  handleOut?: Point
}

/** Which part of an anchor a drag holds: the point itself, or the handle of the curve into or out of it. */
export type PathEditPart = 'anchor' | 'handleIn' | 'handleOut'

/** One anchor of a path being edited, and the part of it. */
export interface PathEditTarget {
  contour: number
  index: number
  part: PathEditPart
}

/** A point to grab on a path being edited, in world units. */
export interface PathEditHandle extends PathEditTarget {
  point: Point
}

/** The path whose anchors are shown for editing, and the anchor whose handles are shown. */
export interface PathEditSession {
  nodeId: string
  selected: { contour: number; index: number } | undefined
}

/** A path the pen or polygon tool is drawing: the points placed so far, before it is committed. */
export interface PathDraft {
  tool: PathTool
  nodeId: string
  parentId: string
  points: readonly PenPoint[]
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

/** What a pointer drag on the canvas is doing, from pointer down to pointer up. */
export interface ResizeGrip {
  nodeId: string
  startBounds: Bounds
  rotation: number
  handle: ResizeHandle
}

export type Interaction =
  /** A press on a layer in the all pages view, which opens its page when let go. */
  | { kind: 'openingPage'; nodeId: string; startWorld: Point; currentWorld: Point }
  | { kind: 'idle' }
  | { kind: 'panning'; startScreen: Point; startViewport: Viewport }
  /** Two fingers on the canvas, which move and zoom the view together. */
  | {
      kind: 'pinching'
      pointerIds: readonly [number, number]
      startFingers: readonly [Point, Point]
      startViewport: Viewport
    }
  | {
      kind: 'moving'
      nodeIds: readonly string[]
      startWorld: Point
      currentWorld: Point
      /** Alt is held, so the drag moves a copy and leaves the layers where they were. */
      copying: boolean
    }
  | ({ kind: 'resizing'; startWorld: Point; currentWorld: Point } & ResizeGrip)
  | {
      kind: 'rotating'
      nodeId: string
      center: Point
      startRotation: number
      startWorld: Point
      currentWorld: Point
    }
  | {
      kind: 'drawing'
      tool: DrawingTool
      nodeId: string
      parentId: string
      startWorld: Point
      currentWorld: Point
    }
  /** An anchor or handle of a path in edit mode being dragged. */
  | {
      kind: 'editingPath'
      nodeId: string
      target: PathEditTarget
      startWorld: Point
      currentWorld: Point
    }
  /** A pen or polygon point just placed; dragging it out sets the handle of a pen curve. */
  | { kind: 'placingPoint'; startWorld: Point; currentWorld: Point }
  | {
      kind: 'marquee'
      startWorld: Point
      currentWorld: Point
      baseSelection: readonly string[]
    }

/** One undoable step: the batch that made it, and the batch that reverts it. */
export interface HistoryEntry {
  forward: readonly DesignOperation[]
  backward: readonly DesignOperation[]
}

export interface HistoryState {
  undoStack: readonly HistoryEntry[]
  redoStack: readonly HistoryEntry[]
}

export interface LayerRow {
  node: DesignNode
  depth: number
  hasChildren: boolean
  /** Whether the layer's contents are folded away. */
  collapsed: boolean
}

/** What align moves layers to: the frame that holds each, or the selected layers as a group. */
export type AlignTo = 'frame' | 'selection'

export type AlignKind = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom'

export type DistributeAxis = 'horizontal' | 'vertical'

/** A line the dragged bounds snapped to, in world units. A vertical guide is a line of equal x. */
export interface SnapGuide {
  orientation: 'vertical' | 'horizontal'
  position: number
  start: number
  end: number
}

export interface SnapResult {
  /** The pointer distance to apply instead of the raw one. */
  delta: Point
  guides: readonly SnapGuide[]
}

/** What a drag snaps to besides its siblings: how near, in world units, and the ruler guides as zero-width boxes. */
export interface SnapSettings {
  threshold: number
  lines: readonly Bounds[]
}

export interface ResizeSnapRequest {
  nodeId: string
  startBounds: Bounds
  handle: ResizeHandle
  delta: Point
  snap: SnapSettings
}

export interface DrawRequest {
  tool: DrawingTool
  nodeId: string
  parentId: string
  start: Point
  current: Point
  keepSquare: boolean
}

/** Node subtrees held for pasting: every node in them, parents before children. */
export interface ClipboardContent {
  rootIds: readonly string[]
  nodes: readonly DesignNode[]
}

/** The look of a layer held for pasting onto others: its colours, corners, opacity and effects. */
export type StyleClipboard = DesignNodePatch

/** Which way a flip mirrors a layer: left to right, or top to bottom. */
export type FlipAxis = 'horizontal' | 'vertical'

/** A batch that adds copies, and the ids of the copies at the top of each subtree. */
export interface CreatedNodes {
  operations: DesignOperation[]
  rootIds: string[]
}

/** A batch that restructures the document, and what should be selected afterwards. */
export interface SelectionChange {
  operations: DesignOperation[]
  selection: string[]
}

/** Where a dragged layer lands against the layer it is dropped on: in front of it, behind it, or inside it. */
export type LayerDropPosition = 'before' | 'after' | 'inside'

export type LayerOrderMode = 'forward' | 'backward' | 'front' | 'back'

export type NodeIdFactory = (prefix: string) => string

/** An image or document format, or a kind of code. */
export type ExportFormat = 'svg' | 'png' | 'pdf' | CodeTarget

export interface ExportSettings {
  format: ExportFormat
  /** Pixel density of a PNG; an SVG or a PDF is vector and ignores it. */
  scale: number
  /** PNG only: more densities to export beside `scale`, so one run gives several sizes. */
  extraScales: number[]
  /** PDF only: crop marks at the corners of each page's trim box. */
  trimMarks: boolean
  /** PDF only: vector colour as designed (`rgb`) or converted to print inks (`cmyk`). */
  colorSpace: PdfColorSpace
}

export interface PixelSize {
  width: number
  height: number
}

/** The text node being edited in place; a new one is deleted again when committed empty. */
export interface TextEditSession {
  nodeId: string
  isNew: boolean
}

/** The font properties of a stretch of a text that a span can set. */
export interface SpanStyleValues {
  fontFamily: string
  fontSize: number
  fontWeight: number
  fontStyle: FontStyle
  fill: string
}

/** A change to a stretch's font properties; null takes a property back to the node's own. */
export type SpanStylePatch = { [Key in keyof SpanStyleValues]?: SpanStyleValues[Key] | null }

/** Where the text editor overlay sits on the canvas, in CSS pixels. */
/** Whether a text node's box follows its words or holds a width its lines wrap at. */
export type TextWidthMode = 'auto' | 'fixed'

/** What a text node's box depends on, for a measurer to size it. */
export interface TextBoxRequest extends TextFace {
  text: string
  fontSize: number
  letterSpacing: number
  lineHeight: number
  textAlign: TextAlign
  /** The width a fixed-width box wraps at; undefined for an auto-width one. */
  wrapWidth: number | undefined
  spans: readonly TextSpan[]
  listStyle: ListStyle
  listIndent: number
}

export interface TextBoxSize {
  width: number
  height: number
}

/** Sizes a text box. The app measures with the shaped layout; tests and the first frame estimate. */
export type TextBoxMeasurer = (request: TextBoxRequest) => TextBoxSize

export interface TextOverlayLayout {
  left: number
  top: number
  width: number
  height: number
  fontSize: number
  fontWeight: number
  fontStyle: FontStyle
  /** Extra space after each character, in CSS pixels. */
  letterSpacing: number
  lineHeight: number
  textAlign: TextAlign
  /** True for a fixed-width box, whose lines wrap at the box's width. */
  isWrapping: boolean
  rotation: number
  /** The node's centre, from the box's top-left, which the box turns around as the canvas does. */
  rotationOriginX: number
  rotationOriginY: number
}

/** Something placed on the canvas, as the spatial index sees it. */
export interface SpatialEntry {
  id: string
  bounds: Bounds
  /** Position in paint order, so a hit test can pick the topmost of several candidates. */
  order: number
}

export interface SpatialTreeNode {
  bounds: Bounds
  children: readonly SpatialTreeNode[]
  entries: readonly SpatialEntry[]
}

/** A packed R-tree over entry bounds, built once per document and only read afterwards. */
export interface SpatialIndex {
  root: SpatialTreeNode | undefined
  depth: number
  size: number
}

export type AccountStatus = 'pending' | 'approved' | 'blocked'

/** Who is signed in, for the account menu. */
export interface SignedInAccount {
  email: string
  name: string
  isAdmin: boolean
}

/** One row of the Accounts screen, as the admin route lists it. */
export interface AccountSummary {
  id: string
  email: string
  name: string
  status: AccountStatus
  /** ISO 8601. */
  createdAt: string
  isAdmin: boolean
}

/** One agent the signed-in account has approved, as `/api/connections` lists it. */
export interface ConnectedAgent {
  id: string
  clientName: string
  /** ISO 8601. */
  connectedAt: string
  /** ISO 8601. */
  expiresAt: string
}

/** What the server said to a request to disconnect an agent. */
export type DisconnectOutcome = 'removed' | 'refused' | 'failed'

export type AccountAction = 'approve' | 'block' | 'unblock'

export interface AccountActionButton {
  action: AccountAction
  label: string
  variant: 'outline' | 'destructive'
}

/** What the server says about who is asking, from `/api/me`. */
export type AccessAnswer =
  /** Sign-in is off, or there is no Designo server (a static host): the editor needs no gate. */
  | { kind: 'not-required' }
  | { kind: 'signed-out' }
  | {
      kind: 'account'
      email: string
      name: string
      status: AccountStatus
      isAdmin: boolean
    }

/** Which screen the app shows: the editor itself, or a gate in front of it. */
export type GateScreen =
  | { screen: 'loading' }
  /** `account` is set only when sign-in is on: it is who the account menu shows. */
  | { screen: 'editor'; account?: SignedInAccount }
  | { screen: 'signed-out'; signInFailed: boolean }
  | { screen: 'pending'; email: string }
  | { screen: 'blocked'; email: string }

/** Another person or agent on the file, as the overlay draws them. */
export interface RemoteMark {
  clientId: number
  name: string
  color: string
  /** Their selected nodes that are on the shown page. */
  selection: readonly string[]
  /** Their pointer on the page, in design units; null when it is off the canvas. */
  cursor: Point | null
}

/** An open comment's pin on the screen. */
export interface CommentPin {
  comment: DesignComment
  /** Its place among the open comments, oldest first, shown on the pin. */
  number: number
  screen: Point
}

/** A component as the components section lists it. */
export interface ComponentEntry {
  id: string
  name: string
  pageId: string
}

/** What a layer is as far as components go, and a sentence saying where it comes from. */
export interface NodeRole {
  kind: 'component' | 'libraryComponent' | 'instance' | 'libraryInstance' | 'repeat'
  label: string
}

/** Where a new instance of a component goes. */
export interface InsertRequest {
  componentId: string
  pageId: string
  /** The point, in world units, the instance is centred on. */
  center: { x: number; y: number }
  instanceId: string
}

/** A node and the page it is on. */
export interface NodeLocation {
  nodeId: string
  pageId: string
}

/** The editor's colour scheme; `auto` follows the system. */
export type ThemeChoice = 'light' | 'dark' | 'auto'

export interface ThemeOption {
  value: ThemeChoice
  label: string
}

/** The part of a pasted HTML tree the editor reads: text, or an element with its inline style. */
export type PastedNode =
  | { kind: 'text'; text: string }
  | {
      kind: 'element'
      tag: string
      style: Readonly<Record<string, string>>
      children: readonly PastedNode[]
    }

/** What the editor shows of a file: every page side by side, or one page. */
export type PageView = { kind: 'all' } | { kind: 'page'; pageId: string }

/** One line of the keyboard shortcuts sheet: what a shortcut does and the keys that run it. */
export interface ShortcutEntry {
  label: string
  keys: string
}

/** A titled run of shortcuts that belong together. */
export interface ShortcutGroup {
  title: string
  entries: readonly ShortcutEntry[]
}

export interface DeletedLayers {
  /** How many layers went, counting a group or a frame as one. */
  count: number
  /** Grows with every delete, so two deletes of the same size are still two events. */
  serial: number
}

export interface FramePreset {
  id: string
  label: string
  width: number
  height: number
}

/** A style field the Properties panel edits for several layers at once. */
export type SharedStyleKey = 'fill' | 'stroke'

/** What several layers hold for one field: the value they share, or that they differ. */
export type SharedValue = { kind: 'same'; value: string | null } | { kind: 'mixed' }

/** The states of a component, as the components named "Group/State" of one group. */
export interface ComponentStates {
  group: string
  /** The component the instance follows now. */
  currentId: string
  states: { id: string; label: string }[]
}
