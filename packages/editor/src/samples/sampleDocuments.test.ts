import { describe, expect, it } from 'vitest'
import { createSampleDocuments } from './sampleDocuments.ts'

const NODES_OF_EACH_FEATURE: Record<string, string[]> = {
  'Sample: palette': ['frame', 'swatch-0', 'effects-frame', 'effect-shadow'],
  'Sample: PDF print': ['page-1', 'page-2', 'master', 'page-1-blurred', 'page-2-formatted'],
  'Sample: code export': ['code-card', 'code-card-actions'],
  'Sample: shapes': ['path-star', 'path-leaf', 'path-union', 'path-subtract'],
  'Sample: components': ['library-button', 'order-button', 'brand-tag', 'button-grid'],
  'Sample: artboards': ['front-artboard', 'back-artboard', 'card', 'back-card-2'],
  'Sample: comments': ['comment-title-text', 'comment-box'],
  'Sample: scratch': ['note', 'page-background'],
  'Sample: files list': ['files-list-note', 'page-background'],
  'Sample: brand': ['tag'],
  'Sample: themes': ['themes-frame', 'themes-title'],
  'Sample: game overlay': ['overlay-button', 'overlay-canvas', 'overlay-label', 'overlay-title'],
  'Sample: text formatting': ['format-weight', 'format-style', 'format-size', 'format-family'],
  'Sample: view link': [
    'notes-link',
    'art-direction-title',
    'page-background',
    'notes-background',
    'printing-background'
  ]
}

describe('the bundled sample files', () => {
  const documents = createSampleDocuments()

  it('are one file per feature, each with its own id and name', () => {
    expect(new Set(documents.map((entry) => entry.id)).size).toBe(documents.length)
    expect(new Set(documents.map((entry) => entry.name)).size).toBe(documents.length)
  })

  it('lists the palette first', () => {
    expect(documents[0]?.id).toBe('file-3f9a1c2e')
  })

  it.each(Object.entries(NODES_OF_EACH_FEATURE))(
    '%s holds the nodes of its feature',
    (name, ids) => {
      const nodes = documents.find((entry) => entry.name === name)?.nodes ?? {}
      expect(ids.filter((id) => !(id in nodes))).toEqual([])
    }
  )

  it('keeps variations on pages: effects and drawn paths are not on the first page', () => {
    const byName = (name: string) => documents.find((entry) => entry.name === name)
    expect(byName('Sample: palette')?.nodes['effects']?.type).toBe('page')
    expect(byName('Sample: shapes')?.nodes['paths']?.type).toBe('page')
  })
})
