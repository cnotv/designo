// Gestures on the canvas, given in world units and sent as real pointer events. Each one first
// checks that the canvas is what lies under the pointer, so a panel covering it fails the story.
import { waitFor } from 'storybook/test'
import { worldToScreen } from '../editing/viewport.ts'
import type { Point } from '../editing/types.ts'
import { beat, currentPace, showPointer, wait } from './pace.ts'
import { storyStores } from './storyHarness.ts'
import type { GestureOptions, PinchGesture } from './types.ts'

const DRAG_STEPS = 4
// Often enough that a watched drag looks like movement.
const STEP_MILLISECONDS = 16
const MOUSE_POINTER_ID = 1
const SECOND_FINGER_ID = 2
const HALF = 2

/**
 * The canvas a person draws on.
 * @returns The overlay canvas, which takes the pointer.
 */
export const designCanvas = (): HTMLElement => {
  const canvas = document.querySelector<HTMLElement>('[data-testid="design-canvas"]')
  if (!canvas) throw new Error('There is no design canvas')
  return canvas
}

/**
 * Where a world point is on the page now.
 * @param world - The point in world units.
 * @returns The point in client pixels.
 */
export const clientPointAt = (world: Point): Point => {
  const box = designCanvas().getBoundingClientRect()
  const screen = worldToScreen(storyStores().editor.viewport, world)
  return { x: box.left + screen.x, y: box.top + screen.y }
}

// A picture of the page is only true once Vue and the browser have drawn it.
const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()))

// A menu that is closing still covers the canvas for a moment, so this waits for it to go.
const assertCanvasUnder = async (client: Point): Promise<HTMLElement> => {
  const canvas = designCanvas()
  await waitFor(() => {
    const found = document.elementFromPoint(client.x, client.y)
    if (found !== canvas) {
      const covering = found ? found.outerHTML.slice(0, 200) : 'nothing'
      throw new Error(`The canvas is not under ${client.x}, ${client.y}: found ${covering}`)
    }
  })
  return canvas
}

const eventInit = (client: Point, options: GestureOptions): PointerEventInit => ({
  bubbles: true,
  cancelable: true,
  composed: true,
  clientX: client.x,
  clientY: client.y,
  pointerId: options.pointerId ?? MOUSE_POINTER_ID,
  pointerType: options.pointerType ?? 'mouse',
  isPrimary: (options.pointerId ?? MOUSE_POINTER_ID) === MOUSE_POINTER_ID,
  button: options.button ?? 0,
  shiftKey: options.shiftKey ?? false,
  ctrlKey: options.ctrlKey ?? false,
  metaKey: options.metaKey ?? false,
  altKey: options.altKey ?? false
})

const BUTTONS_MASK: Record<number, number> = { 0: 1, 1: 4, 2: 2 }

const sendPointer = (
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  client: Point,
  options: GestureOptions,
  isHeld: boolean
): void => {
  const init = eventInit(client, options)
  // A pointer that only moves reports no button.
  const button = type === 'pointermove' ? -1 : init.button
  const buttons = isHeld ? BUTTONS_MASK[options.button ?? 0] : 0
  showPointer(client, isHeld)
  designCanvas().dispatchEvent(new PointerEvent(type, { ...init, button, buttons }))
}

const press = async (world: Point, options: GestureOptions): Promise<void> => {
  const client = clientPointAt(world)
  await assertCanvasUnder(client)
  sendPointer('pointerdown', client, options, true)
  await nextFrame()
}

const release = async (world: Point, options: GestureOptions): Promise<void> => {
  sendPointer('pointerup', clientPointAt(world), options, false)
  await nextFrame()
}

/**
 * Presses a button, or a finger, on a world point.
 * @param world - Where.
 * @param options - Button, pointer and modifier keys.
 */
export const pressAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  await beat()
  await press(world, options)
}

/**
 * Moves the pointer to a world point.
 * @param world - Where.
 * @param options - Pointer and modifier keys.
 * @param isHeld - Whether a button is down, as in a drag.
 */
