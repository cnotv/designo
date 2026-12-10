// Pure, with no file system, so the browser can import it from `@designo/storage/prepareOperations`.
import type { DesignOperation } from '@designo/core'
import type { GenerateId, OperationInput } from './types.ts'

const withGeneratedIds = (
  operations: readonly OperationInput[],
  generateId: GenerateId
): DesignOperation[] =>
  operations.map((operation) => {
    if (operation.kind === 'create') {
      return { ...operation, id: operation.id ?? generateId(operation.type) }
    }
    if (operation.kind === 'createInstance') {
      return { ...operation, id: operation.id ?? generateId('instance') }
    }
    if (operation.kind === 'createPage') {
      return { ...operation, id: operation.id ?? generateId('page') }
    }
    return operation
  })

const createdIds = (operations: readonly DesignOperation[]): string[] =>
  operations.flatMap((operation) =>
    operation.kind === 'create' ||
    operation.kind === 'createPage' ||
    operation.kind === 'createInstance'
      ? [operation.id]
      : []
  )

/**
 * Gives created nodes that came without an id one, and lists the ids the batch creates.
 * @param operations - The changes, in order, already validated.
 * @param generateId - Makes ids for created nodes that came without one.
 * @returns The operations ready for `applyOperations`, and the ids of the nodes they create.
 */
export const prepareOperations = (
  operations: readonly OperationInput[],
  generateId: GenerateId
): { operations: DesignOperation[]; createdNodeIds: string[] } => {
  const operationsWithIds = withGeneratedIds(operations, generateId)
  return { operations: operationsWithIds, createdNodeIds: createdIds(operationsWithIds) }
}
