import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const STATES = [
  { id: 'default', label: 'Default', fill: '#2d6a4f', text: '#ffffff' },
  { id: 'disabled', label: 'Disabled', fill: '#d4d4d4', text: '#8a8a8a' },
  { id: 'selected', label: 'Selected', fill: '#1b4332', text: '#ffffff' }
]

const stateOperations = (
  pageId: string,
  state: (typeof STATES)[number],
  row: number
): DesignOperation[] => [
  {
    kind: 'create',
    id: `state-${state.id}`,
    type: 'frame',
    parentId: pageId,
    properties: {
      name: `Button/${state.label}`,
      x: 40,
      y: 100 + row * 70,
      width: 140,
      height: 44,
      cornerRadius: 8,
      fill: state.fill,
      isComponent: true
    }
  },
  {
    kind: 'create',
    id: `state-${state.id}-label`,
    type: 'text',
    parentId: `state-${state.id}`,
    properties: {
      name: 'Label',
      x: 40 + 44,
      y: 100 + row * 70 + 13,
      text: 'Save',
      fill: state.text
    }
  }
]

/**
 * The button's three states and an instance with its own words, as operations for a page.
 * @param pageId - The page they go on.
 * @returns The operations.
 */
export const componentStatesOperations = (pageId: string): DesignOperation[] => [
  ...STATES.flatMap((state, row) => stateOperations(pageId, state, row)),
  {
    kind: 'createInstance',
    id: 'order',
    componentId: 'state-default',
    parentId: pageId,
    x: 280,
    y: 100
  },
  { kind: 'update', id: 'order:state-default-label', patch: { text: 'Order' } }
]

/**
 * Builds the sample for component states: a Button with a default, a disabled and a selected state,
 * and one instance with its own words, whose State picker in Properties switches between them.
 * @returns The sample document.
 */
export const createComponentStatesDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-6e2a9c04', 'Sample: states', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Select the Order button: its State picker swaps the look, not the words',
        fill: '#111111'
      }
    },
    ...componentStatesOperations('page')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
