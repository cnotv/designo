import {
  applyOperations,
  checkMakeComponent,
  createImportOperation,
  getChildren,
  getPage,
  getSubtreeIds,
  isInstanceRoot,
  type DesignDocument,
  type DesignNode,
  type DesignOperation,
  type LibraryComponent
} from '@designo/core'
import type { ComponentEntry, InsertRequest, NodeLocation, SelectionChange } from './types.ts'

const NO_CHANGE: SelectionChange = { operations: [], selection: [] }

// A new instance sits beside its component, not on top of it.
const INSTANCE_OFFSET = 24

const onlySelected = (document: DesignDocument, nodeIds: readonly string[]) =>
  nodeIds.length === 1 ? document.nodes[nodeIds[0] ?? ''] : undefined

/**
 * Makes the selected frame or group a component.
 * @param document - The document.
 * @param nodeIds - The selection; one node.
 * @returns The operation, or nothing when the node cannot be a component.
 */
export const createMakeComponentOperations = (
  document: DesignDocument,
  nodeIds: readonly string[]
): SelectionChange => {
  const node = onlySelected(document, nodeIds)
  if (!node || node.isComponent) return NO_CHANGE
  return {
    operations: [{ kind: 'update', id: node.id, patch: { isComponent: true } }],
    selection: [...nodeIds]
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
  if (node.type !== 'frame' && node.type !== 'group') return 'Group it first'
  const holdsComponent = getSubtreeIds(document, node.id).some((id) => {
    const member = document.nodes[id]
    return id !== node.id && (member?.isComponent || member?.sourceId !== undefined)
  })
  if (holdsComponent) return 'Holds a component'
  return checkMakeComponent(document, node) === undefined ? undefined : 'Inside a component'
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
  if (nodeIds.length > 1) return 'Group them first'
  const node = onlySelected(document, nodeIds)
  return node && blockerOfNode(document, node)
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
    operations: [
      {
        kind: 'create',
        id: instanceId,
        type: 'frame',
        parentId: pageId,
        properties: {
          name: `${component.name} repeat`,
          x: Math.round(center.x - component.width / 2),
          y: Math.round(center.y - component.height / 2),
          fill: null,
          layoutMode: 'horizontal',
          layoutGap: NEW_REPEAT_GAP,
          widthSizing: 'hug',
          heightSizing: 'hug'
        }
      },
      {
        kind: 'update',
        id: instanceId,
        patch: { repeatOf: componentId, repeatCount: NEW_REPEAT_COUNT }
      }
    ],
    selection: [instanceId]
  }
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
