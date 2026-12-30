import { getChildren, getPageNodes, getSubtreeIds } from './document.ts'
import { DEFAULT_NODE_PROPERTIES } from './defaults.ts'
import type {
  DesignDocument,
  DesignNode,
  DesignOperation,
  LibraryComponent,
  LibraryEntry,
  LibraryLink,
  LibraryOperation,
  LibrarySource,
  LibraryState,
  OperationResult
} from './types.ts'

// Copies are stacked down their library page with this much space between them.
const COPY_SPACING = 40

// Moving a component must not read as a change, so what float arithmetic leaves behind is cut.
const POSITION_PRECISION = 1_000_000

// The longest name a variable or text style may carry.
const MAX_NAME_LENGTH = 200

const FNV_OFFSET = 0xcbf29ce484222325n
const FNV_PRIME = 0x100000001b3n
const HASH_BITS = 64
const HASH_RADIX = 16
const HASH_LENGTH = 16

/**
 * A short fingerprint of a text. FNV-1a: it only has to tell versions and ids apart, and core has
 * no crypto of its own.
 * @param text - What to fingerprint.
 * @returns Sixteen hex digits.
 */
export const hashText = (text: string): string =>
  Array.from(text, (character) => BigInt(character.codePointAt(0) ?? 0))
    .reduce((hash, code) => BigInt.asUintN(HASH_BITS, (hash ^ code) * FNV_PRIME), FNV_OFFSET)
    .toString(HASH_RADIX)
    .padStart(HASH_LENGTH, '0')

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .toSorted(([first], [second]) => first.localeCompare(second))
      .map(([key, entry]) => [key, sortKeys(entry)])
  )
}

const byId = <Value extends { id: string }>(values: readonly Value[]): Value[] =>
  values.toSorted((first, second) => first.id.localeCompare(second.id))

const toRecord = <Value extends { id: string }>(values: readonly Value[]): Record<string, Value> =>
  Object.fromEntries(values.map((value) => [value.id, value]))

const nodesOf = (document: DesignDocument, ids: readonly string[]): DesignNode[] =>
  ids.flatMap((id) => document.nodes[id] ?? [])

const shift = (node: DesignNode, deltaX: number, deltaY: number): DesignNode => ({
  ...node,
  x: Math.round((node.x + deltaX) * POSITION_PRECISION) / POSITION_PRECISION,
  y: Math.round((node.y + deltaY) * POSITION_PRECISION) / POSITION_PRECISION
})

// What belongs to the page a component sits on, not to the component.
const withoutPlacement = (node: DesignNode): DesignNode => {
  const { masterId: _masterId, masterHidden: _masterHidden, isMaster: _isMaster, ...kept } = node
  return { ...kept, pdfPage: DEFAULT_NODE_PROPERTIES.pdfPage }
}

/**
 * Lists the components other files may copy: those designed in this file.
 * @param document - The source file.
 * @returns The components, by name.
 */
export const listLibraryComponents = (document: DesignDocument): LibraryEntry[] =>
  Object.values(document.nodes)
    .filter((node) => node.isComponent && !document.libraries?.[node.id])
    .map((node) => ({ componentId: node.id, name: node.name }))
    .toSorted((first, second) => first.name.localeCompare(second.name))

/**
 * Takes a component out of its file as another file copies it: under ids made from where it came
 * from, so they never meet the other file's own, with the variables and text styles it uses.
 * @param document - The source file.
 * @param source - The file and component to copy.
 * @returns The copy and the hash of its content, or undefined when the file has no such component.
 */
