import { createServer, type Server } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { applyOperations, createDocument } from '@designo/core'
import { createSyncHub, SYNC_ROUTE, type SyncHub } from '@designo/sync/server'
import { readDocument, writeDocument } from '@designo/storage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useLiveFile } from './useLiveFile.ts'

let dataDirectory: string
let hub: SyncHub
let server: Server
let stopScope: (() => void) | undefined
let sockets: WebSocket[] = []

// Upgraded sockets are no longer the HTTP server's, so the test keeps them to drop the connection.
const NativeWebSocket = globalThis.WebSocket
// A function and not an arrow, because the provider calls it with `new`.
function recordingWebSocket(url: string | URL, protocols?: string | string[]): WebSocket {
  const socket = new NativeWebSocket(url, protocols)
  sockets = [...sockets, socket]
  return socket
}

beforeEach(async () => {
  dataDirectory = await mkdtemp(path.join(tmpdir(), 'designo-live-'))
  const created = applyOperations(createDocument('doc', 'Doc', 'page'), [
    { kind: 'create', id: 'box', type: 'rectangle', parentId: 'page', properties: {} }
  ])
  if (!created.ok) throw new Error(created.error)
  await writeDocument(dataDirectory, created.document)
  hub = createSyncHub({
    timings: { pollMilliseconds: 20, saveDelayMilliseconds: 5, presenceDelayMilliseconds: 5 }
  })
  server = createServer()
  server.on('upgrade', (request, socket, head) => {
    hub.handleUpgrade(request, socket, head, {
      dataDirectory,
      fileId: (request.url ?? '').slice(SYNC_ROUTE.length + 1)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  vi.stubGlobal(
    'WebSocket',
    Object.assign(recordingWebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
  )
  vi.stubGlobal('window', { location: { protocol: 'http:', host: `127.0.0.1:${port}` } })
})

afterEach(async () => {
  stopScope?.()
  stopScope = undefined
  sockets = []
  vi.unstubAllGlobals()
  await hub.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await rm(dataDirectory, { recursive: true, force: true })
})

describe('useLiveFile', () => {
  it('does not bring back a node deleted while the connection was down', async () => {
    const scope = effectScope()
    stopScope = () => scope.stop()
    const live = scope.run(() => useLiveFile(ref('doc'), ref(true), () => undefined))!
    await vi.waitFor(() => expect(live.current()?.nodes.box).toBeDefined())
    sockets.forEach((socket) => socket.close())
    await vi.waitFor(() => expect(live.isLive.value).toBe(false))
    // The room closes with its last connection, so the delete goes straight to the file.
    await vi.waitFor(async () => {
      await hub.applyOperations(dataDirectory, 'doc', [{ kind: 'delete', id: 'box' }], () => 'x')
    })
    await vi.waitFor(() => expect(live.isLive.value).toBe(true), { timeout: 5000 })
    expect(live.current()?.nodes.box).toBeUndefined()
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect((await readDocument(dataDirectory, 'doc')).nodes.box).toBeUndefined()
  })
})
