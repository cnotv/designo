import type { DesignDocument } from '@designo/core'
import type { DocumentSummary } from '@designo/storage'
import { ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { createDemoFiles } from './demoFiles.ts'

const SAMPLE_IDS = [
  'file-5d0b8e13',
  'file-a1c47f60',
  'file-e83b5a29',
  'file-b6f2c801',
  'file-9c3e5a71',
  'file-2c9e7b64',
  'file-f40d9c57',
  'file-8b41d07a',
  'file-c52e96f4',
  'file-a7d4e2b9',
  'file-5e81d3a4',
  'file-7b2e4d19'
]
const PALETTE_ID = 'file-3f9a1c2e'

const startDemo = () => {
  const state = {
    documentSummaries: ref<DocumentSummary[]>([]),
    selectedFileId: ref<string>(),
    activeDocument: ref<DesignDocument>()
  }
  const demo = createDemoFiles(state)
  demo.start()
  return { state, demo }
}

const openPalette = () => {
  const started = startDemo()
  started.demo.select(PALETTE_ID)
  return started
}

describe('demo files', () => {
  it('offers the brand file as a library, with an update for the components copy', async () => {
    const { state, demo } = startDemo()
    demo.select('file-b6f2c801')
    const links = state.activeDocument.value?.libraries ?? {}
    expect((await demo.libraries.statuses(links)).map(({ state }) => state)).toEqual(['update'])
    demo.remove('file-a7d4e2b9')
    expect((await demo.libraries.statuses(links)).map(({ state }) => state)).toEqual(['missing'])
  })

  it('lists the sample files with none open, and closes one keeping its edits', () => {
    const { state, demo } = startDemo()
    expect(state.documentSummaries.value).toHaveLength(13)
    expect(state.activeDocument.value).toBeUndefined()
    demo.select(PALETTE_ID)
    const edited = state.activeDocument.value
    if (!edited) throw new Error('The palette did not open')
    state.activeDocument.value = { ...edited, name: 'Edited' }
    demo.close()
    expect(state.activeDocument.value).toBeUndefined()
    expect(state.documentSummaries.value.find((file) => file.id === PALETTE_ID)?.name).toBe(
      'Edited'
    )
  })

  it('deleting the open file opens the one that is left, and the last one leaves none', () => {
    const { state, demo } = openPalette()
    demo.remove(PALETTE_ID)
    expect(state.selectedFileId.value).toBe('file-5d0b8e13')
    SAMPLE_IDS.forEach((fileId) => demo.remove(fileId))
    expect(state.documentSummaries.value).toEqual([])
    expect(state.activeDocument.value).toBeUndefined()
  })

  it('keeps the open file when another one is deleted', () => {
    const { state, demo } = openPalette()
    demo.remove('file-c52e96f4')
    expect(state.selectedFileId.value).toBe(PALETTE_ID)
  })

  it('creates an empty file at the end of the list, leaving it to the address to open', () => {
    const { state, demo } = startDemo()
    const fileId = demo.create()
    expect(state.documentSummaries.value).toHaveLength(14)
    expect(state.documentSummaries.value.at(-1)).toMatchObject({ name: 'Untitled', nodeCount: 1 })
    expect(state.selectedFileId.value).toBeUndefined()
    demo.select(fileId)
    expect(state.activeDocument.value?.name).toBe('Untitled')
  })

  it('renames a file that is not open and keeps the open one', () => {
    const { state, demo } = openPalette()
    demo.rename('file-8b41d07a', { kind: 'renameDocument', name: 'Resume' })
    expect(state.documentSummaries.value.find((file) => file.id === 'file-8b41d07a')?.name).toBe(
      'Resume'
    )
    expect(state.selectedFileId.value).toBe(PALETTE_ID)
  })
})
