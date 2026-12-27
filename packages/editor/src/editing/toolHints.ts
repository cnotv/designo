import type { Tool } from './types.ts'

const LEAVE = 'Esc, or choose Move, to leave.'

// Written for a mouse and a finger alike: no hovering, and a way out that has a button.
const HINTS: Record<Tool, string | undefined> = {
  select: undefined,
  hand: `Hand: drag to move the view, scroll or pinch to zoom. ${LEAVE}`,
  frame: `Frame: drag on the canvas to draw. ${LEAVE}`,
  rectangle: `Rectangle: drag on the canvas to draw. ${LEAVE}`,
  ellipse: `Ellipse: drag on the canvas to draw. ${LEAVE}`,
  line: `Line: drag on the canvas to draw. ${LEAVE}`,
  text: `Text: click or drag on the canvas, then type. ${LEAVE}`,
  pen: `Pen: tap to add points, drag one out to curve it, Enter to finish. ${LEAVE}`,
  polygon: `Polygon: tap to add corners, tap the first to close it. ${LEAVE}`
}

/**
 * What the chosen tool does and how to leave it, as one line.
 * @param tool - The chosen tool.
 * @returns The line, or none for the Select tool, which needs no explaining.
 */
export const getToolHint = (tool: Tool): string | undefined => HINTS[tool]
