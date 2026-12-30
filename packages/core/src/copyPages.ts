import { getPageNodes, getSubtreeIds } from './document.ts'
import { hashText } from './libraries.ts'
import type {
  DesignComment,
  DesignDocument,
  DesignNode,
  DesignOperation,
  LibraryLink,
  OperationResult,
  PagesCopy
} from './types.ts'

const MAX_ID_LENGTH = 64
const PART_HASH_LENGTH = 12

export type CopyPagesResult =
  | { ok: true; operation: Extract<DesignOperation, { kind: 'putPages' }> }
  | { ok: false; error: string }

// Ids that hold a colon are made of the ids of the nodes they derive from (an instance's layers, a
// repeat's copies), so each part is renamed on its own and the derivation still reads the same.
const renameId = (salt: string, id: string): string =>
  id
    .split(':')
    .map((part) => `p${hashText(`${salt}/${part}`).slice(0, PART_HASH_LENGTH)}`)
    .join(':')

const sameValue = (first: unknown, second: unknown): boolean =>
  JSON.stringify(first) === JSON.stringify(second)

// A variable or style the receiving file already has, identical, is shared rather than copied.
const keepOrRename = (
  salt: string,
  existing: Readonly<Record<string, unknown>> | undefined,
  value: { id: string }
): string => (sameValue(existing?.[value.id], value) ? value.id : renameId(salt, value.id))

const collectIds = (nodes: readonly DesignNode[]) => ({
  variableIds: [...new Set(nodes.flatMap((node) => Object.values(node.bindings ?? {})))],
  styleIds: [...new Set(nodes.flatMap((node) => node.textStyleId ?? []))]
})

const referencesOf = (node: DesignNode): string[] => [
  ...(node.sourceId ? [node.sourceId] : []),
  ...(node.repeatOf ? [node.repeatOf] : []),
  ...(node.masterId ? [node.masterId] : []),
  ...(node.maskedBy ? [node.maskedBy] : []),
  ...(node.masterHidden ?? [])
]

const findOutsideReference = (members: readonly DesignNode[]): string | undefined => {
  const inside = new Set(members.map((node) => node.id))
  const stray = members
    .flatMap((node) => referencesOf(node).map((id) => ({ node, id })))
    .find(({ id }) => !inside.has(id))
  return stray
    ? `${stray.node.name} points at ${stray.id}, which is on a page that is not being copied; copy that page too`
    : undefined
}

const copyNode = (
  node: DesignNode,
  rename: (id: string) => string,
  variableIds: ReadonlyMap<string, string>,
  styleIds: ReadonlyMap<string, string>,
  order: number
): DesignNode => ({
  ...node,
  id: rename(node.id),
  parentId: node.parentId === null ? null : rename(node.parentId),
  order,
  ...(node.sourceId ? { sourceId: rename(node.sourceId) } : {}),
  ...(node.repeatOf ? { repeatOf: rename(node.repeatOf) } : {}),
  ...(node.masterId ? { masterId: rename(node.masterId) } : {}),
  ...(node.maskedBy ? { maskedBy: rename(node.maskedBy) } : {}),
  ...(node.masterHidden ? { masterHidden: node.masterHidden.map(rename) } : {}),
  ...(node.bindings
    ? {
        bindings: Object.fromEntries(
          Object.entries(node.bindings).map(([key, id]) => [key, variableIds.get(id) ?? id])
        )
      }
    : {}),
  ...(node.textStyleId ? { textStyleId: styleIds.get(node.textStyleId) ?? node.textStyleId } : {})
})

const lastPageOrder = (document: DesignDocument): number =>
  getPageNodes(document).at(-1)?.order ?? -1

const renameComment = (comment: DesignComment, rename: (id: string) => string): DesignComment => ({
  ...comment,
  id: rename(comment.id),
  nodeId: comment.nodeId === null ? null : rename(comment.nodeId)
})

/**
 * Reads whole pages out of one file as another file takes them: under new ids made from `salt`, so
 * they never meet the receiving file's own, with the variables, text styles and comments they use.
 * @param source - The file the pages are in.
 * @param target - The file that receives them.
 * @param pageIds - The pages to copy, in the order they are to appear after the target's pages.
 * @param salt - Tells this copy's ids from those of another copy of the same pages.
 * @returns The operation, or why the pages cannot be copied on their own.
 */
