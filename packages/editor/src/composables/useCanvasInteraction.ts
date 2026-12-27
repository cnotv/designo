import { createDragCopyOperations } from '../editing/dragCopy.ts'
import { withDrawnComponent } from '../editing/components.ts'
import {
  applyOperations,
  type DesignDocument,
  type DesignNode,
  type DesignOperation
} from '@designo/core'
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { findPageInColumn } from '../editing/allPages.ts'
import { boundsFromPoints, getNodeBounds } from '../editing/geometry.ts'
import {
  createMoveTargetOperations,
  findPathEditTarget,
  getPathEditHandles
} from '../editing/pathEditing.ts'
import { createPathDraftOperation, isPathTool } from '../editing/pathTools.ts'
import {
  createDrawOperation,
  createMoveOperations,
  createResizeOperations,
  createRotateOperations
} from '../editing/operations.ts'
import {
  computeRotation,
  getBoundsCenter,
  getRotatedHandlePositions,
  rotatedBoundsContainPoint,
  normalizeRotation
} from '../editing/rotation.ts'
import {
  findContainerAtPoint,
  findNodeAtPoint,
  getSelectionUnit,
  findNodesInBounds,
  toggleInSelection
} from '../editing/selection.ts'
import { SNAP_THRESHOLD_PX, snapMove, snapResize } from '../editing/snapping.ts'
import { useRulerGuides } from './useRulerGuides.ts'
import { indexDocument } from '../editing/spatialIndex.ts'
import { handleHitRadius } from '../editing/touch.ts'
import type {
  Bounds,
  Interaction,
  Point,
  ResizeHandle,
  SnapResult,
  SnapSettings,
  SpatialIndex
} from '../editing/types.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import { panBy, screenToWorld, worldToScreen, zoomAt } from '../editing/viewport.ts'
import { usePinch } from './usePinch.ts'
import type { EditorStore } from '../stores/types.ts'
import type { CanvasInteraction } from './types.ts'

// A pen point dragged less than this, in world units, stays a corner.
const PEN_DRAG_THRESHOLD = 3
const ROTATE_ZONE_RADIUS = 22
const TOUCH_ROTATE_ZONE_RADIUS = 36
const WHEEL_ZOOM_SPEED = 0.002
const MIDDLE_BUTTON = 1
const SECONDARY_BUTTON = 2

const CURSOR_BY_HANDLE: Record<ResizeHandle, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize'
}

// A corner's outer ring rotates instead of resizing; the cursor hints which one is under the pointer.
type HandleTarget = ResizeHandle | 'rotate'

const CORNER_HANDLES: readonly ResizeHandle[] = ['nw', 'ne', 'se', 'sw']

const ROTATE_CURSOR = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M15 6a7 7 0 1 0 1 6" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/><path d="M15 6a7 7 0 1 0 1 6" fill="none" stroke="black" stroke-width="2" stroke-linecap="round"/><path d="M11 5h5V0" fill="none" stroke="white" stroke-width="4"/><path d="M11 5h5V0" fill="none" stroke="black" stroke-width="2"/></svg>'
)}") 10 10, crosshair`

interface HandleHit {
  target: HandleTarget
  nodeId: string
  bounds: Bounds
  rotation: number
}

const pointerOnCanvas = (event: MouseEvent): Point => {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}

// Every drag but a pan or a pinch follows the pointer in world units.
// A move follows Alt as it is pressed or let go of, so the copy can be chosen part way through.
const followPointer = (state: Interaction, world: Point, altHeld = false): Interaction => {
  if (state.kind === 'idle' || state.kind === 'panning' || state.kind === 'pinching') return state
  return state.kind === 'moving'
    ? { ...state, currentWorld: world, copying: altHeld }
    : { ...state, currentWorld: world }
}

const difference = (from: Point, to: Point): Point => ({ x: to.x - from.x, y: to.y - from.y })

