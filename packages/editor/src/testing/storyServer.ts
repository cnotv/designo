// A Designo server holding one file, for the stories of what only a server offers.
import { applyOperations, type DesignDocument, type DesignOperation } from '@designo/core'
import { fileOperationBatchSchema } from '@designo/storage/schemas'
import { z } from 'zod'
import type { ServerAnswers } from './types.ts'

// Checked by the server's own schema; its inferred type only loosens what the editor sends.
const operationsBodySchema = z.object({
  operations: z.custom<DesignOperation[]>(
    (value) => fileOperationBatchSchema.safeParse(value).success
  )
})
const BAD_REQUEST = 400

const summaryOf = (file: DesignDocument) => ({
  id: file.id,
  name: file.name,
  nodeCount: Object.keys(file.nodes).length,
  updatedAt: 0
})

/**
 * The answers of a server with one file, which applies the operations posted to it.
 * @param file - The file it holds.
 * @returns The answers for a story's `server` parameter.
 */
export const serveDocument = (file: DesignDocument): ServerAnswers => {
  const held = { value: file }
  return {
    'GET /api/files': () => Response.json([summaryOf(held.value)]),
    [`GET /api/files/${file.id}`]: () => Response.json(held.value),
    [`POST /api/files/${file.id}/operations`]: (init) => {
      const { operations } = operationsBodySchema.parse(JSON.parse(String(init?.body)))
      const result = applyOperations(held.value, operations)
      if (!result.ok) return Response.json({ error: result.error }, { status: BAD_REQUEST })
      held.value = result.document
      return Response.json({})
    },
    'POST /api/files/assets': () => Response.json({ assetId: `${'a'.repeat(64)}.png` })
  }
}
