import {
  applyOperations,
  checkMakeComponent,
  createImportOperation,
  getChildren,
  getPageNodes,
  getPage,
  getSubtreeIds,
  isInstanceRoot,
  type DesignDocument,
  type DesignNode,
  type DesignOperation,
  type LibraryComponent
} from '@designo/core'
import { createGroupOperations } from './grouping.ts'
import { createAddComponentPageOperations } from './pages.ts'
import { getTopmostIds } from './selection.ts'
import type { ComponentEntry, InsertRequest, NodeLocation, SelectionChange } from './types.ts'

const NO_CHANGE: SelectionChange = { operations: [], selection: [] }

// A new instance sits beside its component, not on top of it.
const INSTANCE_OFFSET = 24

const onlySelected = (document: DesignDocument, nodeIds: readonly string[]) =>
  nodeIds.length === 1 ? document.nodes[nodeIds[0] ?? ''] : undefined

/**
 * Makes the selection a component. A lone frame or group becomes one itself; any other layer, or
 * several sibling layers, are grouped first and the group becomes the component.
 * @param document - The document.
 * @param nodeIds - The selection.
 * @param groupId - The id for the group, when one is needed.
 * @returns The operations and the component as the new selection; nothing when it cannot be one.
 */
export const createMakeComponentOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  groupId: string
): SelectionChange => {
  if (getComponentBlocker(document, nodeIds) !== undefined) return NO_CHANGE
  const node = onlySelected(document, nodeIds)
  if (node && (node.type === 'frame' || node.type === 'group'))
    return {
      operations: [{ kind: 'update', id: node.id, patch: { isComponent: true } }],
      selection: [...nodeIds]
    }
  const grouped = createGroupOperations(document, nodeIds, groupId)
  if (grouped.operations.length === 0) return NO_CHANGE
  return {
    operations: [
      ...grouped.operations,
      {
        kind: 'update',
        id: groupId,
        patch: { isComponent: true, name: getGroupName(document, nodeIds) }
      }
    ],
    selection: [groupId]
  }
}

/**
 * Turns the selected component back into an ordinary layer. Its instances are detached first, so they
 * keep their look instead of pointing at something that no longer is a component.
 * @param document - The whole document.
 * @param nodeIds - The selection; one component.
 * @returns The operations, or nothing unless a component is selected.
 */
export const createRemoveComponentOperations = (
  document: DesignDocument,
  nodeIds: readonly string[]
): SelectionChange => {
  const component = onlySelected(document, nodeIds)
  if (!component?.isComponent) return NO_CHANGE
  const instanceIds = Object.values(document.nodes)
    .filter((node) => node.sourceId === component.id && isInstanceRoot(document, node))
    .map((node) => node.id)
  return {
    operations: [
      ...createDetachOperations(document, instanceIds).operations,
      { kind: 'update', id: component.id, patch: { isComponent: false } }
    ],
    selection: [...nodeIds]
  }
}

const blockerOfNode = (document: DesignDocument, node: DesignNode): string | undefined => {
  if (node.isComponent) return 'Already one'
  if (node.sourceId !== undefined) return 'Detach it first'
  const holdsComponent = getSubtreeIds(document, node.id).some((id) => {
    const member = document.nodes[id]
    return id !== node.id && (member?.isComponent || member?.sourceId !== undefined)
  })
  if (holdsComponent) return 'Holds a component'
  // A layer that is not a frame is wrapped in a group, so it is judged as the group it will be.
  const asGroup: DesignNode = { ...node, type: 'group' }
  return checkMakeComponent(document, asGroup) === undefined ? undefined : 'Inside a component'
}

/**
 * Says in a few words why the selection cannot become a component, for the menu entry.
 * @param document - The whole document.
 * @param nodeIds - The selection.
 * @returns The reason; nothing when it can, or when nothing is selected.
 */
