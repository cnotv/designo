import type { DesignNodePatch } from '@designo/core'

/** One layer of a small feature sample, placed on its page. */
export interface SampleLayer {
  id: string
  type: 'rectangle' | 'ellipse' | 'text'
  properties: DesignNodePatch
}
