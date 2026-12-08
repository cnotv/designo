import type { DesignDocument } from '@designo/core'
import { storedDocumentSchema } from '@designo/storage/schemas'
import { onScopeDispose, ref, shallowRef } from 'vue'
import { z } from 'zod'
import { SAMPLE_SHARE_TOKEN } from '../editing/shareLinks.ts'
import { createViewLinkDocument } from '../samples/viewLinkDocument.ts'
import type { SharedDocument, ShareViewerState } from './types.ts'

// ponytail: the viewer polls; a read-only live connection would show edits at once, if wanted.
const POLL_INTERVAL_MILLISECONDS = 3000
const HTTP_NOT_FOUND = 404

const viewerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('owner'), fileId: z.string() }),
  z.object({ kind: z.literal('signed-in') }),
  z.object({ kind: z.literal('signed-out') })
])
const answerSchema = z.object({ document: z.unknown(), viewer: viewerSchema })

const isJson = (response: Response): boolean =>
  (response.headers.get('Content-Type') ?? '').includes('application/json')

const sampleDocument = (token: string): SharedDocument | undefined =>
  token === SAMPLE_SHARE_TOKEN
    ? { document: createViewLinkDocument(), viewer: { kind: 'sample' } }
    : undefined

const fetchSharedDocument = async (token: string): Promise<ShareViewerState | undefined> => {
  const response = await fetch(`/api/shared/${encodeURIComponent(token)}`).catch(() => undefined)
  // A static host or the dev server answers with the editor's own page: there is no link to follow.
  if (!response || !isJson(response)) {
    const sample = sampleDocument(token)
    return sample ? { status: 'shown', ...sample } : { status: 'gone' }
  }
  if (response.status === HTTP_NOT_FOUND) return { status: 'gone' }
  // Anything else that fails may pass; what is on screen stays.
  if (!response.ok) return undefined
  const answer = answerSchema.parse(await response.json())
  const document: DesignDocument = storedDocumentSchema.parse(answer.document)
  return { status: 'shown', document, viewer: answer.viewer }
}

/**
 * Loads the file behind a view link and follows the owner's changes to it.
 * @param token - The link's token.
 * @returns The file as last seen, or that the link does not work.
 */
export const useSharedDocument = (token: string) => {
  const state = shallowRef<ShareViewerState>({ status: 'loading' })
  const lastJson = ref('')

  const refresh = async (): Promise<void> => {
    const next = await fetchSharedDocument(token)
    const json = JSON.stringify(next)
    // An unchanged answer keeps the same object, so the canvas is not drawn again.
    if (!next || json === lastJson.value) return
    lastJson.value = json
    state.value = next
    // An ended link never comes back: sharing again makes a new one.
    if (next.status === 'gone') clearInterval(timer)
  }

  const timer = setInterval(() => void refresh(), POLL_INTERVAL_MILLISECONDS)
  onScopeDispose(() => clearInterval(timer))
  void refresh()

  return state
}
