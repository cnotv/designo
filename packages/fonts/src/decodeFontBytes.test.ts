import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { decodeFontBytes } from './decodeFontBytes.ts'
import { readCharacterMap } from './sfnt.ts'

const TRUETYPE_VERSION = [0x00, 0x01, 0x00, 0x00]

const readFixture = async (name: string): Promise<Uint8Array> =>
  new Uint8Array(await readFile(new URL(`./fixtures/${name}`, import.meta.url)))

describe('decodeFontBytes', () => {
  it('turns a woff2 file into a TrueType file that has its glyphs', async () => {
    const decoded = await decodeFontBytes(await readFixture('gelasio-latin-400.woff2'))
    expect([...decoded.slice(0, TRUETYPE_VERSION.length)]).toEqual(TRUETYPE_VERSION)
    expect(readCharacterMap(decoded)('A'.codePointAt(0) ?? 0)).toBe(true)
  })

  it('returns a TrueType file, such as an uploaded one, as it is', async () => {
    const bytes = await readFixture('../../../text/src/fixtures/Inter-Regular.subset.ttf')
    expect(await decodeFontBytes(bytes)).toBe(bytes)
  })
})
