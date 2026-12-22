import type { ServerAnswer, ServerAnswers } from './types.ts'

const NOT_FOUND = 404

const urlOf = (input: RequestInfo | URL): URL =>
  new URL(input instanceof Request ? input.url : input, window.location.href)

const isOutside = (url: URL): boolean =>
  url.origin !== window.location.origin && url.protocol !== 'data:' && url.protocol !== 'blob:'

// A same-origin answer is keyed by its path, another origin's by its full address.
const stubFor = (
  answers: ServerAnswers,
  url: URL,
  input: RequestInfo | URL,
  init: RequestInit | undefined
): ServerAnswer | undefined => {
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
  return answers[`${method} ${isOutside(url) ? url.origin : ''}${url.pathname}`]
}

// The live connection of a stubbed server never opens, so the editor saves over `fetch`.
const holdLiveConnections = (): (() => void) => {
  const RealWebSocket = window.WebSocket
  const socket = function (address: string | URL, protocols?: string | string[]) {
    return new URL(address).pathname.startsWith('/api/')
      ? { readyState: RealWebSocket.CONNECTING, send: () => undefined, close: () => undefined }
      : new RealWebSocket(address, protocols)
  }
  Reflect.set(socket, 'OPEN', RealWebSocket.OPEN)
  Reflect.set(window, 'WebSocket', socket)
  return () => {
    Reflect.set(window, 'WebSocket', RealWebSocket)
  }
}

const answerServerRequest = (
  answers: ServerAnswers,
  url: URL,
  input: RequestInfo | URL,
  init: RequestInit | undefined
): Response | Promise<Response> => {
  const stub = stubFor(answers, url, input, init)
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
    if (isOutside(url)) {
      const stub = stubFor(answers, url, input, init)
      if (stub) return stub(init)
      throw new TypeError(`Refused in a story: ${url}`)
    }
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init)
    return answerServerRequest(answers, url, input, init)
  }
  Reflect.set(window, 'fetch', answer)
  const releaseLiveConnections = holdLiveConnections()
  return () => {
    releaseLiveConnections()
    Reflect.set(window, 'fetch', realFetch)
  }
}
