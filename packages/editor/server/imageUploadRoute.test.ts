import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { accountDirectory, createAccountStore, type Account } from '@designo/auth'
import { createDocument } from '@designo/core'
import { MAX_ASSET_BYTES, readAsset, writeDocument } from '@designo/storage'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { obtainAgentTokens, startOAuthServer, type OAuthServer } from './oauthTestSupport.ts'

const FIVE_MINUTES = 5 * 60 * 1000

let app: OAuthServer

beforeEach(async () => {
  app = await startOAuthServer()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await app.close()
})

// The header of a 400 by 200 PNG: enough for the store to know it and read its size.
const pngHeader = (): Uint8Array<ArrayBuffer> => {
  const data = new Uint8Array(24)
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const view = new DataView(data.buffer)
  view.setUint32(16, 400)
  view.setUint32(20, 200)
  return data
}

const connectAgent = async (identity: string): Promise<Client> => {
  const { accessToken } = await obtainAgentTokens(app, identity)
  const client = new Client({ name: 'test-agent', version: '0.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${app.origin}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${accessToken}` } }
    })
  )
  return client
}

const callTool = async (client: Client, name: string, input: Record<string, unknown> = {}) => {
  const result = z
    .object({
      isError: z.boolean().optional(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() }))
    })
    .parse(await client.callTool({ name, arguments: input }))
  return { isError: result.isError ?? false, text: result.content[0]?.text ?? '' }
}

const uploadSchema = z.object({ command: z.string(), expiresInSeconds: z.number() })

/** Asks for an upload and reads the address and the token out of the command, as a shell would. */
const askForUpload = async (client: Client): Promise<{ url: string; token: string }> => {
  const { command } = uploadSchema.parse(
    JSON.parse((await callTool(client, 'create_image_upload')).text)
  )
  const [, token = ''] = /"Authorization: Bearer ([\w-]+)"/.exec(command) ?? []
  const [, url = ''] = /"(http[^"]+)"$/.exec(command) ?? []
  return { url, token }
}

const send = (
  { url, token }: { url: string; token?: string },
  body: BodyInit,
  init: RequestInit = {}
): Promise<Response> =>
  fetch(url, {
    method: 'PUT',
    headers: token === undefined ? {} : { Authorization: `Bearer ${token}` },
    body,
    ...init
  })

const accountOf = async (email: string): Promise<Account> => {
  const [account] = await createAccountStore(app.dataDirectory).findByEmail(email)
  if (!account) throw new Error(`No account for ${email}`)
  return account
}

const folderOf = async (email: string): Promise<string> =>
  accountDirectory(app.dataDirectory, (await accountOf(email)).id)

const storedPictures = async (folder: string): Promise<string[]> =>
  readdir(path.join(folder, 'assets')).catch(() => [])

const answerSchema = z.object({ assetId: z.string() })

describe('uploading a local picture', () => {
  it('stores the picture and add_image places it by its assetId', async () => {
    const client = await connectAgent('admin')
    const answer = await send(await askForUpload(client), pngHeader())
    expect(answer.status).toBe(200)
    const { assetId } = answerSchema.parse(await answer.json())
    const folder = await folderOf('admin@example.com')
    expect((await readAsset(folder, assetId)).mimeType).toBe('image/png')
    const document = createDocument('file-1', 'Landing', 'page-1')
    await writeDocument(folder, document)
    const placed = await callTool(client, 'add_image', {
      fileId: 'file-1',
      parentId: 'page-1',
      assetId
    })
    expect(placed.isError).toBe(false)
    expect(JSON.parse(placed.text)).toMatchObject({ assetId, width: 400, height: 200 })
  })

  it('offers a command that keeps the token out of the address', async () => {
    const client = await connectAgent('admin')
    const { text } = await callTool(client, 'create_image_upload')
    const { command, expiresInSeconds } = uploadSchema.parse(JSON.parse(text))
    expect(command.startsWith('curl ')).toBe(true)
    expect(expiresInSeconds).toBe(300)
    const { url, token } = await askForUpload(client)
    expect(new URL(url).origin).toBe(app.origin)
    expect(url).not.toContain(token)
  })

  it('points an agent whose path is not on the server at the tool', async () => {
    const client = await connectAgent('admin')
    const answer = await callTool(client, 'add_image', {
      fileId: 'file-1',
      parentId: 'page-1',
      path: '/Users/someone/photo.webp'
    })
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('create_image_upload')
  })
})

