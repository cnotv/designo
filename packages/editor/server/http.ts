import type { IncomingMessage, ServerResponse } from 'node:http'
import { gunzipSync, gzipSync } from 'node:zlib'
import { prettifyError, type z } from 'zod'

const HTTP_OK = 200
const HTTP_NO_CONTENT = 204
const HTTP_FOUND = 302
const HTTP_FORBIDDEN = 403
const HTTP_UNSUPPORTED_MEDIA_TYPE = 415
const HTTP_BAD_REQUEST = 400
const HTTP_PAYLOAD_TOO_LARGE = 413

export const MAX_BODY_BYTES = 1_048_576

const MAX_TOKEN_LENGTH = 512
const BEARER_PATTERN = /^bearer ([\w+./~-]+=*)$/i

/**
 * Reads the Bearer token of a request.
 * @param request - The incoming request.
 * @returns The token, or undefined when there is none or it is not shaped like one.
 */
export const bearerToken = (request: IncomingMessage): string | undefined => {
  const token = BEARER_PATTERN.exec(request.headers.authorization ?? '')?.[1]
  return token !== undefined && token.length <= MAX_TOKEN_LENGTH ? token : undefined
}

/**
 * Answers with a JSON body that no cache may keep.
 * @param response - Where the answer goes.
 * @param status - The HTTP status.
 * @param body - Anything JSON-serialisable.
 */
export const sendJson = (response: ServerResponse, status: number, body: unknown): void => {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(body))
}

/**
 * Answers with a JSON error.
 * @param response - Where the answer goes.
 * @param status - The HTTP status.
 * @param error - The message; never anything secret.
 */
export const sendError = (response: ServerResponse, status: number, error: string): void => {
  sendJson(response, status, { error })
}

/**
 * Answers 200 with a JSON body.
 * @param response - Where the answer goes.
 * @param body - Anything JSON-serialisable.
 */
export const sendOk = (response: ServerResponse, body: unknown): void => {
  sendJson(response, HTTP_OK, body)
}

/**
 * Answers 200 with a JSON body, gzipped when the browser accepts it: the reverse proxy compresses
 * only HTML, and a large body such as the chat history shrinks many times over.
 * @param request - The incoming request, for what it accepts.
 * @param response - Where the answer goes.
 * @param body - Anything JSON-serialisable.
 */
export const sendCompressedOk = (
  request: IncomingMessage,
  response: ServerResponse,
  body: unknown
): void => {
  if (!/\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
    sendOk(response, body)
    return
  }
  response.statusCode = HTTP_OK
  response.setHeader('Content-Type', 'application/json')
  response.setHeader('Content-Encoding', 'gzip')
  response.setHeader('Vary', 'Accept-Encoding')
  response.setHeader('Cache-Control', 'no-store')
  response.end(gzipSync(JSON.stringify(body)))
}

/**
 * Answers 204 with no body.
 * @param response - Where the answer goes.
 */
export const sendNoContent = (response: ServerResponse): void => {
  response.statusCode = HTTP_NO_CONTENT
  response.setHeader('Cache-Control', 'no-store')
  response.end()
}

/**
 * Redirects the browser.
 * @param response - Where the answer goes.
 * @param location - Where to go.
 */
export const sendRedirect = (response: ServerResponse, location: string): void => {
  response.statusCode = HTTP_FOUND
  response.setHeader('Location', location)
  response.setHeader('Cache-Control', 'no-store')
  response.end()
}

/**
 * Says what is wrong with a request that names another site as its origin. A browser sends the
 * session cookie even with requests another site triggers, so a present Origin must be this host.
 * @param request - The incoming request.
 * @returns The problem, or undefined when the request may carry on.
 */
export const crossSiteProblem = (request: IncomingMessage): string | undefined => {
  const origin = request.headers.origin
  return origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.host)
    ? 'Cross-site requests are refused'
    : undefined
}

/**
 * Says what is wrong with a state-changing request. On a public deploy the browser sends the
 * session cookie with every request to the site, including ones another site triggers. Requiring
 * JSON forces a CORS preflight, which this server never approves, and a present Origin header
 * must name this host.
 * @param request - The incoming request.
 * @returns The status and message to answer with, or undefined when the request may carry on.
 */
