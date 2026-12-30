import type { Gradient } from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  MAX_GRADIENT_STOPS,
  addStopAt,
  colorAtOffset,
  mixColors,
  moveStop,
  readStopPercent,
  removeStop
} from './gradientStops.ts'

const gradient: Gradient = {
  kind: 'linear',
  angle: 0,
  stops: [
    { offset: 0, color: '#000000' },
    { offset: 0.5, color: '#ff0000' },
    { offset: 1, color: '#ffffff' }
  ]
}

describe('mixColors', () => {
  it('gives each end at 0 and 1 and the middle halfway', () => {
    expect(mixColors('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mixColors('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mixColors('#000000', '#ffffff', 0.5)).toBe('#808080')
  })

  it('mixes alpha when either end has one', () => {
    expect(mixColors('#ff000000', '#ff0000ff', 1)).toBe('#ff0000ff')
    expect(mixColors('#ff0000', '#ff000000', 1)).toBe('#ff000000')
  })
})

describe('colorAtOffset', () => {
  it('holds the end colours outside the stops and mixes between them', () => {
    expect(colorAtOffset(gradient.stops, -1)).toBe('#000000')
    expect(colorAtOffset(gradient.stops, 0.25)).toBe('#800000')
    expect(colorAtOffset(gradient.stops, 2)).toBe('#ffffff')
  })
})

describe('addStopAt', () => {
  it('puts the stop in order, in the colour already there, and selects it', () => {
    const change = addStopAt(gradient, 0.25)
    expect(change?.selectedIndex).toBe(1)
    expect(change?.gradient.stops.map((stop) => stop.offset)).toEqual([0, 0.25, 0.5, 1])
    expect(change?.gradient.stops[1]?.color).toBe('#800000')
  })

  it('adds at the end when the position is past the last stop', () => {
    expect(addStopAt({ ...gradient, stops: gradient.stops.slice(0, 2) }, 0.9)?.selectedIndex).toBe(
      2
    )
  })

  it('refuses a seventeenth stop', () => {
    const full = {
      ...gradient,
      stops: Array.from({ length: MAX_GRADIENT_STOPS }, (_, index) => ({
        offset: index / MAX_GRADIENT_STOPS,
        color: '#000000'
      }))
    }
    expect(addStopAt(full, 0.99)).toBeUndefined()
  })
})

describe('moveStop', () => {
  it('moves a stop and keeps it between its neighbours', () => {
    expect(moveStop(gradient, 1, 0.3).stops[1]?.offset).toBe(0.3)
    expect(moveStop(gradient, 1, 5).stops[1]?.offset).toBe(1)
    expect(moveStop(gradient, 1, -5).stops[1]?.offset).toBe(0)
  })
})

describe('removeStop', () => {
  it('removes a stop but keeps at least two', () => {
    expect(removeStop(gradient, 1)?.stops).toHaveLength(2)
    expect(removeStop({ ...gradient, stops: gradient.stops.slice(0, 2) }, 0)).toBeUndefined()
  })
})

describe('readStopPercent', () => {
  it('reads a percentage as an offset and refuses non-numbers', () => {
    expect(readStopPercent('30')).toBe(0.3)
    expect(readStopPercent('150')).toBe(1)
    expect(readStopPercent('')).toBeUndefined()
    expect(readStopPercent('abc')).toBeUndefined()
  })
})
