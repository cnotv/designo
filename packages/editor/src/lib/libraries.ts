import {
  libraryComponentSchema,
  libraryFileListSchema,
  libraryStatusListSchema
} from '@designo/storage/schemas'
import { z } from 'zod'
import type { LibraryClient } from '../composables/types.ts'

const LIBRARIES_ROUTE = '/api/files/libraries'
const errorAnswerSchema = z.object({ error: z.string() })

const askServer = async <Schema extends z.ZodType>(
  route: string,
  schema: Schema,
  body?: unknown
): Promise<z.infer<Schema>> => {
  const response = await fetch(
    route,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
  )
  const answer: unknown = await response.json().catch(() => undefined)
  if (response.ok) return schema.parse(answer)
  const refusal = errorAnswerSchema.safeParse(answer)
  throw new Error(refusal.success ? refusal.data.error : `Request failed (${response.status})`)
}

/** The libraries as the Designo server serves them. */
export const serverLibraries: LibraryClient = {
  list: () => askServer(LIBRARIES_ROUTE, libraryFileListSchema),
  read: (source) => askServer(`${LIBRARIES_ROUTE}/component`, libraryComponentSchema, source),
  statuses: (links) => askServer(`${LIBRARIES_ROUTE}/status`, libraryStatusListSchema, { links })
}
