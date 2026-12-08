import { assetIdSchema } from '@designo/storage/schemas'
import { z } from 'zod'
import { keepPictureLocally } from '../rendering/localPictures.ts'

const uploadAnswerSchema = z.object({ assetId: assetIdSchema })
const errorAnswerSchema = z.object({ error: z.string() })

/**
 * Sends a picture to the Designo server's picture store.
 * @param file - The picture the person chose.
 * @returns The id to set as an image node's `imageAsset`.
 * Where there is no Designo server to answer, as on the static demo, the picture is kept in this tab
 * for the session instead.
 * @throws {Error} With a sentence a person can act on, when the server refuses the picture.
 */
export const uploadImage = async (file: File): Promise<string> => {
  const response = await fetch('/api/files/assets', {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file
  }).catch(() => undefined)
  const body: unknown = await response?.json().catch(() => undefined)
  const answer = uploadAnswerSchema.safeParse(body)
  if (answer.success) return answer.data.assetId
  const failure = errorAnswerSchema.safeParse(body)
  if (failure.success) throw new Error(failure.data.error)
  // Neither an id nor a refusal: no Designo server is behind this page, so there is nowhere to store it.
  const kept = await keepPictureLocally(file)
  if (kept) return kept
  throw new Error('The picture could not be stored')
}
