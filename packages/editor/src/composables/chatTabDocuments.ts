import type { DesignDocument } from '@designo/core'
import { storedDocumentSchema } from '@designo/storage/schemas'
import { z } from 'zod'

// Designs the AI chat made with no server behind the page. The demo editor lists them too, so a
// chat's "Open file" link opens them there, in this browser only.
const STORAGE_NAME = 'designo.chatDocuments'
const MAX_KEPT_DOCUMENTS = 20

const tabDocumentsSchema = z.record(z.string(), storedDocumentSchema)

/**
 * Reads the designs the chat kept in this browser.
 * @returns The documents by file id; none where there is no browser storage or nothing valid.
 */
export const readChatTabDocuments = (): Readonly<Record<string, DesignDocument>> => {
  if (typeof localStorage === 'undefined') return {}
  try {
    const parsed = tabDocumentsSchema.safeParse(
      JSON.parse(localStorage.getItem(STORAGE_NAME) ?? '{}')
    )
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

/**
 * Keeps the chat's designs in this browser, the newest twenty.
 * @param documents - The documents by file id, oldest first.
 */
export const writeChatTabDocuments = (
  documents: Readonly<Record<string, DesignDocument>>
): void => {
  try {
    localStorage.setItem(
      STORAGE_NAME,
      JSON.stringify(Object.fromEntries(Object.entries(documents).slice(-MAX_KEPT_DOCUMENTS)))
    )
  } catch {
    // A full browser storage keeps the designs in this tab only.
  }
}
