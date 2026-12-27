import type { DesignNode } from '@designo/core'

/** The lines' colours, handed out in paint order so neighbours are told apart. */
export const OUTLINE_COLOURS = [
  '#4f6bed',
  '#e5484d',
  '#30a46c',
  '#f5a524',
  '#8e4ec6',
  '#0091b3'
] as const

/**
 * Draws a layer as a one pixel line: no fill, gradient, shadow, blur or blend mode, so an overlap
 * or an edge hidden under another layer shows. Text and pictures stay as they are, to stay legible.
 * @param node - The layer.
 * @param scale - The zoom, which keeps the line one pixel wide on screen.
 * @param position - The layer's place in paint order, which picks its colour.
 * @returns The layer to draw; the layer itself for text and pictures.
 */
export const outlineNode = (node: DesignNode, scale: number, position: number): DesignNode =>
  node.type === 'text' || node.type === 'image'
    ? node
    : {
        ...node,
        fill: null,
        gradient: null,
        shadow: null,
        blur: 0,
        blendMode: 'normal',
        opacity: 1,
        stroke: OUTLINE_COLOURS[position % OUTLINE_COLOURS.length] ?? OUTLINE_COLOURS[0],
        strokeWidth: 1 / scale
      }
