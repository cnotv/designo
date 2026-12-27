import type { GapMeasure } from '../editing/types.ts'

const LABEL_HEIGHT = 16
const LABEL_PADDING = 5
const LABEL_RADIUS = 3
const LABEL_FONT = '600 10px system-ui, sans-serif'
const LABEL_TEXT_COLOR = '#ffffff'
const END_TICK = 3

/**
 * Draws the space between two layers: a line with a tick at each end and the distance in a pill.
 * @param context - The overlay canvas context, in CSS pixels.
 * @param gaps - The measurements, in screen pixels for the line and world units for the distance.
 * @param color - The colour of the lines and pills.
 */
export const drawGaps = (
  context: CanvasRenderingContext2D,
  gaps: readonly GapMeasure[],
  color: string
): void => {
  context.save()
  context.strokeStyle = color
  context.fillStyle = color
  context.lineWidth = 1
  context.font = LABEL_FONT
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  gaps.forEach(({ from, to, distance }) => {
    const isHorizontal = from.y === to.y
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(to.x, to.y)
    ;[from, to].forEach((end) => {
      context.moveTo(end.x - (isHorizontal ? 0 : END_TICK), end.y - (isHorizontal ? END_TICK : 0))
      context.lineTo(end.x + (isHorizontal ? 0 : END_TICK), end.y + (isHorizontal ? END_TICK : 0))
    })
    context.stroke()
    const label = String(Math.round(distance))
    const width = context.measureText(label).width + LABEL_PADDING * 2
    const centerX = (from.x + to.x) / 2
    const centerY = (from.y + to.y) / 2
    context.beginPath()
    context.roundRect(
      centerX - width / 2,
      centerY - LABEL_HEIGHT / 2,
      width,
      LABEL_HEIGHT,
      LABEL_RADIUS
    )
    context.fill()
    context.fillStyle = LABEL_TEXT_COLOR
    context.fillText(label, centerX, centerY)
    context.fillStyle = color
  })
  context.restore()
}
