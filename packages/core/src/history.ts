import { applyOperation, applyOperations, getChildren, getSubtreeIds } from './document.ts'
import { invertCommentOperation, isCommentOperation } from './comments.ts'
import { invertStyleOperation, isStyleOperation, STYLE_LINK_KEYS } from './styles.ts'
import { invertPagesOperation, isPagesOperation } from './copyPages.ts'
import { invertLibraryOperation, isLibraryOperation } from './libraries.ts'
import type {
  CommentOperation,
  DesignDocument,
  DocumentMetadata,
  LibraryOperation,
  DesignNode,
  DesignNodePatch,
  DesignOperation,
  StyleOperation
} from './types.ts'

// Editing a bound or styled property changes how the node is linked, so undo gives the links back too.
const pickPreviousValues = (node: DesignNode, patch: DesignNodePatch): DesignNodePatch => {
  const linkKeys = STYLE_LINK_KEYS.some((key) => node[key] !== undefined) ? STYLE_LINK_KEYS : []
  return Object.fromEntries(
    [...new Set([...Object.keys(patch), ...linkKeys])].map((key) => [
      key,
      // Light is stored as no theme at all, which a patch sent as JSON cannot say.
      key === 'theme' ? (node.theme ?? 'light') : node[key as keyof DesignNodePatch]
    ])
  ) as DesignNodePatch
}

const nodeProperties = (node: DesignNode): DesignNodePatch => {
  const { id: _id, type: _type, parentId: _parentId, order: _order, ...properties } = node
  return properties
}

// Puts back what detaching or resetting changed: the links, and the values the overrides held.
const restoreComponentState = (document: DesignDocument, nodeId: string): DesignOperation[] =>
  getSubtreeIds(document, nodeId).flatMap((id) => {
    const node = document.nodes[id]
    if (!node) return []
    const overridden = Object.fromEntries(
      (node.overrides ?? []).map((key) => [key, node[key as keyof DesignNode]])
    )
    return [
      {
        kind: 'update' as const,
        id,
        patch: { ...overridden, sourceId: node.sourceId, overrides: node.overrides }
      }
    ]
  })

const recreateSubtree = (document: DesignDocument, node: DesignNode): DesignOperation[] => {
  if (node.type === 'page') {
    return [
      { kind: 'createPage', id: node.id, order: node.order, properties: nodeProperties(node) },
      ...getChildren(document, node.id).flatMap((child) => recreateSubtree(document, child))
    ]
  }
  if (node.parentId === null) return []
  return [
    {
      kind: 'create',
      id: node.id,
      type: node.type,
      parentId: node.parentId,
      order: node.order,
      properties: nodeProperties(node)
    },
    ...getChildren(document, node.id).flatMap((child) => recreateSubtree(document, child))
  ]
}

const CREATING_KINDS: readonly string[] = ['create', 'createPage', 'createInstance']
const RESTORING_KINDS: readonly string[] = ['detachInstance', 'resetOverrides']

// The name, metadata, styles and comments sit beside the nodes, so their undo reads no node.
type OperationBesideNodes = Extract<
  DesignOperation,
  | { kind: 'renameDocument' | 'setDocumentFolder' | 'updateMetadata' }
  | StyleOperation
  | CommentOperation
>

const isOperationBesideNodes = (operation: DesignOperation): operation is OperationBesideNodes =>
  operation.kind === 'renameDocument' ||
  operation.kind === 'setDocumentFolder' ||
  operation.kind === 'updateMetadata' ||
  isStyleOperation(operation) ||
  isCommentOperation(operation)

// Copies of components and of pages put several nodes in at once, so their undo reads no one node.
type OperationOnWholeFile = LibraryOperation | Extract<DesignOperation, { kind: 'putPages' }>

const isOperationOnWholeFile = (operation: DesignOperation): operation is OperationOnWholeFile =>
  isLibraryOperation(operation) || isPagesOperation(operation)

