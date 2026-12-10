import { request as httpRequest, createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { addSentryLoader, serveHtmlPagesFrom } from './sentryLoader.ts'

const PUBLIC_KEY = '0123456789abcdef0123456789abcdef'
const DSN = `https://${PUBLIC_KEY}@o123.ingest.sentry.io/456`
const PAGE = '<html>\n  <head>\n    <title>Designo</title>\n  </head>\n  <body></body>\n</html>\n'
const LOADER = `<script src="https://js.sentry-cdn.com/${PUBLIC_KEY}.min.js" crossorigin="anonymous"></script>`

describe('addSentryLoader', () => {
  it('leaves the page untouched without a DSN', () => {
    expect(addSentryLoader(PAGE, {})).toBe(PAGE)
    expect(addSentryLoader(PAGE, { DESIGNO_SENTRY_DSN: '  ' })).toBe(PAGE)
  })

  it("adds the loader for the DSN's public key to the head", () => {
    const page = addSentryLoader(PAGE, { DESIGNO_SENTRY_DSN: DSN })
    expect(page).toContain(`${LOADER}\n  </head>`)
    expect(page.match(/<script/g)).toHaveLength(1)
  })

  it.each([
    'not a url',
    `http://${PUBLIC_KEY}@o123.ingest.sentry.io/456`,
    'https://o123.ingest.sentry.io/456',
    `https://"><script>@o123.ingest.sentry.io/456`
  ])('refuses the malformed DSN %s, naming the setting', (dsn) => {
    expect(() => addSentryLoader(PAGE, { DESIGNO_SENTRY_DSN: dsn })).toThrow('DESIGNO_SENTRY_DSN')
  })
})

describe('serveHtmlPagesFrom', () => {
  const servers: Server[] = []
  afterEach(() => servers.forEach((server) => server.close()))

  const get = async (pathname: string): Promise<{ status: number; body: string }> => {
    const server = createServer(
      serveHtmlPagesFrom('<p>page</p>', (_request, response) => response.end('static'))
    )
    servers.push(server)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    return new Promise((resolve, reject) => {
      httpRequest({ host: '127.0.0.1', port, path: pathname }, (response) => {
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('end', () =>
          resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString() })
        )
      })
        .on('error', reject)
        .end()
    })
  }

  it.each(['/', '/files', '/files/abc', '/index.html'])(
    'answers %s with the page',
    async (path) => {
      expect(await get(path)).toEqual({ status: 200, body: '<p>page</p>' })
    }
  )

  it.each(['/assets/index-abc.js', '/favicon.svg'])(
    'leaves %s to the static files',
    async (path) => {
      expect((await get(path)).body).toBe('static')
    }
  )
})
