import { applyOperations, createDocument, type OperationResult } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { collectFileColours, rememberColour } from './swatches.ts'

const unwrap = (result: OperationResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const rect = (id: string, fill: string | null, stroke: string | null = null) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId: 'page',
  properties: { fill, stroke }
})

describe('file colours', () => {
  const document = unwrap(
    applyOperations(createDocument('file', 'File', 'page'), [
      rect('a', '#2D6A4F'),
      rect('b', '#2d6a4f', '#111111'),
      rect('c', '#f4a261'),
      rect('d', '#ff000080')
    ])
  )

  it('lists the plain colours, most used first and in lower case', () => {
    expect(collectFileColours(document, 5)).toEqual(['#2d6a4f', '#111111', '#f4a261'])
  })

  it('stops at the limit', () => {
    expect(collectFileColours(document, 1)).toEqual(['#2d6a4f'])
  })
})

describe('recent colours', () => {
  it('puts the newest first, once, up to the limit', () => {
    expect(rememberColour(['#111111', '#222222'], '#222222', 3)).toEqual(['#222222', '#111111'])
    expect(rememberColour(['#111111', '#222222', '#333333'], '#444444', 3)).toEqual([
      '#444444',
      '#111111',
      '#222222'
    ])
  })
})
