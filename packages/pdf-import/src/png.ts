import { crc32, deflateSync } from 'node:zlib'
import type { PicturePixels } from './types.ts'

const SIGNATURE = Buffer.from('\u0089PNG\r\n\u001A\n', 'latin1')
const BIT_DEPTH = 8
const COLOR_TYPE_RGBA = 6
const CHANNELS = 4
const NO_FILTER = 0

const uint32 = (value: number): Buffer => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value >>> 0)
  return bytes
}

const chunk = (type: string, data: Uint8Array): Buffer => {
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  return Buffer.concat([uint32(data.length), typeAndData, uint32(crc32(typeAndData))])
}

/**
 * Writes pixels as a PNG, so a picture found in a PDF can be stored as an asset.
 * @param image - Unpremultiplied RGBA pixels.
 * @returns The PNG file.
 */
export const encodePng = (image: PicturePixels): Buffer => {
  const rowBytes = image.width * CHANNELS
  const rows = Array.from({ length: image.height }, (_unused, row) =>
    Buffer.concat([
      Uint8Array.of(NO_FILTER),
      Buffer.from(image.rgba.subarray(row * rowBytes, (row + 1) * rowBytes))
    ])
  )
  const header = Buffer.concat([
    uint32(image.width),
    uint32(image.height),
    Uint8Array.of(BIT_DEPTH, COLOR_TYPE_RGBA, 0, 0, 0)
  ])
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', new Uint8Array())
  ])
}