// Snapping applies to moves and resizes only, and only while the threshold is given.
const resolveSnap = (
  document: DesignDocument,
  state: Interaction,
  snap: SnapSettings | undefined
): SnapResult | undefined => {
  if (snap === undefined) return undefined
  if (state.kind !== 'moving' && state.kind !== 'resizing') return undefined
  const delta = difference(state.startWorld, state.currentWorld)
  // A click that did not move the pointer changes nothing: snapping it would nudge the layer to a
  // neighbouring edge and commit that as a move.
  if (delta.x === 0 && delta.y === 0) return undefined
  if (state.kind === 'moving') return snapMove(document, state.nodeIds, delta, snap)
  if (state.kind !== 'resizing') return undefined
  // A rotated node resizes along its own axes, which page-aligned guides cannot line up with.
  if (normalizeRotation(state.rotation) !== 0) return undefined
  const { nodeId, startBounds, handle } = state
  return snapResize(document, { nodeId, startBounds, handle, delta, snap })
}

const previewPathEdit = (
  document: DesignDocument,
  state: Extract<Interaction, { kind: 'editingPath' }>
): DesignOperation[] => {
  const node = document.nodes[state.nodeId]
  const moved =
    state.startWorld.x !== state.currentWorld.x || state.startWorld.y !== state.currentWorld.y
  return node && moved ? createMoveTargetOperations(node, state.target, state.currentWorld) : []
}

const previewDrawing = (
  document: DesignDocument,
  state: Extract<Interaction, { kind: 'drawing' }>,
  keepSquare: boolean
): DesignOperation[] => {
  const { tool, nodeId, parentId, startWorld: start, currentWorld: current } = state
  return withDrawnComponent(
    document,
    createDrawOperation({ tool, nodeId, parentId, start, current, keepSquare })
  )
}

const previewTransform = (
  document: DesignDocument,
  state: Interaction,
  keepSquare: boolean,
  snap: SnapSettings | undefined
): DesignOperation[] => {
  const snapped = resolveSnap(document, state, snap)
  if (state.kind === 'moving') {
    const delta = snapped?.delta ?? difference(state.startWorld, state.currentWorld)
    // The copy is only shown while Alt is held; the originals stay put under it.
    return state.copying
      ? createDragCopyOperations(document, state.nodeIds, delta, createNodeId).operations
      : createMoveOperations(document, state.nodeIds, delta.x, delta.y)
  }
  if (state.kind === 'resizing') {
    const delta = snapped?.delta ?? difference(state.startWorld, state.currentWorld)
    return createResizeOperations(state, delta, keepSquare)
  }
  if (state.kind === 'rotating') {
    const rotation = computeRotation({
      center: state.center,
      startPoint: state.startWorld,
      currentPoint: state.currentWorld,
      startRotation: state.startRotation,
      snap: keepSquare
    })
    return createRotateOperations(document, state.nodeId, rotation)
  }
  return []
}

// A copy dragged out is committed with real ids and selected, so the next drag moves the copy.
const dropCopy = (
  editor: EditorStore,
  document: DesignDocument,
  state: Extract<Interaction, { kind: 'moving' }>,
  snap: SnapSettings | undefined
): void => {
  const delta =
    resolveSnap(document, state, snap)?.delta ?? difference(state.startWorld, state.currentWorld)
  const { operations, rootIds } = createDragCopyOperations(
    document,
    state.nodeIds,
    delta,
    createNodeId
  )
  if (operations.length > 0 && editor.commit(operations)) editor.select(rootIds)
}

const previewOperations = (
  document: DesignDocument,
  state: Interaction,
  keepSquare: boolean,
  snap: SnapSettings | undefined
): DesignOperation[] => {
  if (state.kind === 'editingPath') return previewPathEdit(document, state)
  if (state.kind === 'drawing') return previewDrawing(document, state, keepSquare)
  return previewTransform(document, state, keepSquare, snap)
}

const distanceBetween = (first: Point, second: Point): number =>
  Math.hypot(first.x - second.x, first.y - second.y)

