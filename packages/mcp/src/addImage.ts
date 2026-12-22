import { readFile } from 'node:fs/promises'
import {
  MAX_ASSET_BYTES,
  UNDECODABLE_PICTURE,
  findPictureProblem,
  readAsset,
  readImageSize,
  writeAsset
} from '@designo/storage'
import { applyOperationsTool } from './tools.ts'
import type { DesignoToolContext, ImageUpload } from './types.ts'

const FETCH_TIMEOUT_MS = 15_000

type PictureSource = { data?: string; path?: string; url?: string; assetId?: string }

// ponytail: no private-address block on url, only picture bytes ever reach the document; add an allowlist if the server is exposed.
const downloadPicture = async (url: string): Promise<Uint8Array> => {
  if (!/^https?:\/\//i.test(url)) throw new Error('The url must start with http or https')
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The url answered ${response.status}`)
  const length = Number(response.headers.get('content-length') ?? 0)
  if (length > MAX_ASSET_BYTES) throw new Error('The picture is larger than 20 MB')
  return new Uint8Array(await response.arrayBuffer())
}

// An agent with a picture on its own machine tries its path first, so the refusal says what works.
const readPicture = async (context: DesignoToolContext, location: string): Promise<Uint8Array> => {
  try {
    return new Uint8Array(await readFile(location))
  } catch (error) {
    if (!context.createImageUpload) throw error
    throw new Error(
      'The server cannot read that path. It is looked for on the machine Designo runs on, not on yours: for a file on your machine call create_image_upload, run its command and pass the assetId here.',
      { cause: error }
    )
  }
}

const resolveAssetId = async (
  context: DesignoToolContext,
  source: PictureSource
): Promise<string> => {
  if (source.assetId) {
    await readAsset(context.dataDirectory, source.assetId).catch(() => {
      throw new Error(`No stored picture has the id ${source.assetId}`)
    })
    return source.assetId
  }
  const bytes = source.path
    ? await readPicture(context, source.path)
    : source.url
      ? await downloadPicture(source.url)
      : new Uint8Array(Buffer.from(source.data ?? '', 'base64'))
  const problem = findPictureProblem(bytes)
  if (problem) throw new Error(problem)
  return writeAsset(context.dataDirectory, bytes)
}

const fitBox = (
  natural: { width: number; height: number },
  given: { width?: number; height?: number }
): { width: number; height: number } => ({
  width:
    given.width ?? (given.height ? (natural.width * given.height) / natural.height : natural.width),
  height:
    given.height ?? (given.width ? (natural.height * given.width) / natural.width : natural.height)
})

/**
 * Stores a picture and places it as an image node.
 * @param context - Where files live and how ids are made.
 * @param input - The file, the parent, the picture from exactly one of base64 `data`, a `path`
 * the server can read, a `url`, or the `assetId` of one already stored, and optionally a name,
 * position and size; a size given on one side only keeps the picture's proportions.
 * @returns The asset id, the new node and its size, and any warning about where it landed.
 */
export const addImageTool = async (
  context: DesignoToolContext,
  input: {
    fileId: string
    parentId: string
    data?: string
    path?: string
    url?: string
    assetId?: string
    name?: string
    x?: number
    y?: number
    width?: number
    height?: number
  }
): Promise<{
  assetId: string
  nodeId: string
  width: number
  height: number
  warnings: string[]
}> => {
  const given = [input.data, input.path, input.url, input.assetId].filter((value) => value)
  if (given.length !== 1) throw new Error('Give exactly one of data, path, url and assetId')
  const assetId = await resolveAssetId(context, input)
  const { bytes } = await readAsset(context.dataDirectory, assetId)
  const natural = readImageSize(bytes)
  if (!natural) throw new Error(UNDECODABLE_PICTURE)
  const { width, height } = fitBox(natural, input)
  const { createdNodeIds, warnings } = await applyOperationsTool(context, {
    fileId: input.fileId,
    operations: [
      {
        kind: 'create',
        type: 'image',
        parentId: input.parentId,
        properties: {
          imageAsset: assetId,
          name: input.name ?? 'Image',
          x: input.x ?? 0,
          y: input.y ?? 0,
          width,
          height
        }
      }
    ]
  })
  return { assetId, nodeId: createdNodeIds[0] ?? '', width, height, warnings }
}

/**
 * Makes a command that sends one picture from the agent's own machine to the store, so its bytes
 * never pass through the model.
 * @param upload - Where the picture goes, the single-use token and how long it works.
 * @returns The command to run, its lifetime and what to do with the answer.
 */
export const describeImageUpload = ({
  url,
  token,
  expiresInSeconds
}: ImageUpload): { command: string; expiresInSeconds: number; next: string } => ({
  // -g: without it curl reads brackets and braces in a file name as a pattern.
  command: `curl -sS -g --fail-with-body -T "PICTURE_FILE" -H "Authorization: Bearer ${token}" "${url}"`,
  expiresInSeconds,
  next: 'Replace PICTURE_FILE with the full path of the picture and run the command once. It prints an assetId: pass it to add_image, or set it as the imageAsset of an image node. Each picture needs its own command.'
})
