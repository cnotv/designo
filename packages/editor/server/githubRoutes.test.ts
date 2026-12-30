import { accountDirectory, createAccountStore } from '@designo/auth'
import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { writeDocument } from '@designo/storage'
import { z } from 'zod'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import {
  createBrowser,
  obtainAgentTokens,
  startOAuthServer,
  startServerWithoutSignIn,
  type OAuthServer
} from './oauthTestSupport.ts'

let app: OAuthServer

beforeEach(async () => {
  app = await startOAuthServer()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await app.close()
})

const signedIn = async () => {
  const browser = createBrowser(app.origin)
  await browser.signInAs('admin')
  return browser
}

const sendJson = (
  browser: ReturnType<typeof createBrowser>,
  route: string,
  method: string,
  body?: unknown
) =>
  browser.send(`${app.origin}${route}`, {
    method,
    headers: { Origin: app.origin, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })

const withOneFrame = (document: DesignDocument): DesignDocument => {
  const result = applyOperations(document, [
    {
      kind: 'create',
      id: 'home',
      type: 'frame',
      parentId: document.rootId,
      properties: { name: 'Home', width: 390, height: 800 }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}

describe('/api/github-token', () => {
  it('refuses a visitor who is not signed in', async () => {
    expect((await fetch(`${app.origin}/api/github-token`)).status).toBe(401)
  })

  it('saves a token, says it has one without ever returning it, and forgets it', async () => {
    const browser = await signedIn()
    expect(await (await browser.send(`${app.origin}/api/github-token`)).json()).toEqual({
      hasToken: false
    })
    const saved = await sendJson(browser, '/api/github-token', 'PUT', { token: 'ghp_secret_value' })
    expect(saved.status).toBe(200)
    expect(JSON.stringify(await saved.json())).not.toContain('ghp_secret_value')
    expect(await (await browser.send(`${app.origin}/api/github-token`)).json()).toEqual({
      hasToken: true
    })
    await sendJson(browser, '/api/github-token', 'DELETE')
    expect(await (await browser.send(`${app.origin}/api/github-token`)).json()).toEqual({
      hasToken: false
    })
  })

  it('refuses a request from another site', async () => {
    const browser = await signedIn()
    const response = await browser.send(`${app.origin}/api/github-token`, {
      method: 'PUT',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'ghp_x' })
    })
    expect(response.status).toBe(403)
  })
})

describe('POST /api/files/<file>/app', () => {
  const makeFile = async (): Promise<void> => {
    const account = (await createAccountStore(app.dataDirectory).list()).at(0)
    if (!account) throw new Error('no account')
    await writeDocument(
      accountDirectory(app.dataDirectory, account.id),
      withOneFrame(createDocument('file-1', 'Shop', 'page'))
    )
  }

  it('says to add a token first when the account has none', async () => {
    const browser = await signedIn()
    await makeFile()
    const response = await sendJson(browser, '/api/files/file-1/app', 'POST', {
      framework: 'vue',
      repositoryName: 'shop',
      isPrivate: true
    })
    expect(response.status).toBe(409)
    expect(JSON.stringify(await response.json())).toContain('GitHub token')
  })

  it("refuses a file that is not the account's", async () => {
    const browser = await signedIn()
    const response = await sendJson(browser, '/api/files/nope/app', 'POST', {
      framework: 'vue',
      repositoryName: 'shop',
      isPrivate: true
    })
    expect(response.status).toBe(404)
  })

  it('creates the repository with the account token and answers where it is', async () => {
    const browser = await signedIn()
    await makeFile()
    await sendJson(browser, '/api/github-token', 'PUT', { token: 'ghp_secret_value' })
    const realFetch = globalThis.fetch
    const githubCalls: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (!url.startsWith('https://api.github.com')) return realFetch(input, init)
      const { pathname } = new URL(url)
      githubCalls.push(`${init?.method ?? 'GET'} ${pathname}`)
      const authorization = new Headers(init?.headers).get('authorization')
      expect(authorization).toBe('Bearer ghp_secret_value')
      const answers: Record<string, unknown> = {
        '/user': { login: 'ada' },
        '/user/repos': { default_branch: 'main' },
        '/repos/ada/shop/git/ref/heads/main': { object: { sha: 's' } }
      }
      return new Response(JSON.stringify(answers[pathname] ?? { sha: 'x' }), { status: 200 })
    })
    const response = await sendJson(browser, '/api/files/file-1/app', 'POST', {
      framework: 'js',
      repositoryName: 'shop',
      isPrivate: true
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      repositoryUrl: 'https://github.com/ada/shop',
      pagesUrl: 'https://ada.github.io/shop/'
    })
    expect(githubCalls.at(1)).toBe('POST /user/repos')
  })
})

const contentSchema = z.array(z.object({ text: z.string() }))
const createdFileSchema = z.object({ fileId: z.string(), pageId: z.string() })

describe('create_github_app over /mcp', () => {
  it('uses the account token, and says where to add one when there is none', async () => {
    const browser = createBrowser(app.origin)
    const { accessToken } = await obtainAgentTokens(app, 'admin', browser)
    const client = new Client({ name: 'test-agent', version: '0.0.0' })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${app.origin}/mcp`), {
        requestInit: { headers: { Authorization: `Bearer ${accessToken}` } }
      })
    )
    const created = await client.callTool({
      name: 'create_file',
      arguments: { name: 'Shop' }
    })
    const { fileId, pageId } = createdFileSchema.parse(
      JSON.parse(contentSchema.parse(created.content)[0]?.text ?? '')
    )
    await client.callTool({
      name: 'apply_ops',
      arguments: {
        fileId,
        operations: [
          {
            kind: 'create',
            id: 'home',
            type: 'frame',
            parentId: pageId,
            properties: { name: 'Home', width: 390, height: 800 }
          }
        ]
      }
    })
    const result = await client.callTool({
      name: 'create_github_app',
      arguments: {
        fileId,
        framework: 'vue',
        destination: { kind: 'github', repositoryName: 'shop', isPrivate: true }
      }
    })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('GitHub token in Designo Settings')
  })
})

describe('a local server with no sign-in', () => {
  it('keeps one token for the one person and publishes from the data folder', async () => {
    const local = await startServerWithoutSignIn()
    try {
      const send = (route: string, method: string, body?: unknown) =>
        fetch(`${local.origin}${route}`, {
          method,
          headers: { Origin: local.origin, 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body)
        })
      expect(await (await send('/api/github-token', 'GET')).json()).toEqual({ hasToken: false })
      expect((await send('/api/github-token', 'PUT', { token: 'ghp_local' })).status).toBe(200)
      expect(await (await send('/api/github-token', 'GET')).json()).toEqual({ hasToken: true })
      await writeDocument(
        local.dataDirectory,
        withOneFrame(createDocument('file-1', 'Shop', 'page'))
      )
      const realFetch = globalThis.fetch
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input)
        if (!url.startsWith('https://api.github.com')) return realFetch(input, init)
        const { pathname } = new URL(url)
        const answers: Record<string, unknown> = {
          '/user': { login: 'ada' },
          '/user/repos': { default_branch: 'main' },
          '/repos/ada/shop/git/ref/heads/main': { object: { sha: 's' } }
        }
        return new Response(JSON.stringify(answers[pathname] ?? { sha: 'x' }))
      })
      const response = await send('/api/files/file-1/app', 'POST', {
        framework: 'react',
        repositoryName: 'shop',
        isPrivate: false
      })
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ repositoryUrl: 'https://github.com/ada/shop' })
    } finally {
      await local.close()
    }
  })
})