export const getComponentBlocker = (
  document: DesignDocument,
  nodeIds: readonly string[]
): string | undefined => {
  const nodes = getTopmostIds(document, nodeIds).flatMap((id) => document.nodes[id] ?? [])
  if (nodes.length > 1 && new Set(nodes.map((node) => node.parentId)).size > 1)
    return 'Pick layers in one frame'
  if (nodes.length > 1 && nodes.some((node) => node.isComponent)) return 'Holds a component'
  return nodes.length === 1 ? blockerOfNode(document, nodes[0] as DesignNode) : undefined
}

/**
 * Says how to make a component on a component page that has none, so an empty page, or one holding
 * only loose layers, is not mistaken for a component.
 * @param document - The whole document.
 * @param pageId - The component page.
 * @returns The hint, or nothing when the page has a component.
 */
export const getComponentPageHint = (
  document: DesignDocument,
  pageId: string
): string | undefined => {
  if (getComponentList(document).some((component) => component.pageId === pageId)) return undefined
  return getChildren(document, pageId).length === 0
    ? 'No component yet. Draw a frame on this page.'
    : 'No component yet. Choose Create component on a frame or group; group loose layers first.'
}

/**
 * Places an instance of the selected component beside it and selects the instance.
 * @param document - The document.
 * @param nodeIds - The selection; one component.
 * @param instanceId - The id for the new instance.
 * @returns The operation and the instance as the new selection; nothing unless a component is selected.
 */
export const createInstanceOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  instanceId: string
): SelectionChange => {
  const component = onlySelected(document, nodeIds)
  if (!component?.isComponent || !component.parentId) return NO_CHANGE
  const operation: DesignOperation = {
    kind: 'createInstance',
    id: instanceId,
    componentId: component.id,
    parentId: component.parentId,
    x: component.x + component.width + INSTANCE_OFFSET,
    y: component.y
  }
  return { operations: [operation], selection: [instanceId] }
}

/**
 * Turns the selected instances into plain nodes.
 * @param document - The document.
 * @param nodeIds - The selection.
 * @returns One operation per selected instance; nothing for the rest.
 */
export const createDetachOperations = (
  document: DesignDocument,
  nodeIds: readonly string[]
): SelectionChange => ({
  operations: nodeIds.flatMap((id): DesignOperation[] => {
    const node = document.nodes[id]
    return node && isInstanceRoot(document, node) ? [{ kind: 'detachInstance', id }] : []
  }),
  selection: [...nodeIds]
})

/**
 * Makes the selected instance nodes follow their component again.
 * @param document - The document.
 * @param nodeIds - The selection.
 * @returns One operation per selected node that belongs to an instance and has overrides.
 */
export const createResetOverridesOperations = (
  document: DesignDocument,
  nodeIds: readonly string[]
): SelectionChange => ({
  operations: nodeIds.flatMap((id): DesignOperation[] =>
    document.nodes[id]?.sourceId === undefined ? [] : [{ kind: 'resetOverrides', id }]
  ),
  selection: [...nodeIds]
})

/**
 * Lists every component of a document, wherever it was designed.
 * @param document - The whole document.
 * @returns The components with their page, by name.
 */
export const getComponentList = (document: DesignDocument): ComponentEntry[] =>
  Object.values(document.nodes)
    .filter((node) => node.isComponent)
    .map((node) => ({ id: node.id, name: node.name, pageId: getPage(document, node.id)?.id ?? '' }))
    .toSorted((first, second) => first.name.localeCompare(second.name))

/**
 * Places an instance of a component on a page, centred on a point, and selects it.
 * @param document - The whole document.
 * @param request - The component, the page, the point and the new id.
 * @returns The operation and the instance as the new selection; nothing without that component.
 */
export const createInsertInstanceOperations = (
  document: DesignDocument,
  { componentId, pageId, center, instanceId }: InsertRequest
): SelectionChange => {
  const component = document.nodes[componentId]
  if (!component?.isComponent) return NO_CHANGE
  const operation: DesignOperation = {
    kind: 'createInstance',
    id: instanceId,
    componentId,
    parentId: pageId,
    x: Math.round(center.x - component.width / 2),
    y: Math.round(center.y - component.height / 2)
  }
  return { operations: [operation], selection: [instanceId] }
}

