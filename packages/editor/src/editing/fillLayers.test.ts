import { MAX_EXTRA_FILLS, type FillLayer } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { addFillLayer, changeFillLayer, readLayerOpacity, removeFillLayer } from './fillLayers.ts'

const layer = (fill: string): FillLayer => ({ fill, gradient: null, opacity: 1 })

describe('fill layers', () => {
  it('adds a fill on top and stops at the limit', () => {
    expect(addFillLayer([layer('#111111')])?.map((entry) => entry.fill)).toEqual([
      '#111111',
      '#808080'
    ])
    expect(addFillLayer(Array.from({ length: MAX_EXTRA_FILLS }, () => layer('#111111')))).toBe(
      undefined
    )
  })

  it('removes and changes one fill and leaves the rest', () => {
    const layers = [layer('#111111'), layer('#222222'), layer('#333333')]
    expect(removeFillLayer(layers, 1).map((entry) => entry.fill)).toEqual(['#111111', '#333333'])
    expect(changeFillLayer(layers, 1, { opacity: 0.4 }).map((entry) => entry.opacity)).toEqual([
      1, 0.4, 1
    ])
  })

  it('reads a typed percentage as an opacity', () => {
    expect(readLayerOpacity('40')).toBe(0.4)
    expect(readLayerOpacity('250')).toBe(1)
    expect(readLayerOpacity('')).toBeUndefined()
  })
})
