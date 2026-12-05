import { describe, expect, it } from 'vitest'
import { createDocument } from './document.ts'
import { applyOperations } from './document.ts'
import { listSharedAssetIds, listSharedFontFamilies, toSharedDocument } from './sharing.ts'
import type { DesignDocument } from './types.ts'

const ASSET_ID = `${'a'.repeat(64)}.png`

const sample = (): DesignDocument => {
  const applied = applyOperations(createDocument('file-1', 'One', 'page'), [
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: { fontFamily: '"My Face", serif', imageAsset: ASSET_ID }
    }
  ])
  if (!applied.ok) throw new Error(applied.error)
  return { ...applied.document, comments: {}, libraries: {}, sharedLibrary: true }
}

describe('what a share link shows', () => {
  it('leaves out comments, library records and the shared library switch', () => {
    const shared = toSharedDocument(sample())
    expect(shared).not.toHaveProperty('comments')
    expect(shared).not.toHaveProperty('libraries')
    expect(shared).not.toHaveProperty('sharedLibrary')
    expect(shared.nodes.title).toBeDefined()
  })

  it('names the pictures and font families the file uses', () => {
    expect(listSharedAssetIds(sample())).toEqual(new Set([ASSET_ID]))
    expect(listSharedFontFamilies(sample())).toContain('my face')
  })
})
