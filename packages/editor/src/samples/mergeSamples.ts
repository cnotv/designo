import {
  DEFAULT_NODE_PROPERTIES,
  type DesignComment,
  type DesignDocument,
  type DesignNode,
  type LibraryLink,
  type TextStyle,
  type DesignVariable
} from '@designo/core'

export interface SampleSource {
  /** Put in front of every id of the document, so two documents never share one. */
  prefix: string
  /** Names the pages of the document in the merged file. */
  label: string
  /**
   * `panel` puts the page's content on the one white panel every sample shares; `own` keeps what
   * the sample draws, for the ones whose size or ground is what they show.
   */
  look: 'panel' | 'own'
  document: DesignDocument
}

export interface SampleFile {
  id: string
  name: string
  /** Builds the samples merged into the file, in page order. */
  createSamples: () => SampleSource[]
}

type Remap = (id: string) => string

// Every design page opens with the same title, in the same place, so the pages of the merged file
// read as one set whatever each sample draws; its content moves down to make room.
const TITLE_HEIGHT = 56
// The title sits straight on the editor's ground, light or dark, so its grey has to read on both.
const TITLE_INK = '#7a808a'
const PANEL_WIDTH = 640
const PANEL_PADDING = 40
const PANEL_FILL = '#ffffff'
const PANEL_RADIUS = 16

const isTitled = (page: DesignNode): boolean => !page.isComponentPage

const titleNode = (page: DesignNode, pageId: string, order: number): DesignNode => ({
  ...DEFAULT_NODE_PROPERTIES,
  id: `${pageId}-title`,
  type: 'text',
  parentId: pageId,
  order,
  name: 'Sample title',
  x: 40,
  y: 16,
  width: 480,
  height: 28,
  text: page.name,
  fontSize: 20,
  fontWeight: 700,
  fill: TITLE_INK
})

const mapRecord = <Value>(
  record: Readonly<Record<string, Value>> | undefined,
  mapEntry: (key: string, value: Value) => [string, Value]
): Record<string, Value> =>
  Object.fromEntries(Object.entries(record ?? {}).map(([key, value]) => mapEntry(key, value)))

const remapNode = (
  node: DesignNode,
  remap: Remap,
  pageName: string,
  order: number
): DesignNode => ({
  ...node,
  id: remap(node.id),
  parentId: node.parentId === null ? null : remap(node.parentId),
  ...(node.type === 'page' ? { name: pageName, order } : {}),
  ...(node.sourceId === undefined ? {} : { sourceId: remap(node.sourceId) }),
  ...(node.repeatOf === undefined ? {} : { repeatOf: remap(node.repeatOf) }),
  ...(node.masterId ? { masterId: remap(node.masterId) } : {}),
  ...(node.masterHidden ? { masterHidden: node.masterHidden.map(remap) } : {}),
  ...(node.bindings
    ? {
        bindings: mapRecord(node.bindings, (property, variableId) => [property, remap(variableId)])
      }
    : {}),
  ...(node.textStyleId ? { textStyleId: remap(node.textStyleId) } : {}),
  ...(node.maskedBy ? { maskedBy: remap(node.maskedBy) } : {})
})

const pageNameOf = (source: SampleSource, node: DesignNode): string => {
  const pages = Object.values(source.document.nodes).filter((entry) => entry.type === 'page')
  return pages.length > 1 ? `${source.label}: ${node.name}` : source.label
}

// Coordinates are the page's own, so every node under a page moves, not only its direct children.
const pageOf = (nodes: Record<string, DesignNode>, node: DesignNode): DesignNode | undefined =>
  node.parentId === null ? node : pageOf(nodes, nodes[node.parentId] ?? node)

const withTitles = (nodes: Record<string, DesignNode>): Record<string, DesignNode> => {
  const titled = Object.values(nodes).filter((node) => node.type === 'page' && isTitled(node))
  const titledIds = new Set(titled.map((page) => page.id))
  const moved = Object.fromEntries(
    Object.values(nodes).map((node): [string, DesignNode] => {
      const page = node.type === 'page' ? undefined : pageOf(nodes, node)
      return [
        node.id,
        page && titledIds.has(page.id) ? { ...node, y: node.y + TITLE_HEIGHT } : node
      ]
    })
  )
  const titles = titled.map((page): [string, DesignNode] => {
    const order = Math.max(
      -1,
      ...Object.values(nodes)
        .filter((node) => node.parentId === page.id)
        .map((node) => node.order)
    )
    const title = titleNode(page, page.id, order + 1)
    return [title.id, title]
  })
  return { ...moved, ...Object.fromEntries(titles) }
}

const contentBounds = (children: readonly DesignNode[]) => ({
  right: Math.max(...children.map((node) => node.x + node.width)),
  bottom: Math.max(...children.map((node) => node.y + node.height))
})

