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
  'file-2c9e7b64',
  'file-f40d9c57',
  'file-8b41d07a',
  'file-c52e96f4',
  'file-a7d4e2b9',
  'file-7b2e4d19'
]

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

describe('demo files', () => {
  it('offers the brand file as a library, with an update for the components copy', async () => {
    const { state, demo } = startDemo()
    demo.select('file-b6f2c801')
    const links = state.activeDocument.value?.libraries ?? {}
    expect((await demo.libraries.statuses(links)).map(({ state }) => state)).toEqual(['update'])
    demo.remove('file-a7d4e2b9')
    expect((await demo.libraries.statuses(links)).map(({ state }) => state)).toEqual(['missing'])
  })

  it('lists the sample files and opens the first', () => {
    const { state } = startDemo()
    expect(state.documentSummaries.value).toHaveLength(11)
    expect(state.selectedFileId.value).toBe('file-3f9a1c2e')
  })

  it('deleting the open file opens the one that is left, and the last one leaves none', () => {
    const { state, demo } = startDemo()
    demo.remove('file-3f9a1c2e')
    expect(state.selectedFileId.value).toBe('file-5d0b8e13')
    SAMPLE_IDS.forEach((fileId) => demo.remove(fileId))
    expect(state.documentSummaries.value).toEqual([])
    expect(state.activeDocument.value).toBeUndefined()
  })

  it('keeps the open file when another one is deleted', () => {
    const { state, demo } = startDemo()
    demo.remove('file-c52e96f4')
    expect(state.selectedFileId.value).toBe('file-3f9a1c2e')
  })

  it('creates an empty file at the end of the list and opens it', () => {
    const { state, demo } = startDemo()
    demo.create()
    expect(state.documentSummaries.value).toHaveLength(12)
    expect(state.documentSummaries.value.at(-1)).toMatchObject({ name: 'Untitled', nodeCount: 1 })
    expect(state.activeDocument.value?.name).toBe('Untitled')
    expect(state.selectedFileId.value).toBe(state.activeDocument.value?.id)
  })

  it('renames a file that is not open and keeps the open one', () => {
    const { state, demo } = startDemo()
    demo.rename('file-8b41d07a', { kind: 'renameDocument', name: 'Resume' })
    expect(state.documentSummaries.value.find((file) => file.id === 'file-8b41d07a')?.name).toBe(
      'Resume'
    )
    expect(state.selectedFileId.value).toBe('file-3f9a1c2e')
  })
})