// A new repeat shows a few copies in a row, which is what most repeats are.
const NEW_REPEAT_COUNT = 3
const NEW_REPEAT_GAP = 16

/**
 * Places a repeat of a component on a page, centred on a point, and selects it. The repeat is a
 * frame with an auto layout, so its copies sit in a row without a layer each in the way.
 * @param document - The whole document.
 * @param request - The component, the page, the point and the new id.
 * @returns The operations and the repeat as the new selection; nothing without that component.
 */
export const createInsertRepeatOperations = (
  document: DesignDocument,
  { componentId, pageId, center, instanceId }: InsertRequest
): SelectionChange => {
  const component = document.nodes[componentId]
  if (!component?.isComponent) return NO_CHANGE
  return {
    operations: getRepeatOperations(
      component,
      { id: instanceId, parentId: pageId, count: NEW_REPEAT_COUNT },
      {
        x: Math.round(center.x - component.width / 2),
        y: Math.round(center.y - component.height / 2)
      }
    ),
    selection: [instanceId]
  }
}

const getRepeatOperations = (
  component: DesignNode,
  repeat: { id: string; parentId: string; order?: number; count: number },
  position: { x: number; y: number }
): DesignOperation[] => [
  {
    kind: 'create',
    id: repeat.id,
    type: 'frame',
    parentId: repeat.parentId,
    ...(repeat.order === undefined ? {} : { order: repeat.order }),
    properties: {
      name: `${component.name} repeat`,
      ...position,
      fill: null,
      layoutMode: 'horizontal',
      layoutGap: NEW_REPEAT_GAP,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  },
  {
    kind: 'update',
    id: repeat.id,
    patch: { repeatOf: component.id, repeatCount: repeat.count, repeatColumns: 1 }
  }
]

/**
 * Says why the selection cannot be repeated, or nothing when it can: an instance repeats its
 * component, and anything that can be a component repeats through one.
 * @param document - The document.
 * @param nodeIds - The selection.
 * @returns The reason, in a few words; nothing when it can, or when nothing is selected.
 */
export const getRepeatBlocker = (
  document: DesignDocument,
  nodeIds: readonly string[]
): string | undefined => {
  const node = onlySelected(document, nodeIds)
  if (node && (node.isComponent || isInstanceRoot(document, node))) return undefined
  return getComponentBlocker(document, nodeIds)
}

/**
 * Turns whatever is selected into a repeat of one copy, in its place. A component gets its repeat
 * beside it. An instance is swapped for a repeat of its component. Any other layers are grouped, the
 * group is made a component and moved to a component page, and the repeat takes the layers' place.
 * @param document - The document.
 * @param nodeIds - The selection.
 * @param ids - The ids for the group, the repeat and a component page, each used only when needed.
 * @returns The operations, and the repeat as the new selection; nothing when it cannot be done.
 */
export const createRepeatSelectionOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  ids: { groupId: string; repeatId: string; pageId: string }
): SelectionChange => {
  if (getRepeatBlocker(document, nodeIds) !== undefined) return NO_CHANGE
  const node = onlySelected(document, nodeIds)
  const copied = node?.sourceId === undefined ? undefined : document.nodes[node.sourceId]
  const operations = node?.isComponent
    ? getRepeatBesideOperations(node, ids.repeatId)
    : copied?.isComponent && node
      ? getRepeatInPlaceOperations(copied, node, ids.repeatId, [{ kind: 'delete', id: node.id }])
      : getRepeatOfLayersOperations(document, nodeIds, ids)
  return operations.length === 0 ? NO_CHANGE : { operations, selection: [ids.repeatId] }
}

