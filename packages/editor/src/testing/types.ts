import type { Point } from '../editing/types.ts'

/** A server answer a story stands in for, given the request's options. */
export type ServerAnswer = (init: RequestInit | undefined) => Response | Promise<Response>

/** The server answers of one story, keyed by method and path, such as `GET /api/session`. */
export type ServerAnswers = Readonly<Record<string, ServerAnswer>>

export type Speed = 'slow' | 'normal' | 'instant'

/** How long, in milliseconds, each kind of action takes when a story is watched. */
export interface Pace {
  betweenActions: number
  drag: number
  betweenLetters: number
}

export interface GestureOptions {
  shiftKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  /** 0 is the primary button, 1 the middle and 2 the secondary. */
  button?: number
  pointerType?: 'mouse' | 'touch' | 'pen'
  pointerId?: number
}

export interface PinchGesture {
  /** The point between the two fingers, in world units. */
  center: Point
  /** How far apart the fingers start and end, in screen pixels. */
  startSpread: number
  endSpread: number
}
