import { describe, expect, it } from 'vitest'
import { handleHitRadius } from './touch.ts'

describe('handleHitRadius', () => {
  const large = { width: 200, height: 200 }

  it('stays tight for a mouse', () => {
    expect(handleHitRadius('mouse', large, false)).toBe(6)
  })

  it('is finger sized for touch', () => {
    expect(handleHitRadius('touch', large, false)).toBe(20)
  })

  it('leaves the middle of a small node free to drag', () => {
    expect(handleHitRadius('touch', { width: 40, height: 100 }, false)).toBe(10)
  })

  it('keeps the full radius outside a small node', () => {
    expect(handleHitRadius('touch', { width: 40, height: 40 }, true)).toBe(20)
  })
})