export const readLibraryComponent = (
  document: DesignDocument,
  source: LibrarySource
): LibraryComponent | undefined => {
  const component = document.nodes[source.componentId]
  if (!component?.isComponent || document.libraries?.[component.id]) return undefined
  const prefix = `lib-${hashText(`${source.accountId ?? ''}/${source.fileId}`)}`
  const localId = (id: string): string => `${prefix}-${hashText(id)}`
  const members = nodesOf(document, getSubtreeIds(document, component.id))
  const variableIds = new Set(members.flatMap((node) => Object.values(node.bindings ?? {})))
  const styleIds = new Set(members.flatMap((node) => node.textStyleId ?? []))
  const labelled = <Value extends { id: string; name: string }>(value: Value): Value => ({
    ...value,
    id: localId(value.id),
    name: `${value.name} (${document.name})`.slice(0, MAX_NAME_LENGTH)
  })
  const nodes = members.map((node) => {
    const isRoot = node.id === component.id
    const copied = shift(withoutPlacement(node), -component.x, -component.y)
    return {
      ...copied,
      id: localId(node.id),
      parentId: isRoot || node.parentId === null ? null : localId(node.parentId),
      order: isRoot ? 0 : node.order,
      ...(node.bindings
        ? {
            bindings: Object.fromEntries(
              Object.entries(node.bindings).map(([key, id]) => [key, localId(id)])
            )
          }
        : {}),
      ...(node.textStyleId ? { textStyleId: localId(node.textStyleId) } : {})
    }
  })
  const content = {
    componentId: localId(component.id),
    nodes: byId(nodes),
    variables: byId([...variableIds].flatMap((id) => document.variables?.[id] ?? []).map(labelled)),
    textStyles: byId([...styleIds].flatMap((id) => document.textStyles?.[id] ?? []).map(labelled))
  }
  return {
    ...content,
    link: { source, fileName: document.name, hash: hashText(JSON.stringify(sortKeys(content))) }
  }
}

/**
 * Compares a copied component with what its source holds now.
 * @param link - What was recorded when it was copied.
 * @param latest - The source's component as it is now, or undefined when it cannot be read.
 * @returns Whether the copy is current, has an update, or has lost its source.
 */
export const getLibraryState = (
  link: LibraryLink,
  latest: LibraryComponent | undefined
): LibraryState => {
  if (!latest) return 'missing'
  return latest.link.hash === link.hash ? 'current' : 'update'
}

/**
 * The operation that copies a component into a file, or accepts an update of an earlier copy.
 * @param document - The consuming file.
 * @param component - The component as read from its source.
 * @param newPageId - The id for a library page, used only when the file has none for that source.
 * @returns The operation.
 */
export const createImportOperation = (
  document: DesignDocument,
  component: LibraryComponent,
  newPageId: string
): DesignOperation => {
  const sibling = Object.entries(document.libraries ?? {}).find(
    ([, link]) =>
      link.source.fileId === component.link.source.fileId &&
      link.source.accountId === component.link.source.accountId
  )?.[0]
  const siblingPage = sibling ? document.nodes[sibling]?.parentId : undefined
  return { kind: 'putLibraryComponent', component, pageId: siblingPage ?? newPageId }
}

const findLibraryRoot = (document: DesignDocument, nodeId: string): string | undefined => {
  if (document.libraries?.[nodeId]) return nodeId
  const parentId = document.nodes[nodeId]?.parentId
  return parentId ? findLibraryRoot(document, parentId) : undefined
}

/**
 * Says why a node may not be changed because it was copied from another file, or nothing.
 * @param document - The document the node belongs to.
 * @param nodeId - The node to change.
 * @returns The reason, or undefined.
 */
export const checkNotLibraryCopy = (
  document: DesignDocument,
  nodeId: string
): string | undefined =>
  document.libraries && findLibraryRoot(document, nodeId)
    ? `Node ${nodeId} is copied from a library; change it in its own file, or unlink it first`
    : undefined

/**
 * Says why a node may not be deleted because it holds a copy from another file, or nothing.
 * @param document - The document the node belongs to.
 * @param nodeId - The node to delete.
 * @returns The reason, or undefined.
 */
export const checkNoLibraryCopyInside = (
  document: DesignDocument,
  nodeId: string
): string | undefined =>
  document.libraries && getSubtreeIds(document, nodeId).some((id) => document.libraries?.[id])
    ? `Node ${nodeId} holds a component copied from a library; unlink it first`
    : undefined

const withLibraries = (
  document: DesignDocument,
  libraries: Readonly<Record<string, LibraryLink>>
): DesignDocument => {
  const { libraries: _previous, ...rest } = document
  return Object.keys(libraries).length > 0 ? { ...rest, libraries } : rest
}

const checkTarget = (
  document: DesignDocument,
  { componentId, link: { source } }: LibraryComponent,
  pageId: string
): string | undefined => {
  const page = document.nodes[pageId]
  if (source.accountId === undefined && source.fileId === document.id)
    return 'A file cannot copy its own component; place an instance of it instead'
  return !document.nodes[componentId] && page && !page.isComponentPage
    ? `Node ${pageId} is not a component page`
    : undefined
}

