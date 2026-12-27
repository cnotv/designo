import { describe, expect, it } from 'vitest'
import { describeExportSize, readSvgSize, toSvgDataAddress } from './exportPreview.ts'

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"></svg>'

describe('readSvgSize', () => {
  it('reads the width and height of the exported SVG', () => {
    expect(readSvgSize(SVG)).toEqual({ width: 120, height: 80 })
  })

  it('gives nothing for text that is no SVG', () => {
    expect(readSvgSize('hello')).toBeUndefined()
  })
})

describe('describeExportSize', () => {
  it('multiplies a PNG by its scale', () => {
    expect(describeExportSize(SVG, { format: 'png', scale: 3 })).toBe('360 x 240 px')
  })

  it('keeps the drawn size for an SVG', () => {
    expect(describeExportSize(SVG, { format: 'svg', scale: 3 })).toBe('120 x 80 px')
  })
})

describe('toSvgDataAddress', () => {
  it('encodes the SVG so it can be an image source', () => {
    expect(toSvgDataAddress('<svg a="b"/>')).toBe(
      'data:image/svg+xml;charset=utf-8,%3Csvg%20a%3D%22b%22%2F%3E'
    )
  })
})
