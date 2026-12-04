import { describe, expect, it } from 'vitest'
import { fileIdFromSearch, fileLink, signInLink } from './fileLinks.ts'

describe('file links', () => {
  it.each([
    ['?file=sample-cv', 'sample-cv'],
    ['?a=1&file=file%2F1', 'file/1'],
    ['', undefined],
    ['?file=', undefined]
  ])('reads the file named by %j', (search, fileId) => {
    expect(fileIdFromSearch(search)).toBe(fileId)
  })

  it('names the file in the address, keeping the rest and dropping a failed sign-in', () => {
    expect(fileLink('https://designo.test/?file=old&a=1&sign_in=failed', 'new id')).toBe(
      'https://designo.test/?file=new+id&a=1'
    )
  })

  it('comes back to the linked file after sign-in', () => {
    expect(signInLink('?file=sample-cv')).toBe('/auth/google?return_to=%2F%3Ffile%3Dsample-cv')
    expect(signInLink('?sign_in=failed')).toBe('/auth/google')
  })
})
