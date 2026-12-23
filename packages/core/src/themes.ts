import { resolveStyles } from './styles.ts'
import { syncInstances } from './components.ts'
import { getDesignPages } from './document.ts'
import type { DesignDocument, Theme } from './types.ts'

/**
 * Shows every design page in one theme, for a render, an export or a view link. The stored
 * document is not changed.
 * @param document - The document as stored.
 * @param theme - The theme to draw.
 * @returns The document with every bound colour resolved for the theme.
 */
export const withTheme = (document: DesignDocument, theme: Theme): DesignDocument => {
  const pages = getDesignPages(document).map((page) => {
    const { theme: _stored, ...light } = page
    return [page.id, theme === 'dark' ? { ...light, theme } : light] as const
  })
  const result = resolveStyles({
    ...document,
    nodes: { ...document.nodes, ...Object.fromEntries(pages) }
  })
  if (!result.ok) return document
  // Instances of a component on another page copied its colours, then take this page's again.
  const synced = resolveStyles(syncInstances(result.document))
  return synced.ok ? synced.document : document
}
