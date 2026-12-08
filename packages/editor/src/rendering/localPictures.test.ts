import { describe, expect, it } from 'vitest'
import { getLocalPicture, keepPictureLocally } from './localPictures.ts'

describe('keepPictureLocally', () => {
  it('keeps a picture under the id a server would give it', async () => {
    const picture = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })
    const assetId = await keepPictureLocally(picture)
    expect(assetId).toMatch(/^[\da-f]{64}\.png$/)
    expect(assetId && getLocalPicture(assetId)).toBe(picture)
  })

  it('refuses what is not a picture type the store knows', async () => {
    expect(await keepPictureLocally(new Blob(['x'], { type: 'text/plain' }))).toBeUndefined()
  })
})
