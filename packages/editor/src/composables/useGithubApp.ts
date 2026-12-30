import { ref } from 'vue'
import { z } from 'zod'
import { isAccessRefusal } from '../editing/accessGate.ts'

const tokenAnswerSchema = z.object({ hasToken: z.boolean() })
const appAnswerSchema = z.object({ repositoryUrl: z.url(), pagesUrl: z.url() })
const errorAnswerSchema = z.object({ error: z.string() })

export interface CreatedApp {
  repositoryUrl: string
  pagesUrl: string
}

export interface AppRequest {
  framework: 'vue' | 'react' | 'js'
  repositoryName: string
  isPrivate: boolean
}

const readJson = async (response: Response | undefined): Promise<unknown> =>
  response?.json().catch(() => undefined)

/**
 * Creates an app from a file on GitHub, and keeps the account's GitHub token for it.
 * @param onAccessRefused - Called when the server says the person may no longer use it.
 * @returns Whether a token is saved, the created app, what went wrong, and the ways to act.
 */
export const useGithubApp = (onAccessRefused: () => void) => {
  const hasToken = ref(false)
  const isBusy = ref(false)
  const error = ref<string>()
  const created = ref<CreatedApp>()

  const send = async (path: string, init: RequestInit): Promise<Response | undefined> => {
    isBusy.value = true
    error.value = undefined
    const response = await fetch(path, init).catch(() => undefined)
    isBusy.value = false
    if (response && isAccessRefusal(response.status)) onAccessRefused()
    return response
  }

  const load = async (): Promise<void> => {
    created.value = undefined
    const response = await send('/api/github-token', {})
    const answer = tokenAnswerSchema.safeParse(await readJson(response))
    if (answer.success) hasToken.value = answer.data.hasToken
  }

  const saveToken = async (token: string): Promise<boolean> => {
    const response = await send('/api/github-token', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    })
    const isSaved = response?.ok === true
    if (isSaved) hasToken.value = true
    else error.value = 'The Designo server could not save the token'
    return isSaved
  }

  const create = async (fileId: string, request: AppRequest): Promise<void> => {
    const response = await send(`/api/files/${encodeURIComponent(fileId)}/app`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    })
    const body = await readJson(response)
    const answer = appAnswerSchema.safeParse(body)
    if (response?.ok && answer.success) {
      created.value = answer.data
      return
    }
    // The server passes on GitHub's own reason, such as a name that is taken.
    error.value =
      errorAnswerSchema.safeParse(body).data?.error ?? 'The Designo server could not create the app'
  }

  return { hasToken, isBusy, error, created, load, saveToken, create }
}
