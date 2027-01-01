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
  pagenav: ['cover-card', 'poster-card', 'back-card'],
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

// A file opens on all its pages in one column, so each stays short enough to scroll through.
const MOST_PAGES_IN_A_FILE = 12

describe('the bundled sample files', () => {
  const documents = createSampleDocuments()
  const fileOf = (nodeId: string) => documents.find((document) => nodeId in document.nodes)
  const nodeOf = (nodeId: string) => fileOf(nodeId)?.nodes[nodeId]

  it('have their own ids and names, the first with the palette id', () => {
    expect(documents[0]?.id).toBe(SAMPLE_FILE_ID)
    expect(new Set(documents.map((document) => document.id)).size).toBe(documents.length)
    expect(new Set(documents.map((document) => document.name)).size).toBe(documents.length)
  })

  it.each(documents.map((document) => [document.name, document] as const))(
    '%s is short, and keeps every node under its parent',
    (_name, document) => {
      const nodes = Object.values(document.nodes)
      const pages = nodes.filter((node) => node.type === 'page')
      expect(pages.length).toBeLessThanOrEqual(MOST_PAGES_IN_A_FILE)
      expect(pages.filter((page) => page.parentId !== null)).toEqual([])
      expect(
        nodes.filter((node) => node.parentId !== null && !document.nodes[node.parentId])
      ).toEqual([])
      const orders = getDesignPages(document).map((page) => page.order)
      expect(new Set(orders).size).toBe(orders.length)
    }
  )

  it.each(Object.entries(NODES_OF_EACH_FEATURE))(
    'the %s feature has its nodes in one file, prefixed',
    (prefix, ids) => {
      const nodes = fileOf(`${prefix}-${ids[0]}`)?.nodes ?? {}
      expect(ids.filter((id) => !(`${prefix}-${id}` in nodes))).toEqual([])
    }
  )

  it('keeps variations on pages: effects and drawn paths are not on the first page', () => {
    expect(nodeOf('palette-effects')?.type).toBe('page')
    expect(nodeOf('shapes-paths')?.type).toBe('page')
    expect(documents[0]?.rootId).toBe('palette-page')
  })

  it('points each masked layer at its prefixed mask', () => {
    expect(nodeOf('masks-photo')?.maskedBy).toBe('masks-circle')
    expect(nodeOf('masks-circle')?.isMask).toBe(true)
  })

  it('wraps the tags sample onto a second line', () => {
    const first = nodeOf('layoutwrap-chip-0')
    const last = nodeOf('layoutwrap-chip-5')
    expect(last && first && last.y > first.y).toBe(true)
  })

  it('points the copied brand tag at the brand page of the same file', () => {
    const file = fileOf('brand-tag')
    const link = Object.values(file?.libraries ?? {})[0]
    expect(link?.source).toEqual({ fileId: file?.id, componentId: 'brand-tag' })
  })
})
