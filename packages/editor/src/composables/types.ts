import type {
  BooleanOperation,
  DesignDocument,
  DesignNode,
  DesignNodePatch,
  DesignOperation,
  LibraryComponent,
  LibrarySource,
  StationeryTemplate,
  TextSpan
} from '@designo/core'
import type { AtsReport, PdfFacts } from '@designo/ats'
import type { PdfImportReport } from '@designo/pdf-import'
import type {
  DocumentSummary,
  FilesPage,
  FilesPageRequest,
  LibraryFile,
  LibraryLinks,
  LibraryStatus
} from '@designo/storage'
import type { LiveApplyResult, PresenceEntry, PresenceState, PresenceUser } from '@designo/sync'
import type { ComputedRef, Ref } from 'vue'
import type {
  AccountAction,
  AccountSummary,
  AlignKind,
  Bounds,
  ComponentEntry,
  ConnectedAgent,
  DeletedLayers,
  DistributeAxis,
  ExportSettings,
  GateScreen,
  HistoryState,
  LayerDropPosition,
  LayerOrderMode,
  NodeLocation,
  NodeRole,
  PathDraft,
  PathEditSession,
  PathEditTarget,
  Point,
  SnapGuide,
  TextBoxMeasurer,
  TextEditSession,
  Tool,
  Viewport,
  FlipAxis,
  AlignTo
} from '../editing/types.ts'

/** The open file's live connection to the sync server. */
export interface LiveFile {
  /** True while the copy is connected and in sync; edits then go through it. */
  isLive: Ref<boolean>
  /** Everyone else on the file. */
  presence: Ref<PresenceEntry[]>
  /** Applies a batch to the live copy; undefined when it is not live. */
  apply: (operations: readonly DesignOperation[]) => LiveApplyResult | undefined
  /** The file as the live copy holds it now. */
  current: () => DesignDocument | undefined
  /** Changes what this tab shares: who it is, its selection or its pointer. */
  updatePresence: (change: Partial<PresenceState>) => void
  /** Who this tab is to the others. */
  presenceUser: () => PresenceUser
}

/** Where components of other files come from: the server, or this tab's samples. */
export interface LibraryClient {
  list: () => Promise<LibraryFile[]>
  /** The component to copy; rejects when it is gone or not shared. */
  read: (source: LibrarySource) => Promise<LibraryComponent>
  statuses: (links: LibraryLinks) => Promise<LibraryStatus[]>
}

export interface Libraries {
  /** The other files with components, as last listed. */
  files: Ref<LibraryFile[]>
  /** How each copied component of the open file stands against its source, by the copy's id. */
  statuses: Ref<Readonly<Record<string, LibraryStatus>>>
  error: Ref<string | undefined>
  load: () => Promise<void>
  /** Copies a component in, unless it already is, and places an instance on the shown page. */
  insert: (source: LibrarySource) => Promise<void>
  /** Accepts the latest version of a copied component. */
  update: (componentId: string) => Promise<void>
  unlink: (componentId: string) => void
  /** Opens the source file at the component; only for a file of one's own. */
  goToOriginal: (componentId: string) => void
}

