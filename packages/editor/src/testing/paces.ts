import type { Pace, Speed } from './types.ts'

export const PACES: Readonly<Record<Speed, Pace>> = {
  slow: { betweenActions: 500, drag: 1000, betweenLetters: 120 },
  normal: { betweenActions: 200, drag: 400, betweenLetters: 40 },
  instant: { betweenActions: 0, drag: 0, betweenLetters: 0 }
}
