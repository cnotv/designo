// The speed a story plays at, and the dot that shows where its pointer is. Synthetic events move no
// cursor, so without both a person opening a story sees nothing happen.
import { shallowRef } from 'vue'
import type { Point } from '../editing/types.ts'
import { PACES } from './paces.ts'
import type { Pace, Speed } from './types.ts'

const POINTER_SIZE = 18
const HALF = 2
const PRESSED_OPACITY = 0.6
const RESTING_OPACITY = 0.2

const pace = shallowRef<Pace>(PACES.instant)
const left = shallowRef<AbortSignal>()
const dot = shallowRef<HTMLElement>()

const isSpeed = (value: unknown): value is Speed => typeof value === 'string' && value in PACES

/**
 * Sets the pace of the story about to play. Under Vitest it is always instant.
 * @param speed - The toolbar's choice.
 * @param signal - Aborted when the story is closed or left.
 */
export const startPace = (speed: unknown, signal: AbortSignal): void => {
  dot.value?.remove()
  dot.value = undefined
  left.value = signal
  // A story opens files at the app's own addresses. Storybook reloads the frame to stop a story
  // that is still playing, so the frame's own path must be back by then. The query is Storybook's.
  const { pathname } = window.location
  signal.addEventListener(
    'abort',
    () =>
      window.history.replaceState(window.history.state, '', `${pathname}${window.location.search}`),
    { once: true }
  )
  const isChecked = import.meta.env.MODE === 'test'
  pace.value = PACES[!isChecked && isSpeed(speed) ? speed : 'instant']
}

/**
 * The pace of the running story.
 * @returns The durations.
 */
export const currentPace = (): Pace => pace.value

/**
 * Waits, while the story is still the one shown. A story that was left never goes on: Storybook
 * reloads its frame when a play function is still waiting, so no later step runs and nothing
 * reports an error.
 * @param milliseconds - How long.
 * @returns Once the time is up.
 */
export const wait = (milliseconds: number): Promise<void> => {
  const signal = left.value
  if (milliseconds === 0 && !signal?.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    if (signal?.aborted) return
    const timer = window.setTimeout(resolve, milliseconds)
    signal?.addEventListener('abort', () => window.clearTimeout(timer), { once: true })
  })
}

/**
 * The pause a person needs to follow from one action to the next.
 * @returns Once it is over.
 */
export const beat = (): Promise<void> => wait(pace.value.betweenActions)

const createPointer = (): HTMLElement => {
  const pointer = document.createElement('div')
  pointer.setAttribute('aria-hidden', 'true')
  pointer.setAttribute('data-testid', 'story-pointer')
  document.body.append(pointer)
  return pointer
}

const pointerStyle = (client: Point, isPressed: boolean): string =>
  [
    'position: fixed',
    'z-index: 2147483647',
    'pointer-events: none',
    `width: ${POINTER_SIZE}px`,
    `height: ${POINTER_SIZE}px`,
    `left: ${client.x - POINTER_SIZE / HALF}px`,
    `top: ${client.y - POINTER_SIZE / HALF}px`,
    'border-radius: 50%',
    'border: 2px solid #ffffff',
    'box-shadow: 0 0 0 2px #e11d48',
    `background: rgb(225 29 72 / ${isPressed ? PRESSED_OPACITY : RESTING_OPACITY})`
  ].join('; ')

/**
 * Moves the dot to where the story acts. Nothing is shown at the instant pace.
 * @param client - The point on the page.
 * @param isPressed - Whether a button is down.
 */
export const showPointer = (client: Point, isPressed = false): void => {
  if (pace.value.betweenActions === 0) return
  dot.value ??= createPointer()
  dot.value.setAttribute('style', pointerStyle(client, isPressed))
}