const checkComponent = (
  document: DesignDocument,
  component: LibraryComponent
): string | undefined => {
  const members = new Map(component.nodes.map((node) => [node.id, node]))
  const root = members.get(component.componentId)
  if (!root?.isComponent) return 'The library component has no component node'
  const isTree = component.nodes.every(
    (node) =>
      node.type !== 'page' &&
      node.sourceId === undefined &&
      (node === root || members.has(node.parentId ?? ''))
  )
  if (!isTree) return 'The library component is not one tree of plain layers'
  const existing = document.nodes[component.componentId]
  if (existing && !existing.isComponent) return `Node ${existing.id} already exists`
  const replaced = new Set(existing ? getSubtreeIds(document, existing.id) : [])
  const clash = component.nodes.find((node) => document.nodes[node.id] && !replaced.has(node.id))
  return clash ? `Node ${clash.id} already exists` : undefined
}

const createLibraryPage = (document: DesignDocument, pageId: string, name: string): DesignNode => ({
  ...DEFAULT_NODE_PROPERTIES,
  id: pageId,
  type: 'page',
  name: `Library: ${name}`,
  parentId: null,
  order: (getPageNodes(document).at(-1)?.order ?? -1) + 1,
  fill: null,
  width: 0,
  height: 0,
  isComponentPage: true
})

// A copy being replaced stays where it is; a new one goes under those already on its page.
const placeOfCopy = (
  document: DesignDocument,
  componentId: string,
  pageId: string
): Pick<DesignNode, 'parentId' | 'order' | 'x' | 'y'> => {
  const existing = document.nodes[componentId]
  if (existing) return existing
  const siblings = getChildren(document, pageId)
  const bottom = Math.max(...siblings.map((node) => node.y + node.height + COPY_SPACING), 0)
  return { parentId: pageId, order: (siblings.at(-1)?.order ?? -1) + 1, x: 0, y: bottom }
}

// A file that gains no variable or style gains no empty record either, so undo stays exact.
const withStylesOf = (document: DesignDocument, component: LibraryComponent): DesignDocument => ({
  ...document,
  ...(component.variables.length > 0
    ? { variables: { ...document.variables, ...toRecord(component.variables) } }
    : {}),
  ...(component.textStyles.length > 0
    ? { textStyles: { ...document.textStyles, ...toRecord(component.textStyles) } }
    : {})
})

const applyPut = (
  document: DesignDocument,
  operation: Extract<LibraryOperation, { kind: 'putLibraryComponent' }>
): OperationResult => {
  const { component, pageId } = operation
  const problem = checkComponent(document, component) ?? checkTarget(document, component, pageId)
  if (problem) return { ok: false, error: problem }
  const existing = document.nodes[component.componentId]
  const page = document.nodes[pageId]
  const place = placeOfCopy(document, component.componentId, pageId)
  const members = component.nodes.map((node) => {
    const moved = shift(node, place.x, place.y)
    return node.id === component.componentId
      ? { ...moved, parentId: place.parentId, order: place.order }
      : moved
  })
  const replaced = new Set(existing ? getSubtreeIds(document, existing.id) : [])
  const nodes = {
    ...Object.fromEntries(Object.entries(document.nodes).filter(([id]) => !replaced.has(id))),
    ...(existing || page
      ? {}
      : { [pageId]: createLibraryPage(document, pageId, component.link.fileName) }),
    ...toRecord(members),
    ...toRecord(operation.restoredNodes ?? [])
  }
  return {
    ok: true,
    document: withLibraries(withStylesOf({ ...document, nodes }, component), {
      ...document.libraries,
      [component.componentId]: component.link
    })
  }
}

const applyUnlink = (document: DesignDocument, id: string): OperationResult => {
  if (!document.libraries?.[id])
    return { ok: false, error: `Node ${id} is not a component copied from a library` }
  const { [id]: _unlinked, ...libraries } = document.libraries
  return { ok: true, document: withLibraries(document, libraries) }
}

const applySharing = (document: DesignDocument, shared: boolean): OperationResult => {
  const { sharedLibrary: _previous, ...rest } = document
  return { ok: true, document: shared ? { ...rest, sharedLibrary: true } : rest }
}

/**
 * Whether an operation links a file's components to other files.
 * @param operation - Any operation.
 * @returns True for putLibraryComponent, unlinkLibraryComponent and setSharedLibrary.
 */
export const isLibraryOperation = (operation: DesignOperation): operation is LibraryOperation =>
  operation.kind === 'putLibraryComponent' ||
  operation.kind === 'unlinkLibraryComponent' ||
  operation.kind === 'setSharedLibrary'

