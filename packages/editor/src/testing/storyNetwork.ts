import type { ServerAnswers } from './types.ts'

const NOT_FOUND = 404

const urlOf = (input: RequestInfo | URL): URL =>
  new URL(input instanceof Request ? input.url : input, window.location.href)

const isOutside = (url: URL): boolean =>
  url.origin !== window.location.origin && url.protocol !== 'data:' && url.protocol !== 'blob:'

const answerServerRequest = (
  answers: ServerAnswers,
  url: URL,
  input: RequestInfo | URL,
  init: RequestInit | undefined
): Response | Promise<Response> => {
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
  const stub = answers[`${method} ${url.pathname}`]
  return stub ? stub(init) : new Response(null, { status: NOT_FOUND })
}

/**
 * Keeps every request inside the story. A request under `/api/` gets the story's own answer, or
 * a 404, which starts the editor's demo mode as on a static host. A request to another origin
 * fails as if offline, so fonts fall back to the browser's.
 * @param answers - The server answers this story stands in for.
 * @returns A function that puts the real `fetch` back.
 */
export const interceptRequests = (answers: ServerAnswers = {}): (() => void) => {
  const realFetch = window.fetch
  const answer = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = urlOf(input)
    if (isOutside(url)) throw new TypeError(`Refused in a story: ${url}`)
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init)
    return answerServerRequest(answers, url, input, init)
  }
  Reflect.set(window, 'fetch', answer)
  return () => {
    Reflect.set(window, 'fetch', realFetch)
  }
}
