import type { ImageLookups, LoadedImages } from './types.ts'

// `String.fromCharCode` takes its bytes as arguments, so a picture is spread in pieces small enough
// for any engine's argument limit.
const BASE64_CHUNK_SIZE = 0x8000

// `btoa` exists in browsers and in Node, where `Buffer` would not reach the editor.
const toBase64 = (bytes: Uint8Array): string =>
  btoa(
    Array.from({ length: Math.ceil(bytes.length / BASE64_CHUNK_SIZE) }, (_, index) =>
      String.fromCharCode(
        ...bytes.subarray(index * BASE64_CHUNK_SIZE, (index + 1) * BASE64_CHUNK_SIZE)
      )
    ).join('')
  )

/**
 * Says how the exporters reach loaded pictures: a data URI for SVG, bytes for PDF.
 * @param images - The pictures a render needs, by asset id.
 * @returns The two lookups the exporters take.
 */
export const toImageLookups = (images: LoadedImages): ImageLookups => ({
  getImageHref: (assetId) => {
    const image = images.get(assetId)
    return image ? `data:${image.mimeType};base64,${toBase64(image.bytes)}` : undefined
  },
  getImageBytes: (assetId) => images.get(assetId)?.bytes
})
