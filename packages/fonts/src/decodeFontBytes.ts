import decompressWoff2 from 'woff2-encoder/decompress'

const WOFF2_SIGNATURE = 'wOF2'
const SIGNATURE_LENGTH = 4

const hasWoff2Signature = (bytes: Uint8Array): boolean =>
  new TextDecoder().decode(bytes.subarray(0, SIGNATURE_LENGTH)) === WOFF2_SIGNATURE

/**
 * Makes a font file readable by HarfBuzz and the screenshot renderer, which read TrueType and
 * OpenType but not woff2. The Fontsource API serves only woff2, so every file it names is
 * converted here once it is downloaded.
 * @param bytes - A font file as downloaded.
 * @returns The same font as TrueType or OpenType; a file that is not woff2 comes back as it is.
 */
export const decodeFontBytes = async (bytes: Uint8Array): Promise<Uint8Array> =>
  hasWoff2Signature(bytes) ? decompressWoff2(bytes) : bytes