describe('what an upload token refuses', () => {
  it('refuses a token that has been used', async () => {
    const upload = await askForUpload(await connectAgent('admin'))
    expect((await send(upload, pngHeader())).status).toBe(200)
    expect((await send(upload, pngHeader())).status).toBe(401)
  })

  it('lets one of two uploads racing with the same token through', async () => {
    const upload = await askForUpload(await connectAgent('admin'))
    const answers = await Promise.all([send(upload, pngHeader()), send(upload, pngHeader())])
    expect(answers.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 401])
  })

  it('refuses a token after five minutes', async () => {
    const upload = await askForUpload(await connectAgent('admin'))
    app.time.now += FIVE_MINUTES
    expect((await send(upload, pngHeader())).status).toBe(401)
    expect(await storedPictures(await folderOf('admin@example.com'))).toEqual([])
  })

  it('refuses an unknown token, no token, and an MCP access token', async () => {
    const { url } = await askForUpload(await connectAgent('admin'))
    const { accessToken } = await obtainAgentTokens(app, 'admin')
    const answers = await Promise.all([
      send({ url, token: 'x'.repeat(43) }, pngHeader()),
      send({ url }, pngHeader()),
      send({ url, token: accessToken }, pngHeader())
    ])
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401])
    expect(await storedPictures(app.dataDirectory)).toEqual([])
    expect(await storedPictures(await folderOf('admin@example.com'))).toEqual([])
  })

  it('refuses an account blocked after it asked', async () => {
    const upload = await askForUpload(await connectAgent('friend'))
    const { id } = await accountOf('friend@team.example.com')
    await createAccountStore(app.dataDirectory).setStatus(id, 'blocked')
    expect((await send(upload, pngHeader())).status).toBe(401)
    expect(await storedPictures(await folderOf('friend@team.example.com'))).toEqual([])
  })

  it('grants nothing on the MCP endpoint or the files API', async () => {
    const { token } = await askForUpload(await connectAgent('admin'))
    const headers = { Authorization: `Bearer ${token}` }
    const mcp = await fetch(`${app.origin}/mcp`, { method: 'POST', headers, body: '{}' })
    const files = await fetch(`${app.origin}/api/files`, { headers })
    expect([mcp.status, files.status]).toEqual([401, 401])
  })

  it('takes PUT only, and leaves the token unspent by another method', async () => {
    const upload = await askForUpload(await connectAgent('admin'))
    const answer = await send(upload, pngHeader(), { method: 'POST' })
    expect(answer.status).toBe(405)
    expect(answer.headers.get('allow')).toBe('PUT')
    expect((await send(upload, pngHeader())).status).toBe(200)
  })
})

describe('what an upload stores', () => {
  it('keeps it in the folder of the account that asked and in no other', async () => {
    const admin = await connectAgent('admin')
    const friend = await connectAgent('friend')
    await askForUpload(admin)
    expect((await send(await askForUpload(friend), pngHeader())).status).toBe(200)
    expect(await storedPictures(await folderOf('friend@team.example.com'))).toHaveLength(1)
    expect(await storedPictures(await folderOf('admin@example.com'))).toEqual([])
    expect(await storedPictures(app.dataDirectory)).toEqual([])
  })

  it('refuses a body over the size cap, announced or streamed', async () => {
    const client = await connectAgent('admin')
    const tooLarge = new Uint8Array(MAX_ASSET_BYTES + 1)
    tooLarge.set(pngHeader())
    const announced = await send(await askForUpload(client), tooLarge)
    expect(announced.status).toBe(413)
    const init: RequestInit & { duplex: 'half' } = { duplex: 'half' }
    const streamed = await send(await askForUpload(client), new Blob([tooLarge]).stream(), init)
    expect(streamed.status).toBe(413)
    expect(await storedPictures(await folderOf('admin@example.com'))).toEqual([])
  })

  it('refuses a file that is not a picture, whatever it claims', async () => {
    const client = await connectAgent('admin')
    const files = ['<svg onload="alert(1)">', '', pngHeader().subarray(0, 12)]
    const statuses = await files.reduce<Promise<number[]>>(async (previous, file) => {
      const earlier = await previous
      const { url, token } = await askForUpload(client)
      const answer = await send({ url, token }, file, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' }
      })
      return [...earlier, answer.status]
    }, Promise.resolve([]))
    expect(statuses).toEqual([400, 400, 400])
    expect(await storedPictures(await folderOf('admin@example.com'))).toEqual([])
  })

  it('never writes the token to the log', async () => {
    const written = (['log', 'warn', 'error'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => undefined)
    )
    const upload = await askForUpload(await connectAgent('admin'))
    await send(upload, 'not a picture')
    await send(upload, pngHeader())
    expect(JSON.stringify(written.map((spy) => spy.mock.calls))).not.toContain(upload.token)
  })
})