export const moveTo = async (
  world: Point,
  options: GestureOptions = {},
  isHeld = false
): Promise<void> => {
  // A held pointer is already in the middle of its gesture.
  if (!isHeld) await beat()
  const client = clientPointAt(world)
  await assertCanvasUnder(client)
  sendPointer('pointermove', client, options, isHeld)
  await nextFrame()
}

/**
 * Lets the button or finger go on a world point.
 * @param world - Where.
 * @param options - Button, pointer and modifier keys.
 */
export const releaseAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  await beat()
  await release(world, options)
}

/**
 * Has the browser take the pointer over, which ends a drag without its change.
 * @param world - Where the pointer was.
 * @param options - Pointer and modifier keys.
 */
export const cancelAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  sendPointer('pointercancel', clientPointAt(world), options, false)
  await nextFrame()
}

/**
 * Presses and releases on one point.
 * @param world - Where.
 * @param options - Button, pointer and modifier keys.
 */
export const clickAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  await beat()
  await press(world, options)
  await release(world, options)
}

const between = (from: Point, to: Point, share: number): Point => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share
})

// The way from the start to the end, in a few steps, or in as many as the pace can show.
const travel = async (moveBy: (share: number) => void): Promise<void> => {
  const { drag: duration } = currentPace()
  const steps = Math.max(DRAG_STEPS, Math.round(duration / STEP_MILLISECONDS))
  await Array.from({ length: steps }, (_, step) => (step + 1) / steps).reduce(
    async (previous, share) => {
      await previous
      moveBy(share)
      await nextFrame()
      await wait(duration / steps)
    },
    Promise.resolve()
  )
}

/**
 * Moves the held pointer from where it is to a point, in small steps.
 * @param from - Where the pointer is.
 * @param to - Where it goes.
 * @param options - Pointer and modifier keys.
 */
export const moveHeld = async (
  from: Point,
  to: Point,
  options: GestureOptions = {}
): Promise<void> => {
  // Taken before the first move, because a pan changes what a world point means while it runs.
  const start = clientPointAt(from)
  const end = clientPointAt(to)
  await travel((share) => sendPointer('pointermove', between(start, end, share), options, true))
}

/**
 * Drags from one world point to another.
 * @param from - Where the drag starts.
 * @param to - Where it ends, in the view as it was at the start.
 * @param options - Button, pointer and modifier keys.
 */
export const drag = async (from: Point, to: Point, options: GestureOptions = {}): Promise<void> => {
  const end = clientPointAt(to)
  await beat()
  await press(from, options)
  await moveHeld(from, to, options)
  sendPointer('pointerup', end, options, false)
  await nextFrame()
}

/**
 * Double clicks a point: two clicks and the double click the browser adds.
 * @param world - Where.
 * @param options - Modifier keys.
 */
export const doubleClickAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  await clickAt(world, options)
  await press(world, options)
  await release(world, options)
  const client = clientPointAt(world)
  const canvas = await assertCanvasUnder(client)
  canvas.dispatchEvent(new MouseEvent('dblclick', eventInit(client, options)))
  await nextFrame()
}

/**
 * Right-clicks a point, which opens the context menu.
 * @param world - Where.
 * @param options - Modifier keys.
 */
export const rightClickAt = async (world: Point, options: GestureOptions = {}): Promise<void> => {
  await beat()
  const client = clientPointAt(world)
  const init = eventInit(client, { ...options, button: HALF })
  await assertCanvasUnder(client)
  sendPointer('pointerdown', client, { ...options, button: HALF }, true)
  designCanvas().dispatchEvent(new MouseEvent('contextmenu', init))
  sendPointer('pointerup', client, { ...options, button: HALF }, false)
  await nextFrame()
}

/**
 * Turns the wheel, or slides two fingers on a touchpad, over a point.
 * @param world - Where the pointer is.
 * @param delta - How far it turns, in pixels.
 * @param options - Modifier keys.
 */
