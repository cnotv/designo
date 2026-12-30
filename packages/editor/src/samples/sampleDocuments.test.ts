import { getDesignPages } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createSampleDocuments, SAMPLE_FILE_ID } from './sampleDocuments.ts'

const NODES_OF_EACH_FEATURE: Record<string, string[]> = {
  palette: ['frame', 'swatch-0', 'effects-frame', 'effect-shadow'],
  pdf: ['page-1', 'page-2', 'master', 'page-1-blurred', 'page-2-formatted'],
  code: ['code-card', 'code-card-actions'],
  shapes: ['path-star', 'path-leaf', 'path-union', 'path-subtract'],
  components: ['library-button', 'order-button', 'brand-tag', 'button-grid'],
  artboards: ['front-artboard', 'back-artboard', 'card', 'back-card-2'],
  comments: ['comment-title-text', 'comment-box'],
  scratch: ['note', 'page-background'],
  fileslist: ['files-list-note', 'page-background'],
  brand: ['tag'],
  themes: ['themes-frame', 'themes-title'],
  overlay: ['overlay-button', 'overlay-canvas', 'overlay-label', 'overlay-title'],
  locked: ['locked-panel', 'inside-button', 'free-button', 'title'],
  opacity: ['swatch-10', 'swatch-50', 'swatch-100', 'title'],
  ratio: ['wide-card', 'square', 'title'],
  altdrag: ['card', 'title'],
  flip: ['wedge', 'pair', 'tilted-card', 'title'],
  tabstep: ['card', 'badge', 'lone', 'title'],
  addautolayout: ['one', 'two', 'three', 'title'],
  clipcontent: ['clipped', 'clipped-circle', 'open', 'open-circle', 'title'],
  githubapp: ['app-home', 'app-menu', 'app-cart', 'title'],
  missingfont: ['missing', 'present', 'title'],
  textlines: ['underlined', 'struck', 'upper', 'lower', 'capitalised', 'title'],
  corners: ['one-corner', 'two-corners', 'four-corners', 'title'],
  masks: ['photo', 'circle', 'bar', 'pill', 'title'],
  layoutwrap: ['tags', 'chip-0', 'chip-5', 'title'],
  constraints: ['panel', 'logo', 'button', 'dot', 'bar', 'title'],
  gradientstops: ['banner', 'glow', 'bar', 'title'],
  extrafills: ['card', 'disc', 'title'],
  strokestyle: [
    'inside',
    'centre',
    'outside',
    'dashed',
    'dashed-outside',
    'dashed-circle',
    'title'
  ],
  layergap: ['one', 'two', 'three', 'four', 'title'],
  layerlink: ['first', 'second', 'title'],
  folders: ['steps', 'title'],
  isolate: ['backdrop', 'photo', 'circle', 'title'],
  contrast: ['quiet', 'large', 'clear', 'title'],
  alignto: ['room', 'card-small', 'card-large', 'title'],
  frames: ['frame-banner', 'frame-card', 'frame-card-again', 'title'],
  present: ['slide-one', 'slide-two', 'slide-three', 'title'],
  gaps: ['card', 'photo', 'panel', 'tag'],
  rulers: ['card', 'photo', 'title'],
  search: ['rotated-label', 'plain-label', 'title'],
  states: ['state-default', 'state-disabled', 'state-selected', 'order', 'title'],
  pictures: ['colour-swatch', 'print-swatch', 'export-swatch', 'combine-swatch'],
  grid: ['card-wide', 'card-narrow', 'card-low', 'title'],
  snapping: ['anchor', 'mover', 'tall', 'title'],
  fillopacity: ['circle', 'box', 'title'],
  outline: ['card-back', 'card-middle', 'card-front', 'title'],
  copyas: ['buy-now', 'buy-now-label', 'title'],
  samefill: ['swatch-0', 'swatch-2', 'swatch-4', 'title'],
  style: ['styled', 'plain-small', 'plain-wide', 'title'],
  text: ['format-weight', 'format-style', 'format-size', 'format-family'],
  viewlink: [
    'notes-link',
    'art-direction-title',
    'page-background',
    'notes-background',
    'printing-background'
  ]
}

describe('the bundled sample file', () => {
  const documents = createSampleDocuments()
  const sample = documents[0]

  it('is one file, with the palette id', () => {
    expect(documents).toHaveLength(1)
    expect(sample?.id).toBe(SAMPLE_FILE_ID)
  })

  it('keeps every node under its parent, and every page without one', () => {
    const nodes = Object.values(sample?.nodes ?? {})
    expect(nodes.filter((node) => node.parentId !== null && !sample?.nodes[node.parentId])).toEqual(
      []
    )
    expect(nodes.filter((node) => node.type === 'page' && node.parentId !== null)).toEqual([])
  })

  it.each(Object.entries(NODES_OF_EACH_FEATURE))(
    'the %s feature has its nodes, prefixed',
    (prefix, ids) => {
      const nodes = sample?.nodes ?? {}
      expect(ids.filter((id) => !(`${prefix}-${id}` in nodes))).toEqual([])
    }
  )

  it('keeps variations on pages: effects and drawn paths are not on the first page', () => {
    expect(sample?.nodes['palette-effects']?.type).toBe('page')
    expect(sample?.nodes['shapes-paths']?.type).toBe('page')
    expect(sample?.rootId).toBe('palette-page')
  })

  it('points each masked layer at its prefixed mask', () => {
    expect(sample?.nodes['masks-photo']?.maskedBy).toBe('masks-circle')
    expect(sample?.nodes['masks-circle']?.isMask).toBe(true)
  })

  it('wraps the tags sample onto a second line', () => {
    const first = sample?.nodes['layoutwrap-chip-0']
    const last = sample?.nodes['layoutwrap-chip-5']
    expect(last && first && last.y > first.y).toBe(true)
  })

  it('gives every design page its own order', () => {
    const orders = (sample ? getDesignPages(sample) : []).map((page) => page.order)
    expect(new Set(orders).size).toBe(orders.length)
  })

  it('points the copied brand tag at the brand page of the same file', () => {
    const link = Object.values(sample?.libraries ?? {})[0]
    expect(link?.source).toEqual({ fileId: SAMPLE_FILE_ID, componentId: 'brand-tag' })
  })
})