// A page of a sample that has a Background panel gets that one in the shared look; any other gets
// one behind its content, so every such page reads as a card of the same width and corners.
const withPanels = (
  nodes: Record<string, DesignNode>,
  panelPageIds: ReadonlySet<string>
): Record<string, DesignNode> => {
  const panels = [...panelPageIds].flatMap((pageId): [string, DesignNode][] => {
    const content = Object.values(nodes).filter(
      (node) => node.parentId === pageId && node.name !== 'Sample title'
    )
    const existing = content.find((node) => node.name === 'Background')
    if (existing) {
      const { bottom } = contentBounds(content)
      return [
        [
          existing.id,
          {
            ...existing,
            fill: PANEL_FILL,
            cornerRadius: PANEL_RADIUS,
            width: PANEL_WIDTH,
            height: Math.max(existing.height, bottom + PANEL_PADDING - existing.y)
          }
        ]
      ]
    }
    if (content.length === 0) return []
    const { right, bottom } = contentBounds(content)
    const panel: DesignNode = {
      ...DEFAULT_NODE_PROPERTIES,
      id: `${pageId}-panel`,
      type: 'frame',
      parentId: pageId,
      order: Math.min(...content.map((node) => node.order)) - 1,
      name: 'Background',
      x: 0,
      y: TITLE_HEIGHT,
      width: Math.max(PANEL_WIDTH, right + PANEL_PADDING),
      height: bottom + PANEL_PADDING - TITLE_HEIGHT,
      fill: PANEL_FILL,
      cornerRadius: PANEL_RADIUS
    }
    return [[panel.id, panel]]
  })
  return { ...nodes, ...Object.fromEntries(panels) }
}

const remapSource = (
  source: SampleSource,
  firstOrder: number,
  remapLibrarySource: (link: LibraryLink) => LibraryLink
) => {
  const remap: Remap = (id) => `${source.prefix}-${id}`
  const nodes = Object.values(source.document.nodes)
  const pages = nodes
    .filter((node) => node.type === 'page')
    .toSorted((first, second) => first.order - second.order)
  const nodeEntries = nodes.map((node): [string, DesignNode] => {
    const position = pages.findIndex((page) => page.id === node.id)
    const merged = remapNode(node, remap, pageNameOf(source, node), firstOrder + position)
    return [merged.id, merged]
  })
  const merged = Object.fromEntries(nodeEntries)
  return {
    pageCount: pages.length,
    nodes: withPanels(
      withTitles(merged),
      new Set(source.look === 'panel' ? pages.filter(isTitled).map((page) => remap(page.id)) : [])
    ),
    variables: mapRecord<DesignVariable>(source.document.variables, (id, variable) => [
      remap(id),
      { ...variable, id: remap(id) }
    ]),
    textStyles: mapRecord<TextStyle>(source.document.textStyles, (id, style) => [
      remap(id),
      { ...style, id: remap(id) }
    ]),
    comments: mapRecord<DesignComment>(source.document.comments, (id, comment) => [
      remap(id),
      {
        ...comment,
        id: remap(id),
        nodeId: comment.nodeId === null ? null : remap(comment.nodeId)
      }
    ]),
    libraries: mapRecord<LibraryLink>(source.document.libraries, (id, link) => [
      remap(id),
      remapLibrarySource(link)
    ])
  }
}

const merged = <Value>(records: readonly Record<string, Value>[]): Record<string, Value> =>
  Object.assign({}, ...records)

const orNothing = <Value>(
  record: Record<string, Value>
): Readonly<Record<string, Value>> | undefined =>
  Object.keys(record).length > 0 ? record : undefined

/**
 * Puts several documents into one, each of its pages becoming a page of the result. Every id gets the
 * document's prefix, so nothing collides; a library link to one of the merged files points at the
 * merged file instead.
 * @param identity - Id and name of the merged document.
 * @param identity.id - Id of the merged document.
 * @param identity.name - Name of the merged document.
 * @param sources - The documents to merge, in page order.
 * @returns The merged document, which opens on the first page of the first source.
 */
export const mergeDocumentsAsPages = (
  identity: { id: string; name: string },
  sources: readonly SampleSource[]
): DesignDocument => {
  const prefixOfFile = new Map(sources.map((source) => [source.document.id, source.prefix]))
  const remapLibrarySource = (link: LibraryLink): LibraryLink => {
    const prefix = prefixOfFile.get(link.source.fileId)
    return prefix === undefined
      ? link
      : {
          ...link,
          source: {
            ...link.source,
            fileId: identity.id,
            componentId: `${prefix}-${link.source.componentId}`
          }
        }
  }
  const remapped = sources.reduce<{
    parts: ReturnType<typeof remapSource>[]
    nextOrder: number
  }>(
    (state, source) => {
      const part = remapSource(source, state.nextOrder, remapLibrarySource)
      return { parts: [...state.parts, part], nextOrder: state.nextOrder + part.pageCount }
    },
    { parts: [], nextOrder: 0 }
  ).parts
  const first = sources[0]
  if (!first) throw new Error('There is nothing to merge')
  const variables = orNothing(merged(remapped.map((part) => part.variables)))
  const textStyles = orNothing(merged(remapped.map((part) => part.textStyles)))
  const comments = orNothing(merged(remapped.map((part) => part.comments)))
  const libraries = orNothing(merged(remapped.map((part) => part.libraries)))
  return {
    formatVersion: first.document.formatVersion,
    id: identity.id,
    name: identity.name,
    ...(variables ? { variables } : {}),
    ...(textStyles ? { textStyles } : {}),
    ...(comments ? { comments } : {}),
    ...(libraries ? { libraries } : {}),
    rootId: `${first.prefix}-${first.document.rootId}`,
    nodes: merged(remapped.map((part) => part.nodes))
  }
}
