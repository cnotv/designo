import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readAsset, writeAsset } from './assets.ts'
import { listFontFiles, writeFontFile } from './fonts.ts'
import { fetchLibraryComponent, getLibraryStatuses, listLibraryFiles } from './libraries.ts'
import { deleteDocument, writeDocument } from './store.ts'
import type { LibraryAccess } from './types.ts'

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

const folders = { own: '', other: '', picture: '', usedFont: '' }

// A TrueType signature followed by the family name, which the test reads in place of a real table.
const fontNamed = (family: string): Uint8Array =>
  Uint8Array.from([0, 1, 0, 0, ...new TextEncoder().encode(family)])
const readFontFamily = (bytes: Uint8Array): string => new TextDecoder().decode(bytes.slice(4))

const save = async (
  directory: string,
  fileId: string,
  operations: readonly DesignOperation[]
): Promise<void> => {
  const result = applyOperations(createDocument(fileId, fileId, `${fileId}-page`), operations)
  if (!result.ok) throw new Error(result.error)
  await writeDocument(directory, result.document)
}

const componentOperations = (pageId: string): DesignOperation[] => [
  {
    kind: 'create',
    id: 'card',
    type: 'frame',
    parentId: pageId
  },
  {
    kind: 'create',
    id: 'photo',
    type: 'image',
    parentId: 'card',
    properties: { imageAsset: folders.picture }
  },
  { kind: 'update', id: 'card', patch: { isComponent: true } }
]

const access = (): LibraryAccess => ({
  dataDirectory: folders.own,
  readFontFamily,
  listOwners: async () => [{ accountId: 'ada', name: 'Ada', directory: folders.other }]
})

const shared = { accountId: 'ada', fileId: 'shared', componentId: 'card' }
const closed = { accountId: 'ada', fileId: 'closed', componentId: 'card' }

beforeAll(async () => {
  folders.own = await mkdtemp(path.join(tmpdir(), 'designo-own-'))
  folders.other = await mkdtemp(path.join(tmpdir(), 'designo-other-'))
  folders.picture = await writeAsset(folders.other, PNG)
  folders.usedFont = await writeFontFile(folders.other, fontNamed('Brand Sans'))
  await writeFontFile(folders.other, fontNamed('Secret Serif'))
  await save(folders.other, 'shared', [
    ...componentOperations('shared-page'),
    {
      kind: 'create',
      id: 'caption',
      type: 'text',
      parentId: 'card',
      properties: { fontFamily: '"Brand Sans", sans-serif' }
    },
    { kind: 'setSharedLibrary', shared: true }
  ])
  await save(folders.other, 'closed', componentOperations('closed-page'))
})

afterAll(async () => {
  await rm(folders.own, { recursive: true, force: true })
  await rm(folders.other, { recursive: true, force: true })
})

describe('libraries across accounts', () => {
  it('lists only the files another account shares', async () => {
    expect((await listLibraryFiles(access())).map((file) => file.fileId)).toEqual(['shared'])
  })

  it('refuses a component of a file that is not shared', async () => {
    await expect(fetchLibraryComponent(access(), closed)).rejects.toThrow(/not available/)
  })

  it('refuses an account it was not given', async () => {
    await expect(fetchLibraryComponent({ dataDirectory: folders.own }, shared)).rejects.toThrow(
      /not available/
    )
  })

  it('brings only the fonts the component names', async () => {
    await fetchLibraryComponent(access(), shared)
    expect(await listFontFiles(folders.own)).toEqual([folders.usedFont])
  })

  it('brings the pictures along and reports a source that is deleted', async () => {
    const component = await fetchLibraryComponent(access(), shared)
    expect((await readAsset(folders.own, folders.picture)).mimeType).toBe('image/png')
    const links = { [component.componentId]: component.link }
    expect((await getLibraryStatuses(access(), links))[0]?.state).toBe('current')
    await deleteDocument(folders.other, 'shared')
    expect((await getLibraryStatuses(access(), links))[0]?.state).toBe('missing')
  })
})
