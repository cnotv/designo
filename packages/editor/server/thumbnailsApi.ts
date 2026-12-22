import type { ServerResponse } from 'node:http'
import { createShortId, readDocumentStamp } from '@designo/storage'
import { sendError } from './http.ts'

const HTTP_OK = 200
const HTTP_NOT_FOUND = 404

export const THUMBNAIL_SUFFIX = '/thumbnail'

// Wide enough for a card on a large screen at twice the pixel density, and for the large picture
// of a link preview, which some networks shrink to an icon below 600 pixels.
const THUMBNAIL_WIDTH = 600

type CachedThumbnail = { stamp: number; png: Buffer }

// Held like a ref and replaced whole, never changed in place. A thumbnail is drawn again only when
// its file's stamp moves, so a list of unchanged files costs nothing after the first visit.
const thumbnails: { value: ReadonlyMap<string, CachedThumbnail> } = { value: new Map() }

// One drawing at a time: each runs a renderer in its own process, and a page of cards asks for
// all of them at once.
const drawingQueue: { value: Promise<unknown> } = { value: Promise.resolve() }

const drawThumbnail = async (dataDirectory: string, fileId: string): Promise<Buffer> => {
  // Loaded on the first thumbnail, as the MCP endpoint does: it brings a native renderer.
  const { drawFileThumbnail } = await import('@designo/mcp')
  return drawFileThumbnail(
    { dataDirectory, generateId: createShortId },
    { fileId, width: THUMBNAIL_WIDTH }
  )
}

const inDrawingQueue = (draw: () => Promise<Buffer>): Promise<Buffer> => {
  const drawing = drawingQueue.value.then(draw)
  drawingQueue.value = drawing.catch(() => undefined)
  return drawing
}

const readThumbnail = async (
  dataDirectory: string,
  fileId: string
): Promise<Buffer | undefined> => {
  const stamp = await readDocumentStamp(dataDirectory, fileId)
  if (stamp === undefined) return undefined
  const key = `${dataDirectory}/${fileId}`
  const findDrawn = (): Buffer | undefined => {
    const cached = thumbnails.value.get(key)
    return cached?.stamp === stamp ? cached.png : undefined
  }
  return (
    findDrawn() ??
    inDrawingQueue(async () => {
      // Requests that waited behind the same drawing find it done.
      const drawn = findDrawn()
      if (drawn) return drawn
      const png = await drawThumbnail(dataDirectory, fileId)
      thumbnails.value = new Map([...thumbnails.value, [key, { stamp, png }]])
      return png
    })
  )
}

/**
 * Answers a file's thumbnail: a PNG of its first page as last saved.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - The file, already validated.
 * @param response - Where the picture goes.
 * @returns Resolves once the answer is sent.
 */
export const handleThumbnailRequest = async (
  dataDirectory: string,
  fileId: string,
  response: ServerResponse
): Promise<void> => {
  const png = await readThumbnail(dataDirectory, fileId).catch(() => undefined)
  if (!png) {
    sendError(response, HTTP_NOT_FOUND, 'No thumbnail for that file')
    return
  }
  response.writeHead(HTTP_OK, {
    'Content-Type': 'image/png',
    'Content-Length': png.length,
    // The list asks with the file's save time in the address, so a saved change is a new address.
    'Cache-Control': 'private, max-age=31536000, immutable'
  })
  response.end(png)
}
