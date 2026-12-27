import type { ZipEntry } from './types.ts'

const CRC_TABLE_SIZE = 256
const CRC_BITS = 8
const CRC_POLYNOMIAL = 0xedb88320
const UINT32 = 0x1_0000_0000
const LOCAL_HEADER_SIGNATURE = 0x04034b50
const CENTRAL_HEADER_SIGNATURE = 0x02014b50
const END_SIGNATURE = 0x06054b50
const VERSION_NEEDED = 20
const UTF8_FLAG = 0x0800
// 1 January 1980, which is zero in a ZIP's time and the first day of its date.
const DOS_DATE = 0x0021
const DOS_TIME = 0
const LOCAL_HEADER_SIZE = 30
const CENTRAL_HEADER_SIZE = 46
const END_RECORD_SIZE = 22

const CRC_TABLE: readonly number[] = Array.from({ length: CRC_TABLE_SIZE }, (_, index) =>
  Array.from({ length: CRC_BITS }).reduce<number>(
    (value) => (value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1),
    index
  )
)

/**
 * The CRC-32 checksum a ZIP stores for each file.
 * @param bytes - The file's bytes.
 * @returns The checksum as an unsigned number.
 */
export const crc32 = (bytes: Uint8Array): number =>
  (bytes.reduce((crc, byte) => (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8), 0xffffffff) ^
    0xffffffff) >>>
  0

const writeHeader = (size: number, write: (view: DataView) => void): Uint8Array => {
  const bytes = new Uint8Array(size)
  write(new DataView(bytes.buffer))
  return bytes
}

const localHeader = (entry: ZipEntry, name: Uint8Array, checksum: number): Uint8Array =>
  writeHeader(LOCAL_HEADER_SIZE, (view) => {
    view.setUint32(0, LOCAL_HEADER_SIGNATURE, true)
    view.setUint16(4, VERSION_NEEDED, true)
    view.setUint16(6, UTF8_FLAG, true)
    view.setUint16(10, DOS_TIME, true)
    view.setUint16(12, DOS_DATE, true)
    view.setUint32(14, checksum, true)
    view.setUint32(18, entry.bytes.length, true)
    view.setUint32(22, entry.bytes.length, true)
    view.setUint16(26, name.length, true)
  })

const centralHeader = (
  entry: ZipEntry,
  name: Uint8Array,
  checksum: number,
  offset: number
): Uint8Array =>
  writeHeader(CENTRAL_HEADER_SIZE, (view) => {
    view.setUint32(0, CENTRAL_HEADER_SIGNATURE, true)
    view.setUint16(4, VERSION_NEEDED, true)
    view.setUint16(6, VERSION_NEEDED, true)
    view.setUint16(8, UTF8_FLAG, true)
    view.setUint16(12, DOS_TIME, true)
    view.setUint16(14, DOS_DATE, true)
    view.setUint32(16, checksum, true)
    view.setUint32(20, entry.bytes.length, true)
    view.setUint32(24, entry.bytes.length, true)
    view.setUint16(28, name.length, true)
    view.setUint32(42, offset % UINT32, true)
  })

const concatenate = (parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  parts.reduce((offset, part) => {
    joined.set(part, offset)
    return offset + part.length
  }, 0)
  return joined
}

/**
 * Packs files into a ZIP, stored without compression: the files are SVG, PNG and code, which a
 * browser can write without a library, and PNG is compressed already.
 * @param entries - The files, by name.
 * @returns The ZIP's bytes.
 */
export const createZip = (entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> => {
  const encoder = new TextEncoder()
  const members = entries.map((entry) => ({
    entry,
    name: encoder.encode(entry.name),
    checksum: crc32(entry.bytes)
  }))
  const locals = members.map(({ entry, name, checksum }) =>
    concatenate([localHeader(entry, name, checksum), name, entry.bytes])
  )
  const offsets = locals.map((_, index) =>
    locals.slice(0, index).reduce((sum, part) => sum + part.length, 0)
  )
  const centrals = members.map(({ entry, name, checksum }, index) =>
    concatenate([centralHeader(entry, name, checksum, offsets[index] ?? 0), name])
  )
  const directorySize = centrals.reduce((sum, part) => sum + part.length, 0)
  const localsSize = locals.reduce((sum, part) => sum + part.length, 0)
  const end = writeHeader(END_RECORD_SIZE, (view) => {
    view.setUint32(0, END_SIGNATURE, true)
    view.setUint16(8, entries.length, true)
    view.setUint16(10, entries.length, true)
    view.setUint32(12, directorySize, true)
    view.setUint32(16, localsSize, true)
  })
  return concatenate([...locals, ...centrals, end])
}