export interface DesignoFiles {
  libraries: () => LibraryClient
  documentSummaries: Ref<DocumentSummary[]>
  selectedFileId: Ref<string | undefined>
  activeDocument: Ref<DesignDocument | undefined>
  isDemo: Ref<boolean>
  /** True while the server does not answer the list; the files already shown stay as they are. */
  isReconnecting: Ref<boolean>
  saveError: Ref<string | undefined>
  /** True once the server refused the visitor, who has signed out or lost access. */
  accessRefused: Ref<boolean>
  /** Shows a failure on the error line, as for a picture that could not be added. */
  reportError: (message: string) => void
  /** Opens a file by going to its address, `/files/<id>`; the store follows the address. */
  selectFile: (fileId: string) => void
  /**
   * Makes an empty file with one page, named as given or "Untitled"; in the demo, in this tab
   * only. It is opened by going to its address.
   */
  createFile: (name?: string) => Promise<string | undefined>
  /** Copies a file, with everything in it, as "<name> copy" and lists it; the copy is not opened. */
  duplicateFile: (fileId: string) => Promise<string | undefined>
  /**
   * Opens a saved point of a file as a new file, "<name> (earlier version)", and lists it; the file
   * itself is not changed. Only a server keeps saved points.
   */
  restoreVersion: (fileId: string, versionId: string) => Promise<string | undefined>
  /** Renames a file from what was typed; a blank or unchanged name saves nothing. */
  renameFile: (fileId: string, typedName: string) => void
  /** Lists a file under a folder, or in none when the name is blank; saves nothing if it is there. */
  moveFileToFolder: (fileId: string, typedFolder: string) => void
  /** Removes a file from the server; in the demo, from the list in this tab. */
  deleteFile: (fileId: string) => Promise<void>
  /** One page of the file list; undefined when the server does not answer. */
  fetchFilesPage: (request: FilesPageRequest) => Promise<FilesPage | undefined>
  /** Where a picture of the file's first page, as last saved, is drawn from. */
  thumbnailUrl: (summary: DocumentSummary) => string | undefined
  /** Sends a batch the editor has already applied locally; ignored in the demo. */
  saveOperations: (operations: readonly DesignOperation[]) => void
  /** True while the open file is live, so others' edits arrive at once. */
  isLive: Ref<boolean>
  /** Everyone else on the open file. */
  presence: Ref<PresenceEntry[]>
  /** Changes what this tab shares with the others on the file. */
  updatePresence: LiveFile['updatePresence']
  /** Who this tab is to the others on the file. */
  presenceUser: LiveFile['presenceUser']
}