export const wheelAt = async (
  world: Point,
  delta: Point,
  options: GestureOptions = {}
): Promise<void> => {
  await beat()
  const client = clientPointAt(world)
  const canvas = await assertCanvasUnder(client)
  showPointer(client)
  canvas.dispatchEvent(
    new WheelEvent('wheel', { ...eventInit(client, options), deltaX: delta.x, deltaY: delta.y })
  )
  await nextFrame()
}

/**
 * Pinches with two fingers around a point, moving them apart or together.
 * @param gesture - The centre and the spread at the start and end.
 */
export const pinch = async (gesture: PinchGesture): Promise<void> => {
  const center = clientPointAt(gesture.center)
  const fingers = (spread: number): [Point, Point] => [
    { x: center.x - spread / HALF, y: center.y },
    { x: center.x + spread / HALF, y: center.y }
  ]
  const ids = [MOUSE_POINTER_ID, SECOND_FINGER_ID]
  const send = (type: 'pointerdown' | 'pointermove' | 'pointerup', spread: number): void =>
    fingers(spread).forEach((point, finger) => {
      const options = { pointerType: 'touch' as const, pointerId: ids[finger] }
      sendPointer(type, point, options, type !== 'pointerup')
    })
  const { startSpread, endSpread } = gesture
  await beat()
  await Promise.all(fingers(startSpread).map(assertCanvasUnder))
  send('pointerdown', startSpread)
  await nextFrame()
  if (currentPace().drag === 0) {
    send('pointermove', endSpread)
    await nextFrame()
  } else {
    await travel((share) => send('pointermove', startSpread + (endSpread - startSpread) * share))
  }
  send('pointerup', endSpread)
  await nextFrame()
}

const MARK_REACH = 2
const CHANNELS = 4

const markedPixels = (world: Point): Uint8ClampedArray => {
  const canvas = designCanvas()
  if (!(canvas instanceof HTMLCanvasElement)) return new Uint8ClampedArray()
  const box = canvas.getBoundingClientRect()
  const client = clientPointAt(world)
  const ratio = window.devicePixelRatio
  const side = MARK_REACH * HALF * ratio
  const pixels = canvas
    .getContext('2d')
    ?.getImageData(
      (client.x - box.left - MARK_REACH) * ratio,
      (client.y - box.top - MARK_REACH) * ratio,
      side,
      side
    )
  return pixels?.data ?? new Uint8ClampedArray()
}

/**
 * Whether the overlay, which draws outlines, handles and guides, has painted around a point.
 * @param world - The point in world units.
 * @returns True when any pixel within two of the point is painted.
 */
export const isMarkedAt = (world: Point): boolean =>
  markedPixels(world).some((value, index) => index % CHANNELS === CHANNELS - 1 && value > 0)

// A wrong pixel says nothing on a CI runner: the failure names the colour and what could draw it.
const markReport = (world: Point): string => {
  const data = markedPixels(world)
  const alpha = data.findIndex((value, index) => index % CHANNELS === CHANNELS - 1 && value > 0)
  const { editor, interaction } = storyStores()
  const canvas = designCanvas()
  const box = canvas.getBoundingClientRect()
  return JSON.stringify({
    world,
    colour: alpha < 0 ? null : [...data.slice(alpha - CHANNELS + 1, alpha + 1)],
    selection: editor.selection,
    hovered: interaction.hoveredId ?? null,
    guides: interaction.guides,
    marquee: interaction.marquee ?? null,
    viewport: editor.viewport,
    box: [box.width, box.height],
    stored: editor.canvasSize,
    drawn: canvas instanceof HTMLCanvasElement ? [canvas.width, canvas.height] : null
  })
}

/**
 * Waits until the overlay has, or has not, painted around a point.
 * @param world - The point in world units.
 * @param isMarked - Whether something should be painted there.
 * @returns Once it is so.
 */
export const expectMark = (world: Point, isMarked: boolean): Promise<void> =>
  waitFor(() => {
    if (isMarkedAt(world) !== isMarked) throw new Error(`Overlay mark: ${markReport(world)}`)
  })