const getRepeatBesideOperations = (component: DesignNode, repeatId: string): DesignOperation[] =>
  component.parentId === null
    ? []
    : getRepeatOperations(
        component,
        { id: repeatId, parentId: component.parentId, count: 1 },
        { x: component.x, y: component.y + component.height + INSTANCE_OFFSET }
      )

const getRepeatInPlaceOperations = (
  component: DesignNode,
  shown: DesignNode,
  repeatId: string,
  before: DesignOperation[]
): DesignOperation[] =>
  shown.parentId === null
    ? []
    : [
        ...before,
        ...getRepeatOperations(
          component,
          { id: repeatId, parentId: shown.parentId, order: shown.order, count: 1 },
          { x: shown.x, y: shown.y }
        )
      ]

// The layers become a component on a component page, and one copy of it stands where they were.
const getRepeatOfLayersOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  ids: { groupId: string; repeatId: string; pageId: string }
): DesignOperation[] => {
  const made = createMakeComponentOperations(document, nodeIds, ids.groupId)
  const prepared = applyOperations(document, made.operations)
  const component = prepared.ok ? prepared.document.nodes[made.selection[0] ?? ''] : undefined
  if (!component) return []
  const existingPage = getPageNodes(document).find((page) => page.isComponentPage)
  const toComponentPage: DesignOperation[] = [
    ...(existingPage ? [] : createAddComponentPageOperations(document, ids.pageId)),
    { kind: 'move', id: component.id, parentId: existingPage?.id ?? ids.pageId }
  ]
  return [
    ...made.operations,
    ...toComponentPage,
    ...getRepeatInPlaceOperations(component, component, ids.repeatId, [])
  ]
}

/**
 * Places an instance of another file's component, copying the component in first unless the file
 * has it already; a copy that is there is left alone, since only accepting an update changes it.
 * @param document - The whole document.
 * @param component - The component as its source has it.
 * @param request - The page, the point, the new instance id and an id for a new library page.
 * @returns The operations, as one step, and the instance as the new selection.
 */
export const createInsertLibraryOperations = (
  document: DesignDocument,
  component: LibraryComponent,
  request: Omit<InsertRequest, 'componentId'> & { libraryPageId: string }
): SelectionChange => {
  const { componentId } = component
  const copy = document.libraries?.[componentId]
    ? []
    : [createImportOperation(document, component, request.libraryPageId)]
  const copied = applyOperations(document, copy)
  if (!copied.ok) return NO_CHANGE
  const placed = createInsertInstanceOperations(copied.document, { ...request, componentId })
  return { operations: [...copy, ...placed.operations], selection: placed.selection }
}

/**
 * Finds what the selected instance node copies.
 * @param document - The whole document.
 * @param nodeIds - The selection; one node of an instance.
 * @returns The copied node and its page; nothing for other selections or a deleted original.
 */
export const findOriginal = (
  document: DesignDocument,
  nodeIds: readonly string[]
): NodeLocation | undefined => {
  const nodeId = onlySelected(document, nodeIds)?.sourceId
  const pageId = nodeId ? getPage(document, nodeId)?.id : undefined
  return nodeId && pageId ? { nodeId, pageId } : undefined
}

/**
 * Makes a frame drawn at the top of a component page a component, with no further step.
 * @param document - The document being drawn on.
 * @param operation - The operation that creates the drawn node.
 * @returns The operation, followed by the one that makes the frame a component when it applies.
 */
export const withDrawnComponent = (
  document: DesignDocument,
  operation: DesignOperation
): DesignOperation[] =>
  operation.kind === 'create' &&
  operation.type === 'frame' &&
  document.nodes[operation.parentId]?.isComponentPage
    ? [operation, { kind: 'update', id: operation.id, patch: { isComponent: true } }]
    : [operation]

// A group made of one layer is named after it; several layers keep the group's own name.
const getGroupName = (document: DesignDocument, nodeIds: readonly string[]): string =>
  onlySelected(document, nodeIds)?.name ?? 'Group'
