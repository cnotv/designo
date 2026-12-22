// What a story reads from the open document, and the steps most editing stories share.
import type { DesignDocument, DesignNode } from '@designo/core'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from './userEvent.ts'
import type { Point } from '../editing/types.ts'
import { drag } from './canvasGestures.ts'
import { storyStores } from './storyHarness.ts'

const PRECISION = 1e6

/**
 * Rounds every number a value holds. A pointer position goes through the zoom and back, so it
 * lands a hair off the whole number, by how much depending on the window's size.
 * @param value - Plain data.
 * @returns A copy with the hair removed.
 */
export const rounded = <Value>(value: Value): Value =>
  JSON.parse(
    JSON.stringify(value, (_key, item: unknown) =>
      typeof item === 'number' ? Math.round(item * PRECISION) / PRECISION : item
    )
  )

/**
 * The document the editor shows now.
 * @returns The open document.
 */
export const openDocument = (): DesignDocument => {
  const { document } = storyStores().editor
  if (!document) throw new Error('No document is open')
  return document
}

/**
 * A node of the open document.
 * @param nodeId - Its id.
 * @returns The node, or undefined once it is gone.
 */
export const nodeOf = (nodeId: string): DesignNode | undefined => {
  const node = openDocument().nodes[nodeId]
  return node && rounded(node)
}

/**
 * The ids of every node in the open document.
 * @returns The ids.
 */
export const nodeIds = (): string[] => Object.keys(openDocument().nodes)

/**
 * The one selected node.
 * @returns The node.
 */
export const selectedNode = (): DesignNode => {
  const [nodeId = ''] = storyStores().editor.selection
  const node = nodeOf(nodeId)
  if (!node) throw new Error('Nothing is selected')
  return node
}

/**
 * Draws a rectangle with the tool's key, as a person setting up a story would.
 * @param from - One corner.
 * @param to - The opposite corner.
 * @returns The new node's id.
 */
export const drawRectangle = async (from: Point, to: Point): Promise<string> => {
  await userEvent.keyboard('r')
  await drag(from, to)
  return selectedNode().id
}

// Undoing a group or a component can leave a sibling's order number one higher than it was, with
// everything stacked as before. So orders are compared as ranks among siblings, not as numbers.
const asStacked = (document: DesignDocument): DesignDocument => {
  const nodes = Object.values(document.nodes)
  const rankOf = (node: DesignNode): number =>
    nodes.filter((other) => other.parentId === node.parentId && other.order < node.order).length
  return {
    ...document,
    nodes: Object.fromEntries(nodes.map((node) => [node.id, { ...node, order: rankOf(node) }]))
  }
}

const press = async (name: 'Undo' | 'Redo', times: number): Promise<void> => {
  const button = within(document.body).getByRole('button', { name })
  await Array.from({ length: times }).reduce<Promise<void>>(async (previous) => {
    await previous
    await userEvent.click(button)
  }, Promise.resolve())
}

/**
 * Takes a change back with the toolbar and makes it again, and checks the whole document each way.
 * @param before - The document as it was before the change.
 * @param steps - How many undo steps the change took.
 */
export const expectUndoRedo = async (before: DesignDocument, steps = 1): Promise<void> => {
  const after = openDocument()
  await press('Undo', steps)
  await waitFor(() =>
    expect(rounded(asStacked(openDocument()))).toEqual(rounded(asStacked(before)))
  )
  await press('Redo', steps)
  await waitFor(() => expect(rounded(asStacked(openDocument()))).toEqual(rounded(asStacked(after))))
}