export interface Editor {
  /** The shown page as the root of a document view; edits still go to the whole file. */
  document: ComputedRef<DesignDocument | undefined>
  /** Every page of the file, in print order. */
  pages: ComputedRef<DesignNode[]>
  activePageId: ComputedRef<string>
  showPage: (pageId: string) => void
  /** Whether every page shows in a column; the view is read-only, and showing a page leaves it. */
  isAllPages: Ref<boolean>
  showAllPages: () => void
  /** Adds a page after the others and shows it. */
  addPage: () => void
  /** Adds a page laid out from a stationery template and shows it. */
  addPageFromTemplate: (template: StationeryTemplate) => void
  renamePage: (pageId: string, name: string) => void
  movePage: (pageId: string, direction: -1 | 1) => void
  /** Moves a page to the place of another, as when its picture is dropped on that one. */
  movePageTo: (pageId: string, targetId: string) => void
  duplicatePage: (pageId: string) => void
  /** Every component of the file, for the components section. */
  components: Readonly<Ref<ComponentEntry[]>>
  addComponentPage: () => void
  /** Whether a layer is a component or an instance, and which file it comes from. */
  nodeRole: (nodeId: string) => NodeRole | undefined
  /** Why the selection cannot become a component, in a few words; nothing when it can. */
  componentBlocker: Readonly<Ref<string | undefined>>
  /** Whether the selection is one component, which can be turned back into a layer. */
  canRemoveComponent: Readonly<Ref<boolean>>
  /** Turns the selected component back into a layer and detaches its instances. */
  removeComponent: () => void
  /** How to make a component on a component page that has none; nothing once it has one. */
  componentPageHint: (pageId: string) => string | undefined
  /** Places an instance of a component in the middle of the shown page. */
  insertComponent: (componentId: string) => void
  /** Places a repeat of a component, a frame holding a few copies in a row, in the middle of the shown page. */
  insertRepeat: (componentId: string) => void
  /** Copies a component of another file in, unless it is already, and places an instance of it. */
  insertLibraryComponent: (component: LibraryComponent) => void
  /** Shows the page a node is on and selects it. */
  showNode: (location: NodeLocation) => void
  goToComponent: () => void
  /** Deletes a page with its layers; the only page is kept. */
  deletePage: (pageId: string) => void
  /** The latest delete of layers, which changes each time one is deleted; a cut does not set it. */
  lastDeletion: Readonly<Ref<DeletedLayers | undefined>>
  selection: Ref<string[]>
  tool: Ref<Tool>
  viewport: Ref<Viewport>
  canvasSize: Ref<{ width: number; height: number }>
  history: Ref<HistoryState>
  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  /** Applies a batch locally, records it for undo and saves it. False when it cannot apply. */
  commit: (operations: readonly DesignOperation[]) => boolean
  /** Sizes a text box the way the canvas lays its text out; the editing box measures with it. */
  measureTextBox: TextBoxMeasurer
  /** The text node being edited in place on the canvas. */
  editingText: Ref<TextEditSession | undefined>
  startTextEdit: (nodeId: string, isNew: boolean) => void
  /** Ends the edit with the typed text: one update, or a delete for a new node left empty. */
  commitTextEdit: (draftText: string, draftSpans: readonly TextSpan[]) => void
  select: (nodeIds: readonly string[]) => void
  /** Selects every shown layer on the page that has the same plain fill as the first selected one. */
  selectSameFill: () => void
  /** The path the pen or polygon tool is drawing, before it is committed. */
  pathDraft: Ref<PathDraft | undefined>
  /** Places the next point of the path, starting one on the first click; a click on the first point closes it. */
  addPathPoint: (point: Point, parentId: string, scale: number) => void
  /** Sets the handle the last point's curve leaves along, as a pen point is dragged out. */
  setPathPointHandle: (handleOut: Point) => void
  /** Commits the path as one node; a polygon closes, a pen line stays open unless asked to close. */
  finishPathDraft: (closed?: boolean) => void
  cancelPathDraft: () => void
  /** The path shown with its anchors and bezier handles, which can be dragged to reshape it. */
  pathEdit: Ref<PathEditSession | undefined>
  /** Shows the anchors of a path node for editing, selecting it. */
  startPathEdit: (nodeId: string) => void
  stopPathEdit: () => void
  /** Picks the anchor whose handles are shown, or none. */
  selectPathAnchor: (selected: PathEditSession['selected']) => void
  /** Removes the picked anchor; the outline closes over the gap. */
  removePathAnchor: () => void
  /** Removes one bezier handle of an anchor, straightening that side of the curve. */
  removePathHandle: (target: PathEditTarget) => void
  /** Switches an anchor between a corner and a smooth point. */
  togglePathAnchor: (address: { contour: number; index: number }) => void
  /** Adds an anchor on the outline at a point, picking it; nothing when the point is off the outline. */
  addPathAnchor: (world: Point, scale: number) => void
  setTool: (tool: Tool) => void
  setCanvasSize: (size: { width: number; height: number }) => void
  /** Pans or zooms to a view, as a drag or the wheel does. */
  setViewport: (viewport: Viewport) => void
  updateNode: (nodeId: string, patch: DesignNodePatch) => void
  deleteSelection: () => void
  nudgeSelection: (deltaX: number, deltaY: number) => void
  selectAll: () => void
  duplicateSelection: () => void
  copySelection: () => void
  cutSelection: () => void
  paste: () => void
  /** Holds the fill, stroke, corners, opacity and effects of the first selected layer. */
  copyStyle: () => void
  /** Sets the held style on every selected layer, as one undo step. */
  pasteStyle: () => void
  /** Mirrors each selected layer in place, left to right or top to bottom, as one undo step. */
  flipSelection: (axis: FlipAxis) => void
  /** Makes the topmost selected rectangle or ellipse a mask for the other selected layers, as one undo step. */
  useSelectionAsMask: () => void
  /** Frees the masks among the selected layers, and the layers they cut, as one undo step. */
  releaseMask: () => void
  /** Whether dragging a layer pulls it into line with its neighbours. */
  snapEnabled: Readonly<Ref<boolean>>
  /** Turns the pull on or off. It is a view setting, so it is not in the file or the history. */
  toggleSnapping: () => void
  /** The layer shown alone while the rest is drawn faintly, if any. */
  isolatedId: Readonly<Ref<string | undefined>>
  /** Isolates the first selected layer. */
  isolateSelection: () => void
  /** Selects the layer after or before the selected one in the layers panel, wrapping round. */
  selectSteppedLayer: (step: 'next' | 'previous') => void
  /** Selects the layer the first selected layer sits in. */
  selectParentLayer: () => void
  /** Whether the first selected layer sits in another layer. */
  canSelectParentLayer: () => boolean
  /** Wraps the selected layers in a frame with auto layout, or starts a layout on a lone frame. */
  addAutoLayout: () => void
  /** Ends isolation. */
  exitIsolation: () => void
  /** Copies a link that opens the file on the first selected layer, and says so in a toast. */
  copyLayerLink: () => Promise<void>
  /** Whether a style has been copied to paste. */
  canPasteStyle: Readonly<Ref<boolean>>
  /** Whether anything has been copied or cut to paste. */
  canPaste: Readonly<Ref<boolean>>
  groupSelection: () => void
  ungroupSelection: () => void
  /** Replaces the selected shapes with one path: their union, subtraction, intersection or exclusion. */
  combineSelection: (operation: BooleanOperation) => void
  makeComponent: () => void
  /** Repeats the selection as one layer, making a component of it first, and focuses its Copies field. */
  repeatSelection: () => void
  /** Why the selection cannot be repeated, in a few words; nothing when it can. */
  repeatBlocker: Readonly<Ref<string | undefined>>
  /** Moves layers dragged in the layers panel in front of, behind or inside another layer. */
  moveLayers: (draggedIds: readonly string[], targetId: string, position: LayerDropPosition) => void
  /** Rises each time a repeat is made from the selection. */
  repeatFocusRequest: Readonly<Ref<number>>
  createInstance: () => void
  detachInstance: () => void
  resetOverrides: () => void
  reorderSelection: (mode: LayerOrderMode) => void
  alignSelection: (kind: AlignKind, relativeTo: AlignTo) => void
  /** Spreads three or more layers evenly, or with `gap` between each, the first staying put. */
  distributeSelection: (axis: DistributeAxis, gap?: number) => void
  /** Sets the opacity of every selected layer, as one undo step. */
  setSelectionOpacity: (percent: number) => void
  /** Sets the fill or stroke colour of every selected layer, as one undo step. */
  setSelectionColour: (key: 'fill' | 'stroke', colour: string) => void
  undo: () => void
  /** Undoes the latest steps together, as repeated Undo does. */
  undoSteps: (count: number) => void
  redo: () => void
  zoomToFit: () => void
  zoomTo: (scale: number) => void
  /** Multiplies the zoom by a factor around the middle of the canvas. */
  zoomBy: (factor: number) => void
  /** Fills the canvas with the selection, up to 400%; nothing when nothing is selected. */
  zoomToSelection: () => void
}

