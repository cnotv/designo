import { getSubtreeNodes } from './components.ts'
import type { DesignDocument, DesignNode } from './types.ts'

/**
 * Whether a node is an artboard: a frame that is a printed page or a master, as opposed to a
 * frame that only lays out its children.
 * @param node - The node to read.
 * @returns True for a frame with a PDF page, a bleed, facing pages, guides or a master link.
 */
export const isArtboard = (node: DesignNode): boolean =>
  node.type === 'frame' &&
  (node.pdfPage !== null ||
    node.bleed > 0 ||
    node.facing !== 'single' ||
    node.guides !== null ||
    node.isMaster === true ||
    Boolean(node.masterId))

const getAncestors = (document: DesignDocument, parentId: string | null): DesignNode[] => {
  const parent = parentId === null ? undefined : document.nodes[parentId]
  return parent ? [parent, ...getAncestors(document, parent.parentId)] : []
}

/**
 * Refuses a node, placed under `parentId`, that would put one artboard inside another. Its subtree
 * is read from the document, so a move carries along the artboards inside the node.
 * @param document - The document before the change.
 * @param node - The node as it will be after the change.
 * @param parentId - Where the node will sit.
 * @returns The reason it is refused, or undefined when no artboard nests.
 */
export const checkArtboardNesting = (
  document: DesignDocument,
  node: DesignNode,
  parentId: string
): string | undefined => {
  const descendants = document.nodes[node.id] ? getSubtreeNodes(document, node.id).slice(1) : []
  const carriesArtboard = isArtboard(node) || descendants.some(isArtboard)
  const outerArtboard = getAncestors(document, parentId).find(isArtboard)
  if (carriesArtboard && outerArtboard)
    return `Node ${node.id} would put an artboard inside the artboard ${outerArtboard.id}; give each its own page`
  const innerArtboard = isArtboard(node) ? descendants.find(isArtboard) : undefined
  return innerArtboard
    ? `Node ${node.id} would be an artboard around the artboard ${innerArtboard.id}; give each its own page`
    : undefined
}

/**
 * Refuses an update that turns a frame into an artboard inside or around another. Only that change
 * is checked, so a file that already nests artboards stays editable.
 * @param document - The document before the update.
 * @param before - The node before the update.
 * @param after - The node after the update.
 * @returns The reason it is refused, or undefined.
 */
export const checkBecomesArtboard = (
  document: DesignDocument,
  before: DesignNode,
  after: DesignNode
): string | undefined =>
  isArtboard(after) && !isArtboard(before) && before.parentId !== null
    ? checkArtboardNesting(document, after, before.parentId)
    : undefined

// Printed pages on a design page; a master is a template drawn on them, not one of them.
const countPrintedPages = (document: DesignDocument, pageId: string): number =>
  document.nodes[pageId]
    ? getSubtreeNodes(document, pageId).filter((node) => isArtboard(node) && !node.isMaster).length
    : 0

/**
 * Refuses a change that sets a second printed page beside another on one design page: each printed
 * page, poster or slide is its own design page, so the Pages section lists them. A page that already
 * held several stays editable; only adding to it is refused.
 * @param before - The document before the change.
 * @param after - The document after the change.
 * @returns The reason it is refused, or undefined.
 */
export const checkOneArtboardPerPage = (
  before: DesignDocument,
  after: DesignDocument
): string | undefined => {
  const crowded = Object.values(after.nodes).find((page) => {
    if (page.type !== 'page' || page.isComponentPage) return false
    const count = countPrintedPages(after, page.id)
    return count > 1 && count > countPrintedPages(before, page.id)
  })
  return crowded
    ? `Page ${crowded.id} (${crowded.name}) would hold ${countPrintedPages(after, crowded.id)} artboards; give each printed page its own page with createPage`
    : undefined
}