export const jsonRequestProblem = (
  request: IncomingMessage
): { status: number; message: string } | undefined => {
  if (!(request.headers['content-type'] ?? '').startsWith('application/json')) {
    return { status: HTTP_UNSUPPORTED_MEDIA_TYPE, message: 'Send the body as application/json' }
  }
  const message = crossSiteProblem(request)
  return message ? { status: HTTP_FORBIDDEN, message } : undefined
}

const readLimitedBytes = (
  request: IncomingMessage,
  maxBytes: number
): Promise<Buffer | undefined> =>
  new Promise((resolve, reject) => {
    if (Number(request.headers['content-length'] ?? 0) > maxBytes) {
      request.resume()
      resolve(undefined)
      return
    }
    let chunks: readonly Buffer[] = []
    let received = 0
    let isSettled = false
    request.on('data', (chunk: Buffer) => {
      if (isSettled) return
      received += chunk.length
      if (received > maxBytes) {
        isSettled = true
        chunks = []
        resolve(undefined)
        return
      }
      chunks = [...chunks, chunk]
    })
    request.on('end', () => {
      if (isSettled) return
      isSettled = true
      resolve(Buffer.concat(chunks))
    })
    request.on('error', reject)
  })

/**
 * Reads a request body as text, giving up as soon as it passes the limit instead of buffering
 * whatever a client cares to send. A body that is too long is not read further.
 * @param request - The incoming request.
 * @param maxBytes - The most bytes to accept.
 * @returns The body, or undefined when it is over the limit.
 */
export const readLimitedText = async (
  request: IncomingMessage,
  maxBytes: number
): Promise<string | undefined> => (await readLimitedBytes(request, maxBytes))?.toString('utf8')

// A gzipped body is unpacked only up to the same limit, so a small bomb cannot fill the memory.
const decodeBody = (request: IncomingMessage, bytes: Buffer, maxBytes: number): string => {
  const encoding = (request.headers['content-encoding'] ?? 'identity').trim().toLowerCase()
  if (encoding === 'identity') return bytes.toString('utf8')
  if (encoding === 'gzip') return gunzipSync(bytes, { maxOutputLength: maxBytes }).toString('utf8')
  throw new Error(`Unsupported content encoding: ${encoding}`)
}

/**
 * Reads a request body as JSON, refusing one over the size limit. A gzipped body is unpacked, and
 * the limit holds for what it unpacks to.
 * @param request - The incoming request.
 * @param maxBytes - The most bytes to accept.
 * @returns The parsed body, which is unvalidated.
 * @throws {RangeError} When the body is too large.
 * @throws {SyntaxError} When the body is not JSON.
 * @throws {Error} When the body is in an encoding other than gzip, or is broken gzip.
 */
export const readJsonBody = async (
  request: IncomingMessage,
  maxBytes: number = MAX_BODY_BYTES
): Promise<unknown> => {
  const bytes = await readLimitedBytes(request, maxBytes)
  if (bytes === undefined) throw new RangeError('Body too large')
  return JSON.parse(decodeBody(request, bytes, maxBytes))
}

/**
 * Reads a state-changing JSON body and checks it; on a problem it answers the request itself.
 * @param request - The incoming request.
 * @param response - Where a refusal goes.
 * @param schema - What the body must match.
 * @param maxBytes - The most bytes to accept.
 * @returns The checked body, or undefined once the request has been refused.
 */
export const readValidatedBody = async <Schema extends z.ZodType>(
  request: IncomingMessage,
  response: ServerResponse,
  schema: Schema,
  maxBytes: number = MAX_BODY_BYTES
): Promise<z.infer<Schema> | undefined> => {
  const problem = jsonRequestProblem(request)
  if (problem) {
    sendError(response, problem.status, problem.message)
    return undefined
  }
  if (Number(request.headers['content-length'] ?? 0) > maxBytes) {
    sendError(response, HTTP_PAYLOAD_TOO_LARGE, 'Body too large')
    return undefined
  }
  const body = await readJsonBody(request, maxBytes).catch((error: unknown) => error)
  if (body instanceof RangeError) {
    sendError(response, HTTP_PAYLOAD_TOO_LARGE, body.message)
    return undefined
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    sendError(response, HTTP_BAD_REQUEST, prettifyError(parsed.error))
    return undefined
  }
  return parsed.data
}
