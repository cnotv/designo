import { describe, expect, it } from 'vitest'
import { crc32, createZip } from './zip.ts'

const text = (value: string): Uint8Array => new TextEncoder().encode(value)

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })
})

describe('createZip', () => {
  const zip = createZip([
    { name: 'one.svg', bytes: text('<svg/>') },
    { name: 'two/three.txt', bytes: text('hello') }
  ])
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)

  it('starts with a local file header and ends with the end of central directory', () => {
    expect(view.getUint32(0, true)).toBe(0x04034b50)
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50)
  })

  it('counts both files in the directory', () => {
    expect(view.getUint16(zip.length - 22 + 8, true)).toBe(2)
    expect(view.getUint16(zip.length - 22 + 10, true)).toBe(2)
  })

  it('stores each file whole, with its name and checksum', () => {
    const nameLength = view.getUint16(26, true)
    const size = view.getUint32(22, true)
    expect(new TextDecoder().decode(zip.slice(30, 30 + nameLength))).toBe('one.svg')
    expect(size).toBe(6)
    expect(view.getUint32(14, true)).toBe(crc32(text('<svg/>')))
    expect(new TextDecoder().decode(zip.slice(30 + nameLength, 30 + nameLength + size))).toBe(
      '<svg/>'
    )
  })

  it('writes an empty archive for no files', () => {
    expect(createZip([]).length).toBe(22)
  })
})
