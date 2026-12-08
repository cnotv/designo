import type { DesignOperation } from '@designo/core'

/**
 * Builds a soft panel behind a page's content, so a sample page shows on a coloured ground. Create it first: everything made after it paints on top.
 * @param pageId - The page the panel goes on.
 * @param color - The panel's fill.
 * @returns The create operation; its id is the page id and `-background`.
 */
export const createBackgroundOperation = (pageId: string, color: string): DesignOperation => ({
  kind: 'create',
  id: `${pageId}-background`,
  type: 'frame',
  parentId: pageId,
  properties: {
    name: 'Background',
    x: 0,
    y: 0,
    width: 640,
    height: 260,
    fill: color,
    cornerRadius: 16
  }
})