export interface CanvasInteraction {
  /** The document with the running drag's preview applied. */
  shownDocument: ComputedRef<DesignDocument | undefined>
  /** The snap lines the running drag is on. */
  guides: ComputedRef<readonly SnapGuide[]>
  hoveredId: Ref<string | undefined>
  marquee: ComputedRef<Bounds | undefined>
  isBusy: ComputedRef<boolean>
  cursor: ComputedRef<string>
  spaceHeld: Ref<boolean>
  onPointerDown: (event: PointerEvent) => void
  onPointerMove: (event: PointerEvent) => void
  onPointerUp: (event: PointerEvent) => void
  onPointerCancel: (event: PointerEvent) => void
  onPointerLeave: () => void
  onDoubleClick: (event: MouseEvent) => void
  onWheel: (event: WheelEvent) => void
}

/** The fingers on the canvas; each method is true when the event belongs to a pinch. */
export interface PinchGesture {
  press: (pointerId: number, point: Point) => boolean
  move: (pointerId: number, point: Point) => boolean
  lift: (pointerId: number) => boolean
}

export interface ExportController {
  settings: Ref<ExportSettings>
  isExporting: Ref<boolean>
  error: Ref<string | undefined>
  /** Downloads the selection, or the page, with the current settings. */
  run: () => Promise<void>
  /** The frames of the page on show, or of every page in the all pages view, each with the name its file gets. */
  frameTargets: ComputedRef<{ id: string; fileName: string }[]>
  /** Downloads every frame in a ZIP, in the chosen image format. */
  runFrames: () => Promise<void>
  /** What the last ATS check found; undefined before one runs or after the document changes. */
  atsReport: Ref<AtsReport | undefined>
  isCheckingAts: Ref<boolean>
  /** Exports the PDF and reads it back the way an applicant tracking system would. */
  checkAts: () => Promise<void>
  /** Reads a PDF from disk in the browser and checks it on its own, with no open document. */
  checkPdfFile: (file: File) => Promise<void>
  isImportingPdf: Ref<boolean>
  /** What the last import brought in and left out; undefined before one runs. */
  importReport: Ref<PdfImportReport | undefined>
  /** Reads a PDF from disk in the browser and adds its pages to the file, one design page for each, with the text, shapes and pictures. */
  importPdfFile: (file: File, firstPage?: number) => Promise<void>
  /** Imports the pages after the last chunk, from the same file. */
  importNextPdfPages: () => Promise<void>
}

