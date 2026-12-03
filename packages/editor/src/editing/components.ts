import { getPage, isInstanceRoot, type DesignDocument, type DesignOperation } from '@designo/core'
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
