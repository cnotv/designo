import { filesRoute } from '../lib/filesRoute.ts'
import { getLocalPicture } from './localPictures.ts'

/**
 * Says where a stored picture is served from.
 * @param assetId - The id of the picture.
 * @returns The URL.
 */
export const imageAssetUrl = (assetId: string): string => `${filesRoute()}/assets/${assetId}`

// One decoded picture for each asset, kept for the session: the id is the hash of the bytes, so
// it never goes stale. `undefined` marks a load that has started or failed, so none is repeated.
const pictures = new Map<string, ImageBitmap | undefined>()
const listeners = new Set<() => void>()

/**
 * Reads the encoded bytes of a stored picture, from this tab or from the server.
 * @param assetId - The id of the picture.
 * @returns The picture, or undefined when it cannot be loaded.
 */
export const loadPictureBlob = async (assetId: string): Promise<Blob | undefined> => {
  const local = getLocalPicture(assetId)
  if (local) return local
  const response = await fetch(imageAssetUrl(assetId)).catch(() => undefined)
  return response?.ok ? response.blob() : undefined
}

const loadPicture = async (assetId: string): Promise<void> => {
  const blob = await loadPictureBlob(assetId)
  const bitmap = blob ? await createImageBitmap(blob).catch(() => undefined) : undefined
  pictures.set(assetId, bitmap)
  if (bitmap) listeners.forEach((listener) => listener())
}

/**
 * Gets a picture to draw, starting its load the first time it is asked for.
 * @param assetId - The id of the picture.
 * @returns The decoded picture, or undefined while it loads or when it cannot be loaded; the
 * node draws its fill until then.
 */
export const getLoadedImage = (assetId: string): ImageBitmap | undefined => {
  if (!pictures.has(assetId)) {
    pictures.set(assetId, undefined)
    void loadPicture(assetId)
  }
  return pictures.get(assetId)
}

/**
 * Hears when a picture has finished loading, so the canvas can draw it.
 * @param listener - Called after each load.
 * @returns A function that stops listening.
 */
export const onImageLoaded = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