const findHandleAt = (
  editor: EditorStore,
  screenPoint: Point,
  pointerType: string
): HandleHit | undefined => {
  const [nodeId] = editor.selection
  const single = editor.selection.length === 1 && nodeId
  const node = single ? editor.document?.nodes[nodeId] : undefined
  if (!node) return undefined
  const bounds = getNodeBounds(node)
  const viewport = editor.viewport
  const distances = getRotatedHandlePositions(bounds, node.rotation).map(({ handle, point }) => ({
    handle,
    distance: distanceBetween(worldToScreen(viewport, point), screenPoint)
  }))
  const outsideNode = !rotatedBoundsContainPoint(
    bounds,
    node.rotation,
    screenToWorld(viewport, screenPoint)
  )
  const screenSize = {
    width: bounds.width * viewport.scale,
    height: bounds.height * viewport.scale
  }
  const hitRadius = handleHitRadius(pointerType, screenSize, outsideNode)
  const rotateRadius = pointerType === 'touch' ? TOUCH_ROTATE_ZONE_RADIUS : ROTATE_ZONE_RADIUS
  // Finger sized areas overlap on a small node, so the nearest handle wins.
  const resize = distances
    .toSorted((first, second) => first.distance - second.distance)
    .find(({ distance }) => distance <= hitRadius)
  const rotate = distances.find(
    ({ handle, distance }) =>
      CORNER_HANDLES.includes(handle) && distance <= rotateRadius && outsideNode
  )
  const target = resize?.handle ?? (rotate ? 'rotate' : undefined)
  return target ? { target, nodeId: node.id, bounds, rotation: node.rotation } : undefined
}

// The all pages view is read only, so a press on a layer opens its page to work on it, on release
// so that the first finger of a pinch does not. The view shifts by as much as the layer moved,
// which keeps it under the pointer.
const openPageOnRelease = (editor: EditorStore, state: Interaction): void => {
  const document = editor.document
  if (state.kind !== 'openingPage' || !document) return
  const { nodeId } = state
  const shownX = document.nodes[nodeId]?.x ?? 0
  const viewport = editor.viewport
  editor.showNode({ pageId: findPageInColumn(document, nodeId), nodeId })
  const pageX = editor.document?.nodes[nodeId]?.x ?? 0
  editor.setViewport(panBy(viewport, (shownX - pageX) * viewport.scale, 0))
}

// A handle of the selection lies partly outside its layer, so it counts before the layer under it.
// Shift still only selects.
const pressToOpenPage = (
  editor: EditorStore,
  event: PointerEvent,
  world: Point,
  pressed: readonly (string | undefined)[]
): Interaction | undefined => {
  const nodeId = pressed.find((id) => id !== undefined)
  return editor.isAllPages && nodeId && !event.shiftKey
    ? { kind: 'openingPage', nodeId, startWorld: world, currentWorld: world }
    : undefined
}

const startHandleDrag = (
  { nodeId, bounds: startBounds, rotation, target }: HandleHit,
  world: Point
): Interaction =>
  target === 'rotate'
    ? {
        kind: 'rotating',
        nodeId,
        center: getBoundsCenter(startBounds),
        startRotation: rotation,
        startWorld: world,
        currentWorld: world
      }
    : {
        kind: 'resizing',
        nodeId,
        handle: target,
        startBounds,
        rotation,
        startWorld: world,
        currentWorld: world
      }

const findPressedLayer = (
  editor: EditorStore,
  document: DesignDocument,
  index: SpatialIndex,
  world: Point
): DesignNode | undefined => {
  const deepHit = findNodeAtPoint(document, index, world)
  // A detail already picked by a double click stays the target, so it can be moved or edited.
  return deepHit && !editor.selection.includes(deepHit.id)
    ? getSelectionUnit(document, deepHit)
    : deepHit
}

const startSelectToolDrag = (
  editor: EditorStore,
  document: DesignDocument,
  index: SpatialIndex,
  event: PointerEvent,
  world: Point
): Interaction => {
  const handle = findHandleAt(editor, pointerOnCanvas(event), event.pointerType)
  if (handle && !editor.isAllPages) return startHandleDrag(handle, world)
  const hit = findPressedLayer(editor, document, index, world)
  const opening = pressToOpenPage(editor, event, world, [handle?.nodeId, hit?.id])
  if (opening) return opening
  if (!hit) {
    const baseSelection = event.shiftKey ? editor.selection : []
    editor.select(baseSelection)
    return { kind: 'marquee', startWorld: world, currentWorld: world, baseSelection }
  }
  if (event.shiftKey) {
    editor.select(toggleInSelection(editor.selection, hit.id))
    return { kind: 'idle' }
  }
  if (!editor.selection.includes(hit.id)) editor.select([hit.id])
  const nodeIds = [...editor.selection]
  return { kind: 'moving', nodeIds, startWorld: world, currentWorld: world, copying: event.altKey }
}

