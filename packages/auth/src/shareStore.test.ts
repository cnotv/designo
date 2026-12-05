import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createShareStore } from './shareStore.ts'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'designo-shares-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('share store', () => {
  it('shares nothing until asked', async () => {
    expect(await createShareStore(directory).findByFile('account', 'file-1')).toBeUndefined()
  })

  it('gives one unguessable link per file, kept across restarts', async () => {
    const writer = createShareStore(directory)
    const [first, again] = await Promise.all([
      writer.enable('account', 'file-1'),
      writer.enable('account', 'file-2')
    ])
    const store = createShareStore(directory)
    expect(first.token.length).toBeGreaterThanOrEqual(43)
    expect(again.token).not.toBe(first.token)
    expect((await store.enable('account', 'file-1')).token).toBe(first.token)
    expect(await store.findByToken(first.token)).toEqual(first)
    expect((await stat(path.join(directory, 'shares.json'))).mode & 0o777).toBe(0o600)
  })

  it('ends a link for good when sharing is switched off', async () => {
    const store = createShareStore(directory)
    const { token } = await store.enable('account', 'file-1')
    await store.disable('account', 'file-1')
    expect(await store.findByToken(token)).toBeUndefined()
    expect((await store.enable('account', 'file-1')).token).not.toBe(token)
  })
})
