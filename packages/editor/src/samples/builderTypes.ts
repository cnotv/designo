import type { DesignNodePatch } from '@designo/core'

/** One layer of a small feature sample, placed on its page. */
export interface SampleLayer {
  id: string
  type: 'rectangle' | 'ellipse' | 'text' | 'frame'
  /** The layer it sits in, which must come earlier in the list; the page when left out. */
  parentId?: string
  properties: DesignNodePatch
}
