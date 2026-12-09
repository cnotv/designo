import type { PastedNode } from '../editing/types.ts'

const ALWAYS_READ = ['font-weight', 'font-style']
const READ_WHEN_CHANGED = ['font-family', 'font-size', 'color']

// Weight and style are always read, so a tag like <b> that a style undoes does not bold the words.
// The rest only when an element changes them from its parent, so the browser's own defaults for
// the pasted document (a serif family, 16px) never become spans.
const readChangedStyle = (
  element: Element,
  parent: CSSStyleDeclaration | undefined
): Record<string, string> => {
  const computed = element.ownerDocument.defaultView!.getComputedStyle(element)
  const changed = READ_WHEN_CHANGED.filter(
    (property) =>
      !parent || computed.getPropertyValue(property) !== parent.getPropertyValue(property)
  )
  return Object.fromEntries(
    [...ALWAYS_READ, ...changed].map((property) => [property, computed.getPropertyValue(property)])
  )
}

const toNode = (domNode: Node, parent: CSSStyleDeclaration | undefined): PastedNode => {
  if (!(domNode instanceof (domNode.ownerDocument?.defaultView?.Element ?? Element))) {
    return { kind: 'text', text: domNode.textContent ?? '' }
  }
  const element = domNode as Element
  const computed = element.ownerDocument.defaultView!.getComputedStyle(element)
  return {
    kind: 'element',
    tag: element.tagName.toLowerCase(),
    style: readChangedStyle(element, parent),
    children: [...element.childNodes].map((child) => toNode(child, computed))
  }
}

const SKIPPED_TAGS = new Set(['style', 'script', 'meta', 'title'])

/**
 * Reads clipboard HTML into the tree the editor takes, with every font property resolved by the
 * browser, so styles that come from a pasted `<style>` sheet (as Apple apps write them) count as
 * much as inline ones.
 * @param html - The clipboard's text/html.
 * @returns The pasted nodes, each holding only the properties it changes from its parent.
 */
export const readPastedHtml = (html: string): PastedNode[] => {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-same-origin')
  frame.setAttribute('style', 'position:fixed;left:-9999px;width:1px;height:1px;visibility:hidden')
  document.body.append(frame)
  try {
    const pasted = frame.contentDocument
    if (!pasted) return []
    pasted.open()
    pasted.write(html)
    pasted.close()
    const body = pasted.body
    const bodyStyle = pasted.defaultView!.getComputedStyle(body)
    return [...body.childNodes]
      .filter((child) => !SKIPPED_TAGS.has(child.nodeName.toLowerCase()))
      .map((child) => toNode(child, bodyStyle))
  } finally {
    frame.remove()
  }
}
