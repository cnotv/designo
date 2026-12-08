import { isInstanceRoot, type DesignDocument, type DesignNode } from '@designo/core'
import type { NodeRole } from './types.ts'

const getComponentRole = (document: DesignDocument, component: DesignNode): NodeRole => {
  const link = document.libraries?.[component.id]
  return link
    ? { kind: 'libraryComponent', label: `Read only copy of a component from ${link.fileName}` }
    : { kind: 'component', label: 'Component of this file' }
}

const getRepeatRole = (document: DesignDocument, repeat: DesignNode): NodeRole => {
  const copied = document.nodes[repeat.repeatOf ?? '']
  return {
    kind: 'repeat',
    label: copied
      ? `Repeat of ${copied.name}, ${repeat.repeatCount ?? 1} copies`
      : 'Repeat of a deleted component'
  }
}

/**
 * Says whether a layer is a component or an instance, and whether it comes from another file.
 * @param document - The whole document.
 * @param nodeId - The layer.
 * @returns The kind with a sentence naming the source; nothing for other layers and for the layers
 * inside an instance.
 */
export const getNodeRole = (document: DesignDocument, nodeId: string): NodeRole | undefined => {
  const node = document.nodes[nodeId]
  if (!node) return undefined
  if (node.repeatOf !== undefined) return getRepeatRole(document, node)
  if (node.isComponent) return getComponentRole(document, node)
  if (node.sourceId === undefined || !isInstanceRoot(document, node)) return undefined
  const component = document.nodes[node.sourceId]
  if (!component) return { kind: 'instance', label: 'Instance of a deleted component' }
  const link = document.libraries?.[component.id]
  return link
    ? { kind: 'libraryInstance', label: `Instance of ${component.name}, from ${link.fileName}` }
    : { kind: 'instance', label: `Instance of ${component.name}, from this file` }
}