/**
 * Applies an operation that links components to other files; instances sync after it.
 * @param document - The document before the operation.
 * @param operation - A library operation.
 * @returns The new document, or the reason the operation was refused.
 */
export const applyLibraryOperation = (
  document: DesignDocument,
  operation: LibraryOperation
): OperationResult => {
  if (operation.kind === 'putLibraryComponent') return applyPut(document, operation)
  if (operation.kind === 'unlinkLibraryComponent') return applyUnlink(document, operation.id)
  return applySharing(document, operation.shared)
}

// The copy as it is now, in the form that puts it back.
const snapshotCopy = (
  document: DesignDocument,
  componentId: string,
  link: LibraryLink,
  incoming: Pick<LibraryComponent, 'variables' | 'textStyles'>
): LibraryComponent => {
  const root = document.nodes[componentId] as DesignNode
  return {
    link,
    componentId,
    nodes: nodesOf(document, getSubtreeIds(document, componentId)).map((node) => ({
      ...shift(node, -root.x, -root.y),
      ...(node.id === componentId ? { parentId: null, order: 0 } : {})
    })),
    variables: incoming.variables.flatMap(({ id }) => document.variables?.[id] ?? []),
    textStyles: incoming.textStyles.flatMap(({ id }) => document.textStyles?.[id] ?? [])
  }
}

// Instance layers the new version drops take their overrides with them, so undo keeps a copy.
const instanceNodesDroppedBy = (
  document: DesignDocument,
  component: LibraryComponent
): DesignNode[] => {
  const kept = new Set(component.nodes.map((node) => node.id))
  const dropped = new Set(
    getSubtreeIds(document, component.componentId).filter((id) => !kept.has(id))
  )
  return Object.values(document.nodes).filter(
    (node) => node.sourceId !== undefined && dropped.has(node.sourceId)
  )
}

const removeAddedStyles = (
  document: DesignDocument,
  component: LibraryComponent
): DesignOperation[] => [
  ...component.variables
    .filter(({ id }) => !document.variables?.[id])
    .map(({ id }) => ({ kind: 'deleteVariable' as const, id })),
  ...component.textStyles
    .filter(({ id }) => !document.textStyles?.[id])
    .map(({ id }) => ({ kind: 'deleteTextStyle' as const, id }))
]

// Puts the replaced copy back, with the instance layers the new version took away.
const invertReplacement = (
  document: DesignDocument,
  operation: Extract<LibraryOperation, { kind: 'putLibraryComponent' }>,
  link: LibraryLink
): DesignOperation[] => {
  const { component, pageId } = operation
  const { componentId } = component
  return [
    {
      kind: 'putLibraryComponent',
      component: snapshotCopy(document, componentId, link, component),
      pageId: document.nodes[componentId]?.parentId ?? pageId,
      restoredNodes: instanceNodesDroppedBy(document, component)
    },
    ...removeAddedStyles(document, component)
  ]
}

const invertPut = (
  document: DesignDocument,
  operation: Extract<LibraryOperation, { kind: 'putLibraryComponent' }>
): DesignOperation[] => {
  const { component, pageId } = operation
  const { componentId } = component
  const link = document.libraries?.[componentId]
  const existing = document.nodes[componentId]
  if (existing && link) return invertReplacement(document, operation, link)
  if (existing) return [{ kind: 'unlinkLibraryComponent', id: componentId }]
  return [
    { kind: 'unlinkLibraryComponent', id: componentId },
    { kind: 'delete', id: componentId },
    ...(document.nodes[pageId] ? [] : [{ kind: 'delete' as const, id: pageId }]),
    ...removeAddedStyles(document, component)
  ]
}

/**
 * Works out the operations that undo a library operation.
 * @param document - The document before the operation.
 * @param operation - A library operation.
 * @returns The operations that restore the document, in order.
 */
export const invertLibraryOperation = (
  document: DesignDocument,
  operation: LibraryOperation
): DesignOperation[] => {
  if (operation.kind === 'putLibraryComponent') return invertPut(document, operation)
  if (operation.kind === 'setSharedLibrary')
    return [{ kind: 'setSharedLibrary', shared: document.sharedLibrary === true }]
  const link = document.libraries?.[operation.id]
  const page = document.nodes[operation.id]?.parentId
  if (!link || !page) return []
  return [
    {
      kind: 'putLibraryComponent',
      component: snapshotCopy(document, operation.id, link, { variables: [], textStyles: [] }),
      pageId: page
    }
  ]
}
