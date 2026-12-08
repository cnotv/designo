/** A selection as character offsets into an element's text, the way a textarea reports it. */
export interface SelectionOffsets {
  start: number
  end: number
}

const textNodesOf = (node: Node): Text[] =>
  node instanceof Text ? [node] : [...node.childNodes].flatMap(textNodesOf)

const offsetWithin = (element: HTMLElement, container: Node, offset: number): number => {
  const before = document.createRange()
  before.selectNodeContents(element)
  before.setEnd(container, offset)
  return before.toString().length
}

/**
 * Reads the selection inside an editable element as offsets into its text.
 * @param element - The editable element.
 * @returns The offsets, or undefined when the selection is elsewhere.
 */
export const readSelection = (element: HTMLElement): SelectionOffsets | undefined => {
  const selection = window.getSelection()
  const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : undefined
  if (!range || !element.contains(range.startContainer) || !element.contains(range.endContainer)) {
    return undefined
  }
  return {
    start: offsetWithin(element, range.startContainer, range.startOffset),
    end: offsetWithin(element, range.endContainer, range.endOffset)
  }
}

const findPosition = (
  nodes: readonly Text[],
  offset: number
): { node: Text; offset: number } | undefined => {
  const walked = nodes.reduce<{ position?: { node: Text; offset: number }; passed: number }>(
    ({ position, passed }, node) => ({
      position:
        position ??
        (offset <= passed + node.length ? { node, offset: offset - passed } : undefined),
      passed: passed + node.length
    }),
    { passed: 0 }
  )
  return walked.position
}

/**
 * Puts the selection back on offsets into an editable element's text, after its nodes were
 * replaced.
 * @param element - The editable element.
 * @param offsets - Where the selection starts and ends.
 */
export const placeSelection = (element: HTMLElement, offsets: SelectionOffsets): void => {
  const nodes = textNodesOf(element)
  const start = findPosition(nodes, offsets.start)
  const end = findPosition(nodes, offsets.end)
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  if (start && end) {
    range.setStart(start.node, start.offset)
    range.setEnd(end.node, end.offset)
  } else {
    range.selectNodeContents(element)
    range.collapse(false)
  }
  selection.removeAllRanges()
  selection.addRange(range)
}