// In path edit mode a press on an anchor or a bezier handle holds it; anything else is a plain
// press, which ends the edit when it leaves the path.
const startPathEditDrag = (editor: EditorStore, world: Point): Interaction | undefined => {
  const session = editor.pathEdit
  const node = session && editor.document?.nodes[session.nodeId]
  if (!session || !node) return undefined
  const target = findPathEditTarget(
    getPathEditHandles(node, session.selected),
    world,
    editor.viewport.scale
  )
  if (!target) return undefined
  editor.selectPathAnchor({ contour: target.contour, index: target.index })
  return { kind: 'editingPath', nodeId: node.id, target, startWorld: world, currentWorld: world }
}

// A group or a frame holding the layer may be what is selected, as after grouping.
const isWithinSelection = (
  document: DesignDocument,
  selection: readonly string[],
  nodeId: string | null | undefined
): boolean =>
  typeof nodeId === 'string' &&
  (selection.includes(nodeId) ||
    isWithinSelection(document, selection, document.nodes[nodeId]?.parentId))

// A right click picks the layer under it, unless that is already part of what is selected, so the
// menu that opens acts on it.
const selectForMenu = (
  editor: EditorStore,
  document: DesignDocument,
  index: SpatialIndex,
  world: Point
): void => {
  const hit = findNodeAtPoint(document, index, world)
  if (!hit || isWithinSelection(document, editor.selection, hit.id)) return
  editor.select([getSelectionUnit(document, hit).id])
}

const startDrag = (
  editor: EditorStore,
  document: DesignDocument,
  index: SpatialIndex,
  event: PointerEvent,
  spaceHeld: boolean
): Interaction => {
  const screen = pointerOnCanvas(event)
  const world = screenToWorld(editor.viewport, screen)
  const tool = editor.tool
  if (event.button === MIDDLE_BUTTON || spaceHeld || tool === 'hand') {
    return { kind: 'panning', startScreen: screen, startViewport: editor.viewport }
  }
  if (tool === 'select') {
    return (
      startPathEditDrag(editor, world) ?? startSelectToolDrag(editor, document, index, event, world)
    )
  }
  if (isPathTool(tool)) {
    const parentId = editor.pathDraft?.parentId ?? findContainerAtPoint(document, index, world)
    editor.addPathPoint(world, parentId, editor.viewport.scale)
    return { kind: 'placingPoint', startWorld: world, currentWorld: world }
  }
  const parentId = findContainerAtPoint(document, index, world)
  const nodeId = createNodeId(tool)
  return { kind: 'drawing', tool, nodeId, parentId, startWorld: world, currentWorld: world }
}

const pickCursor = (
  editor: EditorStore,
  state: Interaction,
  spaceHeld: boolean,
  hoveredHandle: HandleTarget | undefined
): string => {
  if (state.kind === 'panning') return 'grabbing'
  if (spaceHeld || editor.tool === 'hand') return 'grab'
  if (editor.tool !== 'select') return 'crosshair'
  if (state.kind === 'rotating') return ROTATE_CURSOR
  if (state.kind === 'resizing') return CURSOR_BY_HANDLE[state.handle]
  if (hoveredHandle === 'rotate') return ROTATE_CURSOR
  return hoveredHandle ? CURSOR_BY_HANDLE[hoveredHandle] : 'default'
}

// Built once per committed document, not per pointer event, so a hit test reads the index.
const useHitIndex = (editor: EditorStore) =>
  computed(() => {
    const document = editor.document
    return document ? indexDocument(document) : undefined
  })

// While a path is being drawn it is shown as an open outline that ends at the pointer.
const draftOperations = (editor: EditorStore, pending: Point | undefined): DesignOperation[] => {
  const draft = editor.pathDraft
  return draft ? [createPathDraftOperation(draft, { closed: false, pending })] : []
}

const usePreview = (
  editor: EditorStore,
  interaction: Ref<Interaction>,
  shiftHeld: Ref<boolean>,
  snap: ComputedRef<SnapSettings | undefined>,
  pendingPoint: Ref<Point | undefined>
) =>
  computed(() => {
    const document = editor.document
    if (!document) return undefined
    const operations = [
      ...previewOperations(document, interaction.value, shiftHeld.value, snap.value),
      ...draftOperations(editor, pendingPoint.value)
    ]
    if (operations.length === 0) return document
    const result = applyOperations(document, operations)
    return result.ok ? result.document : document
  })