export const createCopyPagesOperation = (
  source: DesignDocument,
  target: DesignDocument,
  pageIds: readonly string[],
  salt: string
): CopyPagesResult => {
  const missing = pageIds.find((id) => source.nodes[id]?.type !== 'page')
  if (missing !== undefined)
    return { ok: false, error: `Node ${missing} is not a page of the file` }
  const members = pageIds.flatMap((id) =>
    getSubtreeIds(source, id).flatMap((memberId) => source.nodes[memberId] ?? [])
  )
  const stray = findOutsideReference(members)
  if (stray) return { ok: false, error: stray }
  const rename = (id: string): string => renameId(salt, id)
  const { variableIds, styleIds } = collectIds(members)
  const variables = variableIds.flatMap((id) => source.variables?.[id] ?? [])
  const textStyles = styleIds.flatMap((id) => source.textStyles?.[id] ?? [])
  const variableMap = new Map(
    variables.map((value) => [value.id, keepOrRename(salt, target.variables, value)])
  )
  const styleMap = new Map(
    textStyles.map((value) => [value.id, keepOrRename(salt, target.textStyles, value)])
  )
  const firstOrder = lastPageOrder(target) + 1
  const nodes = members.map((node) =>
    copyNode(
      node,
      rename,
      variableMap,
      styleMap,
      node.type === 'page' ? firstOrder + pageIds.indexOf(node.id) : node.order
    )
  )
  const tooLong = nodes.find((node) => node.id.length > MAX_ID_LENGTH)
  if (tooLong) return { ok: false, error: `${tooLong.name} has an id too long to copy` }
  const memberIds = new Set(members.map((node) => node.id))
  const ownedBy = (id: string): boolean => memberIds.has(id)
  const libraries: Record<string, LibraryLink> = Object.fromEntries(
    Object.entries(source.libraries ?? {})
      .filter(([id]) => ownedBy(id))
      .map(([id, link]) => [rename(id), link])
  )
  const comments = Object.values(source.comments ?? {})
    .filter((comment) => comment.nodeId !== null && ownedBy(comment.nodeId))
    .map((comment) => renameComment(comment, rename))
  return {
    ok: true,
    operation: {
      kind: 'putPages',
      pages: {
        nodes,
        variables: variables
          .filter((value) => variableMap.get(value.id) !== value.id)
          .map((value) => ({ ...value, id: variableMap.get(value.id) ?? value.id })),
        textStyles: textStyles
          .filter((value) => styleMap.get(value.id) !== value.id)
          .map((value) => ({ ...value, id: styleMap.get(value.id) ?? value.id })),
        comments,
        libraries
      }
    }
  }
}

const toRecord = <Value extends { id: string }>(values: readonly Value[]): Record<string, Value> =>
  Object.fromEntries(values.map((value) => [value.id, value]))

const findProblem = (document: DesignDocument, pages: PagesCopy): string | undefined => {
  const incoming = new Set(pages.nodes.map((node) => node.id))
  const taken = pages.nodes.find((node) => document.nodes[node.id])
  if (taken) return `Node ${taken.id} already exists`
  const orphan = pages.nodes.find((node) =>
    node.type === 'page' ? node.parentId !== null : !incoming.has(node.parentId ?? '')
  )
  if (orphan) return `Node ${orphan.id} is not inside the copied pages`
  if (!pages.nodes.some((node) => node.type === 'page')) return 'There is no page to copy'
  const clash = [
    ...pages.variables.filter(({ id }) => document.variables?.[id]),
    ...pages.textStyles.filter(({ id }) => document.textStyles?.[id]),
    ...pages.comments.filter(({ id }) => document.comments?.[id])
  ][0]
  return clash ? `${clash.id} already exists` : undefined
}

// A file that gains none of a kind gains no empty record either, so undo stays exact.
const withAddedRecords = (document: DesignDocument, pages: PagesCopy): DesignDocument => ({
  ...document,
  nodes: { ...document.nodes, ...toRecord(pages.nodes) },
  ...(pages.variables.length > 0
    ? { variables: { ...document.variables, ...toRecord(pages.variables) } }
    : {}),
  ...(pages.textStyles.length > 0
    ? { textStyles: { ...document.textStyles, ...toRecord(pages.textStyles) } }
    : {}),
  ...(pages.comments.length > 0
    ? { comments: { ...document.comments, ...toRecord(pages.comments) } }
    : {}),
  ...(Object.keys(pages.libraries).length > 0
    ? { libraries: { ...document.libraries, ...pages.libraries } }
    : {})
})

/**
 * Whether an operation brings whole pages in from another file.
 * @param operation - Any operation.
 * @returns True for putPages.
 */
export const isPagesOperation = (
  operation: DesignOperation
): operation is Extract<DesignOperation, { kind: 'putPages' }> => operation.kind === 'putPages'

/**
 * Adds the copied pages after the file's own.
 * @param document - The document before the operation.
 * @param operation - A putPages operation.
 * @returns The new document, or the reason the pages were refused.
 */
export const applyPagesOperation = (
  document: DesignDocument,
  operation: Extract<DesignOperation, { kind: 'putPages' }>
): OperationResult => {
  const problem = findProblem(document, operation.pages)
  return problem
    ? { ok: false, error: problem }
    : { ok: true, document: withAddedRecords(document, operation.pages) }
}

/**
 * Works out the operations that take the copied pages out again.
 * @param operation - A putPages operation.
 * @returns The operations that undo it, in order.
 */
export const invertPagesOperation = (
  operation: Extract<DesignOperation, { kind: 'putPages' }>
): DesignOperation[] => {
  const { nodes, variables, textStyles, comments, libraries } = operation.pages
  return [
    ...Object.keys(libraries).map((id) => ({ kind: 'unlinkLibraryComponent' as const, id })),
    ...comments.map(({ id }) => ({ kind: 'deleteComment' as const, id })),
    ...nodes
      .filter((node) => node.type === 'page')
      .map(({ id }) => ({ kind: 'delete' as const, id })),
    ...variables.map(({ id }) => ({ kind: 'deleteVariable' as const, id })),
    ...textStyles.map(({ id }) => ({ kind: 'deleteTextStyle' as const, id }))
  ]
}
