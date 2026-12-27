import {
  getSubtreeNodes,
  type DesignDocument,
  type DesignNode,
  type DesignOperation
} from '@designo/core'
import type { ComponentStates } from './types.ts'

const STATE_SEPARATOR = '/'
// What an instance keeps for itself that a state must not lose: the words typed into it.
const KEPT_WORDS = ['text', 'spans'] as const

const splitName = (name: string): { group: string; label: string } | undefined => {
  const at = name.lastIndexOf(STATE_SEPARATOR)
  return at > 0 && at < name.length - 1
    ? { group: name.slice(0, at).trim(), label: name.slice(at + 1).trim() }
    : undefined
}

const findInstanceRoot = (document: DesignDocument, instanceId: string): DesignNode | undefined => {
  const node = document.nodes[instanceId]
  const parent = node?.parentId ? document.nodes[node.parentId] : undefined
  return node?.sourceId !== undefined && parent?.sourceId === undefined ? node : undefined
}

/**
 * The states an instance can take: the components named "Group/State" that share its component's
 * group, such as "Button/Default" and "Button/Disabled".
 * @param document - The document.
 * @param instanceId - The instance, at its top.
 * @returns The group and its states, in name order; nothing for a node that is not an instance, a
 *   component without a "/" in its name, or one with no other state.
 */
export const getComponentStates = (
  document: DesignDocument,
  instanceId: string
): ComponentStates | undefined => {
  const instance = findInstanceRoot(document, instanceId)
  const current = instance?.sourceId ? document.nodes[instance.sourceId] : undefined
  const parts = current ? splitName(current.name) : undefined
  if (!instance || !current || !parts) return undefined
  const states = Object.values(document.nodes)
    .filter((node) => node.isComponent && splitName(node.name)?.group === parts.group)
    .toSorted((first, second) => first.name.localeCompare(second.name))
    .map((node) => ({ id: node.id, label: splitName(node.name)?.label ?? node.name }))
  return states.length > 1 ? { group: parts.group, currentId: current.id, states } : undefined
}

const wordsOf = (node: DesignNode) =>
  KEPT_WORDS.filter((key) => node.overrides?.includes(key)).map((key) => [key, node[key]] as const)

// A node of the new state that stands for the old one: the same name and type, taken once.
const findCounterpart = (
  candidates: readonly DesignNode[],
  taken: readonly string[],
  old: DesignNode
): DesignNode | undefined =>
  candidates.find(
    (candidate) =>
      !taken.includes(candidate.id) && candidate.name === old.name && candidate.type === old.type
  )

/**
 * Switches an instance to another state of its component. The instance stays where it is and keeps
 * the words typed into it; everything else follows the new state.
 * @param document - The document.
 * @param instanceId - The instance, at its top.
 * @param targetId - The component of the state to switch to.
 * @returns The operations; none when the target is the state it has or not one of its group.
 */
export const createSwapStateOperations = (
  document: DesignDocument,
  instanceId: string,
  targetId: string
): DesignOperation[] => {
  const states = getComponentStates(document, instanceId)
  const instance = document.nodes[instanceId]
  if (!states || !instance || targetId === states.currentId) return []
  if (!states.states.some((state) => state.id === targetId)) return []
  const candidates = getSubtreeNodes(document, targetId)
  const written = getSubtreeNodes(document, instanceId).filter((node) =>
    KEPT_WORDS.some((key) => node.overrides?.includes(key))
  )
  // The copies of the new state appear when the switch is applied, under ids made from the
  // instance's and the component node's, so the words can be set in the same batch.
  const retyped = written.flatMap((old, position) => {
    const taken = written
      .slice(0, position)
      .flatMap((earlier) => findCounterpart(candidates, [], earlier)?.id ?? [])
    const match = findCounterpart(candidates, taken, old)
    if (!match) return []
    const id = match.id === targetId ? instanceId : `${instanceId}:${match.id}`
    return [{ kind: 'update' as const, id, patch: Object.fromEntries(wordsOf(old)) }]
  })
  // The words go back to the old state's own first. Undo plays the steps backward, and the switch
  // removes the old copies, so only a step before it can put the typed words back on the copies the
  // undo brings back.
  const released = written.flatMap((old) => {
    const own = old.sourceId ? document.nodes[old.sourceId] : undefined
    return own
      ? [
          {
            kind: 'update' as const,
            id: old.id,
            patch: Object.fromEntries(wordsOf(old).map(([key]) => [key, own[key]]))
          }
        ]
      : []
  })
  return [
    ...released,
    { kind: 'update', id: instanceId, patch: { sourceId: targetId } },
    ...retyped
  ]
}
