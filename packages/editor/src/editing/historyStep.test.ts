import { describe, expect, it } from 'vitest'
import { pickHistoryStep } from './history.ts'

describe('pickHistoryStep', () => {
  it('undoes whenever there is something to undo', () => {
    expect(pickHistoryStep(true, false)).toBe('undo')
    expect(pickHistoryStep(true, true)).toBe('undo')
  })

  it('redoes when only that is left', () => {
    expect(pickHistoryStep(false, true)).toBe('redo')
  })

  it('has no step on an untouched file', () => {
    expect(pickHistoryStep(false, false)).toBeUndefined()
  })
})