const invertOperationOnWholeFile = (
  document: DesignDocument,
  operation: OperationOnWholeFile
): DesignOperation[] =>
  isPagesOperation(operation)
    ? invertPagesOperation(operation)
    : invertLibraryOperation(document, operation)

const invertOperationBesideNodes = (
  document: DesignDocument,
  operation: OperationBesideNodes
): DesignOperation[] => {
  if (operation.kind === 'renameDocument') return [{ kind: 'renameDocument', name: document.name }]
  if (operation.kind === 'setDocumentFolder')
    return [{ kind: 'setDocumentFolder', folder: document.folder ?? '' }]
  if (operation.kind === 'updateMetadata') {
    return [
      {
        kind: 'updateMetadata',
        patch: Object.fromEntries(
          Object.keys(operation.patch).map((key) => [
            key,
            document.metadata?.[key as keyof DocumentMetadata] ?? ''
          ])
        )
      }
    ]
  }
  return isStyleOperation(operation)
    ? invertStyleOperation(document, operation)
    : invertCommentOperation(document, operation)
}

/**
 * Works out the operations that undo one operation, read against the document it applies to.
 * @param document - The document before the operation.
 * @param operation - The operation to undo.
 * @returns The operations that restore the document, in order; empty when there is nothing to undo.
 */
export const invertOperation = (
  document: DesignDocument,
  operation: DesignOperation
): DesignOperation[] => {
  if (isOperationBesideNodes(operation)) return invertOperationBesideNodes(document, operation)
  if (isOperationOnWholeFile(operation)) return invertOperationOnWholeFile(document, operation)
  if (CREATING_KINDS.includes(operation.kind)) return [{ kind: 'delete', id: operation.id }]
  const node = document.nodes[operation.id]
  if (!node) return []
  if (operation.kind === 'update') {
    return [{ kind: 'update', id: node.id, patch: pickPreviousValues(node, operation.patch) }]
  }
  if (operation.kind === 'delete') return recreateSubtree(document, node)
  if (RESTORING_KINDS.includes(operation.kind)) return restoreComponentState(document, node.id)
  if (operation.kind === 'reorderPage') {
    return [{ kind: 'reorderPage', id: node.id, order: node.order }]
  }
  if (node.parentId === null) return []
  return [{ kind: 'move', id: node.id, parentId: node.parentId, order: node.order }]
}

const GEOMETRY_KEYS = ['x', 'y', 'width', 'height'] as const

// Automatic layout moves and sizes nodes the batch never named, so undoing the named edits can
// leave them where layout put them.
const restoreGeometry = (
  before: DesignDocument,
  after: DesignDocument,
  backward: readonly DesignOperation[]
): DesignOperation[] => {
  const undone = applyOperations(after, backward)
  if (!undone.ok) return []
  return Object.values(undone.document.nodes).flatMap((node) => {
    const was = before.nodes[node.id]
    if (!was || GEOMETRY_KEYS.every((key) => node[key] === was[key])) return []
    const { x, y, width, height, pathData } = was
    // The outline comes along, or resizing a path back would scale it.
    const outline = was.type === 'path' ? { pathData } : {}
    return [{ kind: 'update' as const, id: node.id, patch: { x, y, width, height, ...outline } }]
  })
}

/**
 * Works out the operations that undo a whole batch, which run in reverse order of the batch.
 * @param document - The document before the batch.
 * @param operations - The batch to undo, which must apply cleanly to the document.
 * @returns The operations that restore the document.
 */
export const invertOperations = (
  document: DesignDocument,
  operations: readonly DesignOperation[]
): DesignOperation[] => {
  const applied = operations.reduce<{ document: DesignDocument; inverses: DesignOperation[][] }>(
    (state, operation) => {
      const result = applyOperation(state.document, operation)
      return {
        document: result.ok ? result.document : state.document,
        inverses: [invertOperation(state.document, operation), ...state.inverses]
      }
    },
    { document, inverses: [] }
  )
  const backward = applied.inverses.flat()
  return [...backward, ...restoreGeometry(document, applied.document, backward)]
}
