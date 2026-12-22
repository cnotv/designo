import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { createDocument } from '@designo/core'
import { writeDocument } from '@designo/storage'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { handleThumbnailRequest } from './thumbnailsApi.ts'

const DRAWING_MILLISECONDS = 100

const drawFileThumbnail = vi.hoisted(() => vi.fn())
vi.mock('@designo/mcp', () => ({ drawFileThumbnail }))

let dataDirectory: string
let server: Server

beforeEach(async () => {
  // As slow as a renderer, so every request arrives while the first drawing is under way.
  drawFileThumbnail.mockImplementation(async () => {
    await setTimeout(DRAWING_MILLISECONDS)
    return Buffer.from('picture')
  })
  dataDirectory = await mkdtemp(path.join(tmpdir(), 'designo-thumbnails-'))
  await writeDocument(dataDirectory, createDocument('file-1', 'File', 'page-1'))
  server = createServer((_request, response) => {
    void handleThumbnailRequest(dataDirectory, 'file-1', response)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
})

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve))
  await rm(dataDirectory, { recursive: true, force: true })
})

// A view link's picture needs no session, so a burst of requests must not queue a renderer each.
it('draws a file once however many ask for it at the same time', async () => {
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  const answers = await Promise.all(
    Array.from({ length: 8 }, async () => (await fetch(`http://127.0.0.1:${port}`)).text())
  )
  expect(new Set(answers)).toEqual(new Set(['picture']))
  expect(drawFileThumbnail).toHaveBeenCalledTimes(1)
})
