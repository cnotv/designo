import { applyOperations, createDocument, type OperationResult } from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  clampExportScale,
  getExportScales,
  getCodeMediaType,
  getExportTargetIds,
  getFramePageIds,
  getFrameExportTargets,
  getRasterSize,
  isCodeFormat,
  MAX_RASTER_SIDE,
  sanitizeFileName
} from './export.ts'

const unwrap = (result: OperationResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

describe('sanitizeFileName', () => {
  it('keeps an ordinary name', () => {
    expect(sanitizeFileName('Hero card')).toBe('Hero card')
  })

  it('replaces path separators and reserved characters', () => {
    expect(sanitizeFileName('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j')
  })

  it('trims edge dots and spaces so the file is not hidden', () => {
    expect(sanitizeFileName('  ..name.. ')).toBe('name')
  })

  it('falls back when nothing usable is left', () => {
    expect(sanitizeFileName('...')).toBe('export')
    expect(sanitizeFileName('')).toBe('export')
  })
})

describe('clampExportScale', () => {
  it('keeps the offered scales', () => {
    expect([1, 2, 3].map(clampExportScale)).toEqual([1, 2, 3])
  })

  it('clamps and rounds anything else', () => {
    expect(clampExportScale(0)).toBe(1)
    expect(clampExportScale(10)).toBe(3)
    expect(clampExportScale(1.6)).toBe(2)
    expect(clampExportScale(Number.NaN)).toBe(1)
  })
})

describe('getExportTargetIds', () => {
  const document = unwrap(
    applyOperations(createDocument('doc', 'Doc', 'page'), [
      { kind: 'create', id: 'frame', type: 'frame', parentId: 'page' }
    ])
  )

  it('ignores ids that no longer exist', () => {
    expect(getExportTargetIds(document, ['gone'])).toEqual(['page'])
  })
})

describe('getRasterSize', () => {
  it('multiplies by the scale', () => {
    expect(getRasterSize({ width: 100, height: 50.4 }, 2)).toEqual({ width: 200, height: 101 })
  })

  it('never goes below one pixel', () => {
    expect(getRasterSize({ width: 0.1, height: 0.1 }, 1)).toEqual({ width: 1, height: 1 })
  })

  it('shrinks to the canvas limit', () => {
    const size = getRasterSize({ width: 6000, height: 3000 }, 3)
    expect(size.width).toBe(MAX_RASTER_SIDE)
    expect(size.height).toBe(MAX_RASTER_SIDE / 2)
  })
})

describe('code formats', () => {
  it('tells code from image and document formats', () => {
    expect(isCodeFormat('html')).toBe(true)
    expect(isCodeFormat('vue')).toBe(true)
    expect(isCodeFormat('react')).toBe(true)
    expect(isCodeFormat('js')).toBe(true)
    expect(isCodeFormat('svg')).toBe(false)
    expect(isCodeFormat('pdf')).toBe(false)
  })

  it('saves each code file with the media type of its extension', () => {
    expect(getCodeMediaType('index.html')).toBe('text/html;charset=utf-8')
    expect(getCodeMediaType('CodeCard.jsx')).toBe('text/javascript;charset=utf-8')
    expect(getCodeMediaType('styles.css')).toBe('text/css;charset=utf-8')
    expect(getCodeMediaType('README')).toBe('text/plain;charset=utf-8')
  })
})

describe('every frame', () => {
  const named = (id: string, name: string, type: 'frame' | 'rectangle' = 'frame') =>
    [
      { kind: 'create', id, type, parentId: 'page' },
      { kind: 'update', id, patch: { name } }
    ] as const
  const document = unwrap(
    applyOperations(createDocument('doc', 'Doc', 'page'), [
      ...named('a', 'Card'),
      ...named('b', 'Card'),
      ...named('c', 'Home / Hero'),
      ...named('d', 'Loose box', 'rectangle')
    ])
  )

  it('lists the frames of the pages, not other layers, named after themselves', () => {
    expect(getFrameExportTargets(document, ['page'])).toEqual([
      { id: 'a', fileName: 'Card' },
      { id: 'b', fileName: 'Card 2' },
      { id: 'c', fileName: 'Home - Hero' }
    ])
  })

  it('takes the page on show, or the pages of the all pages view', () => {
    expect(getFramePageIds(document, false)).toEqual(['page'])
    expect(getFramePageIds({ ...document, rootId: 'page' }, true)).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('getExportScales', () => {
  it('lists the chosen scale with the extra ones, smallest first and each once', () => {
    expect(getExportScales({ format: 'png', scale: 2, extraScales: [3, 1, 2] })).toEqual([1, 2, 3])
  })

  it('gives one scale for a format that is not a PNG', () => {
    expect(getExportScales({ format: 'svg', scale: 2, extraScales: [1, 3] })).toEqual([2])
  })
})
