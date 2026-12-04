import { mkdtemp, rm } from 'node:fs/promises'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { applyOperations, createDocument } from '@designo/core'
import { writeDocument } from '@designo/storage'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createProductionServer } from './createProductionServer.ts'

const folder = { path: '' }
const running: { server?: Server; url: string } = { url: '' }

beforeAll(async () => {
  folder.path = await mkdtemp(path.join(tmpdir(), 'designo-libraries-api-'))
  const built = applyOperations(createDocument('brand', 'Brand', 'page'), [
    { kind: 'create', id: 'badge', type: 'frame', parentId: 'page' },
    { kind: 'update', id: 'badge', patch: { isComponent: true } }
  ])
  if (!built.ok) throw new Error(built.error)
  await writeDocument(folder.path, built.document)
  const server = createProductionServer({
    dataDirectory: folder.path,
    serveStatic: (_request, response) => response.end()
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  running.server = server
  running.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/files/libraries`
})

afterAll(async () => {
  await new Promise((resolve) => running.server?.close(resolve))
  await rm(folder.path, { recursive: true, force: true })
})

const post = (route: string, body: unknown, type = 'application/json') =>
  fetch(`${running.url}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': type },
    body: JSON.stringify(body)
  })

describe('the libraries routes', () => {
  it('lists, reads and checks a component', async () => {
    expect(await (await fetch(running.url)).json()).toMatchObject([{ fileId: 'brand' }])
    const read = await post('component', { fileId: 'brand', componentId: 'badge' })
    const component = await read.json()
    const links = { [component.componentId]: component.link }
    expect(await (await post('status', { links })).json()).toMatchObject([{ state: 'current' }])
  })

  it('refuses what is not there, not valid or not JSON', async () => {
    expect((await post('component', { fileId: 'brand', componentId: 'no' })).status).toBe(404)
    expect((await post('component', { fileId: '../x', componentId: 'no' })).status).toBe(400)
    expect((await post('component', {}, 'text/plain')).status).toBe(415)
  })
})
