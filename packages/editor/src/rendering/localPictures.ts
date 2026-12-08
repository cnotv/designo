const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
}

// Pictures kept in this tab when no Designo server is there to store them, as on the static demo.
// They last until the page is closed.
const pictures = new Map<string, Blob>()

const toHex = (bytes: ArrayBuffer): string =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')

/**
 * Keeps a picture in this tab under the id a server would give it: the SHA-256 of its bytes and its
 * type, so a design that names it reads the same on either.
 * @param picture - The encoded picture.
 * @returns The id, or undefined when the picture is not a PNG, JPEG, WebP or GIF.
 */
export const keepPictureLocally = async (picture: Blob): Promise<string | undefined> => {
  const extension = EXTENSIONS[picture.type]
  if (!extension) return undefined
  const assetId = `${toHex(await crypto.subtle.digest('SHA-256', await picture.arrayBuffer()))}.${extension}`
  pictures.set(assetId, picture)
  return assetId
}

/**
 * Finds a picture kept in this tab.
 * @param assetId - The id `keepPictureLocally` returned.
 * @returns The picture, or undefined when this tab does not hold it.
 */
export const getLocalPicture = (assetId: string): Blob | undefined => pictures.get(assetId)
