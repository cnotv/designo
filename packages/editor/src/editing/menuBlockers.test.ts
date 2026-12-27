import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { getMenuBlockers } from './menuBlockers.ts'

const rectangle = (id: string) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId: 'page',
  properties: { x: 0, y: 0, width: 10, height: 10 }
})

const result = applyOperations(createDocument('file', 'File', 'page'), [
  rectangle('back'),
  rectangle('front')
])
if (!result.ok) throw new Error(result.error)
const { document } = result

describe('getMenuBlockers', () => {
  it('blocks what a single shape cannot do, and says why', () => {
    expect(getMenuBlockers(document, ['front'])).toMatchObject({
      Ungroup: 'No group',
      Union: 'Needs two shapes',
      'New instance': 'Pick a component',
      'Detach instance': 'Pick an instance',
      'Bring forward': 'Already in front',
      'Send backward': undefined,
      Group: undefined
    })
  })

  it('lets two shapes combine', () => {
    expect(getMenuBlockers(document, ['back', 'front']).Union).toBeUndefined()
  })

  it('says text and pictures stay when a flip would change nothing on them', () => {
    const withText = applyOperations(document, [
      { kind: 'create', id: 'words', type: 'text', parentId: 'page', properties: { text: 'Hi' } }
    ])
    if (!withText.ok) throw new Error(withText.error)
    expect(getMenuBlockers(withText.document, ['words'])).toMatchObject({
      'Flip horizontal': 'Text and pictures stay'
    })
    expect(getMenuBlockers(withText.document, ['front'])).toMatchObject({
      'Flip vertical': 'Nothing to mirror'
    })
  })
})