const findHoveredId = (
  editor: EditorStore,
  index: SpatialIndex | undefined,
  world: Point
): string | undefined => {
  const document = editor.document
  const canHover = document && index && editor.tool === 'select'
  const hit = canHover ? findNodeAtPoint(document, index, world) : undefined
  return hit && document ? getSelectionUnit(document, hit).id : undefined
}

// Dragging a pen point out of where it was placed bends the curve that leaves it.
const dragPenHandle = (editor: EditorStore, state: Interaction, world: Point): void => {
  const isPenDrag =
    state.kind === 'placingPoint' &&
    editor.tool === 'pen' &&
    distanceBetween(state.startWorld, world) >= PEN_DRAG_THRESHOLD
  if (isPenDrag) editor.setPathPointHandle(world)
}

const useGuides = (
  editor: EditorStore,
  interaction: Ref<Interaction>,
  snap: ComputedRef<SnapSettings | undefined>
) =>
  computed(() => {
    const document = editor.document
    return document ? (resolveSnap(document, interaction.value, snap.value)?.guides ?? []) : []
  })

// A double click in path edit mode switches the anchor under it between corner and smooth, removes
// the bezier handle under it, or adds an anchor where it lands on the outline. True when it was one of those.
const editPathAt = (editor: EditorStore, world: Point): boolean => {
  const session = editor.pathEdit
  const node = session && editor.document?.nodes[session.nodeId]
  if (!node) return false
  const scale = editor.viewport.scale
  const target = findPathEditTarget(getPathEditHandles(node, session.selected), world, scale)
  if (target?.part === 'anchor') editor.togglePathAnchor(target)
  else if (target) editor.removePathHandle(target)
  else editor.addPathAnchor(world, scale)
  return true
}

const doubleClickAt = (
  editor: EditorStore,
  index: SpatialIndex | undefined,
  world: Point
): void => {
  if (editor.tool === 'hand') return
  if (editor.pathDraft) {
    editor.finishPathDraft()
    return
  }
  if (editPathAt(editor, world)) return
  const document = editor.document
  const hit = document && index && findNodeAtPoint(document, index, world)
  if (hit?.type === 'path') {
    editor.startPathEdit(hit.id)
    return
  }
  if (!hit) return
  // A double click goes into a component, a repeat or an instance, to the detail under it.
  editor.select([hit.id])
  if (hit.type === 'text') editor.startTextEdit(hit.id, false)
}

const zoomOrPan = (editor: EditorStore, event: WheelEvent): void => {
  event.preventDefault()
  if (event.ctrlKey || event.metaKey || editor.tool === 'hand') {
    const factor = Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED)
    editor.setViewport(zoomAt(editor.viewport, pointerOnCanvas(event), factor))
    return
  }
  editor.setViewport(panBy(editor.viewport, -event.deltaX, -event.deltaY))
}

// The threshold is a screen distance, so it shrinks in world units as the view zooms in. There is
// none while a resize keeps its proportions, which would move an edge off the guide it snapped to.
const useSnapSettings = (
  editor: EditorStore,
  interaction: Ref<Interaction>,
  shiftHeld: Ref<boolean>,
  snapDisabled: Ref<boolean>
) => {
  const { lines: guideLines } = useRulerGuides(editor)
  return computed(() =>
    snapDisabled.value ||
    !editor.snapEnabled ||
    (shiftHeld.value && interaction.value.kind === 'resizing')
      ? undefined
      : { threshold: SNAP_THRESHOLD_PX / editor.viewport.scale, lines: guideLines.value }
  )
}

// What letting go of the pointer commits: a copy dragged out, or the operations the drag previewed.
const commitInteraction = (
  editor: EditorStore,
  document: DesignDocument,
  state: Interaction,
  keepSquare: boolean,
  snap: SnapSettings | undefined
): void => {
  if (state.kind === 'moving' && state.copying) {
    dropCopy(editor, document, state, snap)
    return
  }
  const operations = previewOperations(document, state, keepSquare, snap)
  if (operations.length === 0 || !editor.commit(operations)) return
  if (state.kind !== 'drawing') return
  editor.select([state.nodeId])
  editor.setTool('select')
  if (state.tool === 'text') editor.startTextEdit(state.nodeId, true)
}

/**
 * Turns pointer and wheel input on the canvas into panning, zooming, selection and edits.
 * While a drag runs, its operations are previewed on a copy of the document and committed once
 * on pointer up, so a drag is one undo step and one save.
 * @param editor - The editor state.
 * @returns What the canvas shows, and the handlers to attach to it.
 */
