import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createDocument } from '@designo/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  listVersions,
  readVersion,
  recordVersion,
  VERSION_INTERVAL_MILLISECONDS
} from './versions.ts'

let dataDirectory: string
const MINUTE = 60_000

beforeEach(async () => {
  dataDirectory = await mkdtemp(path.join(tmpdir(), 'designo-versions-'))
})
afterEach(async () => {
  await rm(dataDirectory, { recursive: true, force: true })
})

const document = (name: string) => createDocument('file-a', name, 'page-a')

describe('versions', () => {
  it('has none for a file that was never recorded', async () => {
    expect(await listVersions(dataDirectory, 'file-a')).toEqual([])
  })

  it('records the first save and lists it with its time and author', async () => {
    await recordVersion(dataDirectory, document('First'), 'you', 1_000)
    expect(await listVersions(dataDirectory, 'file-a')).toEqual([
      { id: '1000-you', savedAt: 1_000, author: 'you' }
    ])
  })

  it('keeps one version for saves by the same author within the interval', async () => {
    await recordVersion(dataDirectory, document('First'), 'you', 1_000)
    await recordVersion(dataDirectory, document('Second'), 'you', 1_000 + MINUTE)
    expect(await listVersions(dataDirectory, 'file-a')).toHaveLength(1)
  })

  it('records again after the interval, or when another author saves', async () => {
    await recordVersion(dataDirectory, document('First'), 'you', 1_000)
    await recordVersion(dataDirectory, document('Agent'), 'agent', 2_000)
    await recordVersion(
      dataDirectory,
      document('Later'),
      'agent',
      2_000 + VERSION_INTERVAL_MILLISECONDS
    )
    const versions = await listVersions(dataDirectory, 'file-a')
    expect(versions.map((version) => version.author)).toEqual(['agent', 'agent', 'you'])
  })

  it('reads a version back as the document it held, and refuses an id it did not give', async () => {
    await recordVersion(dataDirectory, document('First'), 'you', 1_000)
    expect((await readVersion(dataDirectory, 'file-a', '1000-you')).name).toBe('First')
    await expect(readVersion(dataDirectory, 'file-a', '../file-a')).rejects.toThrow()
  })

  it('keeps only the newest fifty', async () => {
    await Array.from({ length: 55 }).reduce<Promise<void>>(
      (previous, _, index) =>
        previous.then(() =>
          recordVersion(
            dataDirectory,
            document(`V${index}`),
            'you',
            1_000 + index * VERSION_INTERVAL_MILLISECONDS
          )
        ),
      Promise.resolve()
    )
    expect(await listVersions(dataDirectory, 'file-a')).toHaveLength(50)
  })
})
