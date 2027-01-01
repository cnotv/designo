import type { DesignDocument } from '@designo/core'
import type { DocumentSummary } from '@designo/storage'
import { ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { createDemoFiles } from './demoFiles.ts'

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
  it('deleting the open file opens the one that is left, and the last one leaves none', () => {
    const { state, demo } = openPalette()
    state.documentSummaries.value
      .filter((file) => file.id !== PALETTE_ID)
      .forEach((file) => demo.remove(file.id))
    const other = demo.create('Other')
    demo.remove(PALETTE_ID)
    expect(state.selectedFileId.value).toBe(other)
    demo.remove(other)
    expect(state.documentSummaries.value).toEqual([])
    expect(state.activeDocument.value).toBeUndefined()
  })

  it('keeps the open file when another one is deleted', () => {
    const { state, demo } = openPalette()
    demo.remove(demo.create('Other'))
    expect(state.selectedFileId.value).toBe(PALETTE_ID)
  })

  it('duplicates a file under a new id without touching the original', () => {
    const { state, demo } = openPalette()
    const copyId = demo.duplicate(PALETTE_ID, 'Palette copy')
    expect(copyId).toBeDefined()
    expect(copyId).not.toBe(PALETTE_ID)
    expect(state.documentSummaries.value.map((file) => file.name)).toContain('Palette copy')
    expect(state.selectedFileId.value).toBe(PALETTE_ID)
    expect(demo.duplicate('file-nope', 'Nothing')).toBeUndefined()
  })

  it('renames a file that is not open and keeps the open one', () => {
    const { state, demo } = openPalette()
    const other = demo.create('Other')
    demo.rename(other, { kind: 'renameDocument', name: 'Resume' })
    expect(state.documentSummaries.value.find((file) => file.id === other)?.name).toBe('Resume')
    expect(state.selectedFileId.value).toBe(PALETTE_ID)
  })
})