export const useCanvasInteraction = (editor: EditorStore): CanvasInteraction => {
  const interaction = ref<Interaction>({ kind: 'idle' })
  const hoveredId = ref<string>()
  const hoveredHandle = ref<HandleTarget>()
  const spaceHeld = ref(false)
  const shiftHeld = ref(false)
  const snapDisabled = ref(false)
  // Where the pointer is while a path is being drawn, which the outline runs on to.
  const pendingPoint = ref<Point>()
  const snap = useSnapSettings(editor, interaction, shiftHeld, snapDisabled)

  const hitIndex = useHitIndex(editor)
  const pinch = usePinch(editor, interaction)

  const worldAt = (event: MouseEvent): Point =>
    screenToWorld(editor.viewport, pointerOnCanvas(event))

  const updateHover = (event: PointerEvent): void => {
    hoveredHandle.value = findHandleAt(editor, pointerOnCanvas(event), event.pointerType)?.target
    hoveredId.value = findHoveredId(editor, hitIndex.value, worldAt(event))
  }

  const onPointerMove = (event: PointerEvent): void => {
    if (pinch.move(event.pointerId, pointerOnCanvas(event))) return
    shiftHeld.value = event.shiftKey
    snapDisabled.value = event.ctrlKey || event.metaKey
    const state = interaction.value
    const document = editor.document
    pendingPoint.value = editor.pathDraft ? worldAt(event) : undefined
    if (state.kind === 'idle') {
      updateHover(event)
      return
    }
    if (state.kind === 'panning') {
      const moved = difference(state.startScreen, pointerOnCanvas(event))
      editor.setViewport(panBy(state.startViewport, moved.x, moved.y))
      return
    }
    interaction.value = followPointer(state, worldAt(event), event.altKey)
    dragPenHandle(editor, state, worldAt(event))
    const index = hitIndex.value
    if (state.kind === 'marquee' && document && index) {
      const marquee = boundsFromPoints(state.startWorld, worldAt(event))
      const found = findNodesInBounds(document, index, marquee)
      editor.select([...new Set([...state.baseSelection, ...found])])
    }
  }

  const onPointerUp = (event: PointerEvent): void => {
    if (pinch.lift(event.pointerId)) return
    const state = followPointer(interaction.value, worldAt(event), event.altKey)
    openPageOnRelease(editor, state)
    const document = editor.document
    interaction.value = { kind: 'idle' }
    if (!document) return
    snapDisabled.value = event.ctrlKey || event.metaKey
    commitInteraction(editor, document, state, shiftHeld.value, snap.value)
  }

  return {
    shownDocument: usePreview(editor, interaction, shiftHeld, snap, pendingPoint),
    guides: useGuides(editor, interaction, snap),
    hoveredId,
    marquee: computed(() =>
      interaction.value.kind === 'marquee'
        ? boundsFromPoints(interaction.value.startWorld, interaction.value.currentWorld)
        : undefined
    ),
    isBusy: computed(() => interaction.value.kind !== 'idle'),
    cursor: computed(() =>
      pickCursor(editor, interaction.value, spaceHeld.value, hoveredHandle.value)
    ),
    spaceHeld,
    onPointerDown: (event: PointerEvent) => {
      const document = editor.document
      const index = hitIndex.value
      if (!document || !index) return
      // A right click opens the context menu instead of starting a drag.
      if (event.button === SECONDARY_BUTTON) {
        selectForMenu(editor, document, index, worldAt(event))
        return
      }
      ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
      if (pinch.press(event.pointerId, pointerOnCanvas(event))) return
      shiftHeld.value = event.shiftKey
      snapDisabled.value = event.ctrlKey || event.metaKey
      interaction.value = startDrag(editor, document, index, event, spaceHeld.value)
    },
    onPointerMove,
    onPointerUp,
    // The browser took the touch over, so the drag it was part of is dropped, not committed.
    onPointerCancel: (event: PointerEvent) => {
      pinch.lift(event.pointerId)
      interaction.value = { kind: 'idle' }
    },
    onDoubleClick: (event: MouseEvent) => doubleClickAt(editor, hitIndex.value, worldAt(event)),
    onPointerLeave: () => {
      hoveredId.value = undefined
    },
    onWheel: (event: WheelEvent) => zoomOrPan(editor, event)
  }
}
