import { exportNodeToCode, exportNodeToSvg } from '@designo/exporter'
import type { DesignDocument } from '@designo/core'
import type { CopyAsKind } from './types.ts'

/** What each kind is called in the menu and in the toast that says it was copied. */
export const COPY_AS_LABELS: Record<CopyAsKind, string> = { css: 'CSS', vue: 'Vue', svg: 'SVG' }

const STYLESHEET = 'styles.css'

const joinFiles = (files: readonly { path: string; content: string }[]): string =>
  files.map((file) => `/* ${file.path} */\n${file.content}`).join('\n\n')

/**
 * Writes one layer as code to put on the clipboard.
 * @param document - The document, with masters resolved.
 * @param nodeId - The layer.
 * @param kind - CSS for the layer and what it holds, a Vue component with its styles, or an SVG.
 * @returns The text, or undefined when the layer does not exist.
 */
export const createCopyAsText = (
  document: DesignDocument,
  nodeId: string,
  kind: CopyAsKind
): string | undefined => {
  if (!document.nodes[nodeId]) return undefined
  if (kind === 'svg') return exportNodeToSvg(document, nodeId)
  if (kind === 'vue') return joinFiles(exportNodeToCode(document, nodeId, 'vue'))
  return exportNodeToCode(document, nodeId, 'html').find((file) => file.path === STYLESHEET)
    ?.content
}