export interface AccessGate {
  screen: Ref<GateScreen>
  /** Asks the server again who is visiting, for when it refuses a request mid-session. */
  recheck: () => Promise<void>
  /** Ends the session on the server, then reloads so the app starts signed out. */
  signOut: () => Promise<void>
}

export interface AccountAdministration {
  /** Pending first, so what needs a decision is on top. */
  accounts: Ref<readonly AccountSummary[]>
  isLoading: Ref<boolean>
  /** The account whose change is on its way, so its buttons wait. */
  busyAccountId: Ref<string | undefined>
  error: Ref<string | undefined>
  load: () => Promise<void>
  changeAccount: (accountId: string, action: AccountAction) => Promise<void>
}

export interface ConnectedAgents {
  /** Newest first. */
  agents: Ref<readonly ConnectedAgent[]>
  isLoading: Ref<boolean>
  /** The agent whose disconnect is on its way, so its button waits. */
  busyAgentId: Ref<string | undefined>
  error: Ref<string | undefined>
  load: () => Promise<void>
  disconnect: (agentId: string) => Promise<void>
}

/** What the actions of the pages and components sections work on. */
export interface PageActionState {
  wholeDocument: Readonly<Ref<DesignDocument | undefined>>
  activePageId: Readonly<Ref<string>>
  selection: Ref<string[]>
  viewport: Readonly<Ref<Viewport>>
  canvasSize: Readonly<Ref<{ width: number; height: number }>>
  commit: Editor['commit']
  showPageById: (pageId: string) => void
  addPageAndShow: (operations: readonly DesignOperation[]) => void
}

/** What a view link shows, and what the visitor may do from there. */
export interface SharedDocument {
  document: DesignDocument
  viewer:
    | { kind: 'owner'; fileId: string }
    | { kind: 'signed-in' }
    | { kind: 'signed-out' }
    | { kind: 'sample' }
}

export type ShareViewerState =
  { status: 'loading' } | { status: 'gone' } | ({ status: 'shown' } & SharedDocument)

/** The ATS rules, with a PDF reader bound to the worker pdf.js reads in. */
export type AtsModule = typeof import('@designo/ats') & {
  extractPdfFacts: (bytes: Uint8Array) => Promise<PdfFacts>
}
