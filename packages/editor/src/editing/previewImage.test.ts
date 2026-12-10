import { describe, expect, it } from 'vitest'
import { fitWithin, lightSvgDataUrl, smallestDataUrl, svgTextOfDataUrl } from './previewImage.ts'

describe('chat preview images', () => {
  it('shrinks the longer side to the limit and keeps the proportions', () => {
    expect(fitWithin({ width: 2480, height: 3508 }, 1024)).toEqual({ width: 724, height: 1024 })
  })

  it('never enlarges a picture that already fits', () => {
    expect(fitWithin({ width: 300, height: 200 }, 1024)).toEqual({ width: 300, height: 200 })
  })

  it('reads the SVG back from both data address forms', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>é</text></svg>'
    const base64 = btoa(String.fromCharCode(...new TextEncoder().encode(svg)))
    expect(svgTextOfDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)).toBe(
      svg
    )
    expect(svgTextOfDataUrl(`data:image/svg+xml;base64,${base64}`)).toBe(svg)
  })

  it('escapes only what a data address must, and reads back to the same SVG', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="#f00"/>\n<text>100%</text></svg>'
    const url = lightSvgDataUrl(svg)
    expect(url).toBe(
      'data:image/svg+xml;charset=utf-8,<svg xmlns="http://www.w3.org/2000/svg"><rect fill="%23f00"/>%0A<text>100%25</text></svg>'
    )
    expect(svgTextOfDataUrl(url)).toBe(svg)
  })

  it('keeps the lightest form, vector or raster', () => {
    const vector = 'data:image/svg+xml;base64,PHN2Zy8+'
    const raster =
      'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='
    expect(smallestDataUrl([raster, vector])).toBe(vector)
    expect(smallestDataUrl([`${vector}${'A'.repeat(200)}`, raster])).toBe(raster)
  })
})
