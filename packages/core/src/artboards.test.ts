import { describe, expect, it } from 'vitest'
import { checkOneArtboardPerPage, isArtboard } from './artboards.ts'
import { applyOperations, createDocument } from './document.ts'
import type { DesignDocument, DesignOperation, OperationResult } from './types.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const withPoster = unwrap(
  applyOperations(createDocument('file', 'File', 'design'), [
    { kind: 'create', id: 'poster', type: 'frame', parentId: 'design', properties: { pdfPage: 1 } },
    { kind: 'create', id: 'card', type: 'frame', parentId: 'poster' },
    { kind: 'create', id: 'second', type: 'frame', parentId: 'design', properties: { pdfPage: 2 } }
  ])
)

const refusal = (operations: DesignOperation[]): string => {
  const result = applyOperations(withPoster, operations)
  return result.ok ? '' : result.error
}

describe('artboards', () => {
  it('are frames that print or carry a page setup or a master', () => {
    const node = withPoster.nodes.card
    expect(node && isArtboard(node)).toBe(false)
    expect(isArtboard({ ...withPoster.nodes.card!, pdfPage: 1 })).toBe(true)
    expect(isArtboard({ ...withPoster.nodes.card!, bleed: 8.5 })).toBe(true)
    expect(isArtboard({ ...withPoster.nodes.card!, facing: 'spread' })).toBe(true)
    expect(isArtboard({ ...withPoster.nodes.card!, isMaster: true })).toBe(true)
    expect(isArtboard({ ...withPoster.nodes.card!, masterId: 'master' })).toBe(true)
    expect(isArtboard({ ...withPoster.nodes.card!, type: 'group', pdfPage: 1 })).toBe(false)
  })

  it('hold layout frames, cards and groups', () => {
    expect(
      refusal([
        { kind: 'create', id: 'row', type: 'frame', parentId: 'card' },
        { kind: 'create', id: 'set', type: 'group', parentId: 'poster' }
      ])
    ).toBe('')
  })

  it('cannot be created inside another artboard, at any depth', () => {
    expect(
      refusal([
        { kind: 'create', id: 'inner', type: 'frame', parentId: 'card', properties: { pdfPage: 3 } }
      ])
    ).toMatch(/artboard/)
  })

  it('cannot become an artboard inside one, or around one', () => {
    expect(refusal([{ kind: 'update', id: 'card', patch: { bleed: 8.5 } }])).toMatch(/artboard/)
    expect(
      refusal([
        { kind: 'create', id: 'board', type: 'frame', parentId: 'design' },
        { kind: 'move', id: 'second', parentId: 'board' },
        { kind: 'update', id: 'board', patch: { pdfPage: 3 } }
      ])
    ).toMatch(/artboard/)
  })

  it('cannot be moved inside another, nor be carried in by a plain frame', () => {
    expect(refusal([{ kind: 'move', id: 'second', parentId: 'card' }])).toMatch(/artboard/)
    expect(
      refusal([
        { kind: 'create', id: 'wrapper', type: 'frame', parentId: 'design' },
        { kind: 'move', id: 'second', parentId: 'wrapper' },
        { kind: 'move', id: 'wrapper', parentId: 'poster' }
      ])
    ).toMatch(/artboard/)
  })

  it('leave a document that already nests them editable elsewhere', () => {
    const nested: DesignDocument = {
      ...withPoster,
      nodes: { ...withPoster.nodes, second: { ...withPoster.nodes.second!, parentId: 'poster' } }
    }
    const result = applyOperations(nested, [
      { kind: 'update', id: 'card', patch: { name: 'Card' } }
    ])
    expect(result.ok).toBe(true)
  })
})

describe('checkOneArtboardPerPage', () => {
  const onePoster = unwrap(
    applyOperations(createDocument('file', 'File', 'design'), [
      {
        kind: 'create',
        id: 'poster',
        type: 'frame',
        parentId: 'design',
        properties: { pdfPage: 1 }
      }
    ])
  )
  const after = (operations: DesignOperation[]): DesignDocument =>
    unwrap(applyOperations(onePoster, operations))

  it('refuses a second printed page beside the first on one design page', () => {
    const crowded = after([
      { kind: 'create', id: 'next', type: 'frame', parentId: 'design', properties: { pdfPage: 2 } }
    ])
    expect(checkOneArtboardPerPage(onePoster, crowded)).toMatch(/createPage/)
  })

  it('refuses a frame on the page turned into a second printed page', () => {
    const crowded = after([
      { kind: 'create', id: 'loose', type: 'frame', parentId: 'design' },
      { kind: 'update', id: 'loose', patch: { bleed: 9 } }
    ])
    expect(checkOneArtboardPerPage(onePoster, crowded)).toBeDefined()
  })

  it('takes a printed page on a page of its own, a master beside a page, and layout frames', () => {
    const tidy = after([
      { kind: 'createPage', id: 'page-2' },
      { kind: 'create', id: 'next', type: 'frame', parentId: 'page-2', properties: { pdfPage: 2 } },
      { kind: 'create', id: 'row', type: 'frame', parentId: 'poster' },
      { kind: 'create', id: 'board', type: 'frame', parentId: 'design' },
      { kind: 'create', id: 'master', type: 'frame', parentId: 'design' },
      { kind: 'update', id: 'master', patch: { isMaster: true } }
    ])
    expect(checkOneArtboardPerPage(onePoster, tidy)).toBeUndefined()
  })

  it('leaves a page that already held several as it was, until another is added', () => {
    const edited = unwrap(
      applyOperations(withPoster, [{ kind: 'update', id: 'second', patch: { name: 'Back' } }])
    )
    expect(checkOneArtboardPerPage(withPoster, edited)).toBeUndefined()
    const more = unwrap(
      applyOperations(withPoster, [
        {
          kind: 'create',
          id: 'third',
          type: 'frame',
          parentId: 'design',
          properties: { pdfPage: 3 }
        }
      ])
    )
    expect(checkOneArtboardPerPage(withPoster, more)).toBeDefined()
  })
})
