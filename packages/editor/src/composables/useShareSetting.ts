import { ref } from 'vue'
import { z } from 'zod'
import { isAccessRefusal } from '../editing/accessGate.ts'
import { shareLink } from '../editing/shareLinks.ts'

const shareAnswerSchema = z.object({ token: z.string().nullable() })

/**
 * Reads and changes whether a file has a view link.
 * @param onAccessRefused - Called when the server says the person may no longer use it.
 * @returns The link while there is one, what went wrong, and ways to read it and switch it.
 */
export const useShareSetting = (onAccessRefused: () => void) => {
  const link = ref<string>()
  const isBusy = ref(false)
  const error = ref<string>()

  const send = async (fileId: string, method: 'GET' | 'POST' | 'DELETE'): Promise<void> => {
    isBusy.value = true
    error.value = undefined
    const response = await fetch(`/api/files/${encodeURIComponent(fileId)}/share`, {
      method
    }).catch(() => undefined)
    isBusy.value = false
    if (response && isAccessRefusal(response.status)) {
      onAccessRefused()
      return
    }
    const body: unknown = await response?.json().catch(() => undefined)
    const answer = shareAnswerSchema.safeParse(body)
    if (!response?.ok || !answer.success) {
      error.value = 'The Designo server could not change sharing'
      return
    }
    link.value = answer.data.token ? shareLink(window.location.href, answer.data.token) : undefined
  }

  return {
    link,
    isBusy,
    error,
    load: (fileId: string) => {
      link.value = undefined
      return send(fileId, 'GET')
    },
    start: (fileId: string) => send(fileId, 'POST'),
    stop: (fileId: string) => send(fileId, 'DELETE')
  }
}
