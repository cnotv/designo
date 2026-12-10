import type { RequestHandler } from './types.ts'

/** The only switch: without it no Sentry code, script or request reaches anyone. */
export const SENTRY_ENVIRONMENT_VARIABLE = 'DESIGNO_SENTRY_DSN'

const SENTRY_PUBLIC_KEY = /^[\da-f]{32}$/

// The loader's options (tracing, replay) live in the Sentry project, so the public key is all the
// page needs. It is checked strictly because it ends up inside a script tag.
const sentryPublicKey = (dsn: string): string => {
  const url = URL.parse(dsn)
  if (url?.protocol !== 'https:' || !SENTRY_PUBLIC_KEY.test(url.username)) {
    throw new Error(
      `${SENTRY_ENVIRONMENT_VARIABLE} is not a Sentry DSN (https://<key>@<host>/<id>)`
    )
  }
  return url.username
}

/**
 * Adds Sentry's CDN loader to an HTML page when the environment carries a DSN. Without one the
 * page comes back unchanged, so self-hosted and DSN-less deployments ship nothing of Sentry.
 * @param html - The page, with a closing head tag.
 * @param environment - Where `DESIGNO_SENTRY_DSN` is read from.
 * @returns The page, with the loader script at the end of its head when a DSN is set.
 */
export const addSentryLoader = (
  html: string,
  environment: Readonly<Record<string, string | undefined>>
): string => {
  const dsn = environment[SENTRY_ENVIRONMENT_VARIABLE]?.trim()
  if (!dsn) return html
  const tag = `<script src="https://js.sentry-cdn.com/${sentryPublicKey(dsn)}.min.js" crossorigin="anonymous"></script>`
  return html.replace('</head>', `  ${tag}\n  </head>`)
}

const lastSegmentOf = (url: string | undefined): string =>
  (url ?? '').split('?')[0]?.split('/').at(-1) ?? ''

/**
 * Answers page navigations with the given HTML and leaves every file to the static handler, as
 * a single-page fallback does. The production server uses it to serve its index page with the
 * Sentry loader added at start, so the public image never carries anyone's DSN.
 * @param html - The page for every route of the editor.
 * @param serveStatic - The handler for the built files.
 * @returns A handler for the built editor.
 */
export const serveHtmlPagesFrom =
  (html: string, serveStatic: RequestHandler): RequestHandler =>
  (request, response) => {
    const segment = lastSegmentOf(request.url)
    const isNavigation = request.method === 'GET' || request.method === 'HEAD'
    // ponytail: a dot means a file, as for sirv's single-page fallback; a route with a dot in its last segment would get the static handler.
    if (!isNavigation || (segment.includes('.') && segment !== 'index.html')) {
      serveStatic(request, response)
      return
    }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    })
    response.end(request.method === 'HEAD' ? undefined : html)
  }
