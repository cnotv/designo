import { resolveMasters } from '@designo/core'
import { toast } from 'vue-sonner'
import { COPY_AS_LABELS, createCopyAsText } from '../editing/copyAs.ts'
import type { CopyAsKind } from '../editing/types.ts'
import type { EditorStore } from '../stores/types.ts'

/**
 * Puts the first selected layer on the clipboard as code and says so in a toast.
 * @param editor - The editor state.
 * @param kind - What to write it as.
 * @returns Once the clipboard has taken it.
 */
export const copySelectionAs = async (editor: EditorStore, kind: CopyAsKind): Promise<void> => {
  const [first] = editor.selection
  const stored = editor.document
  if (first === undefined || !stored) return
  const text = createCopyAsText(resolveMasters(stored), first, kind)
  if (text === undefined) return
  const label = COPY_AS_LABELS[kind]
  try {
    await navigator.clipboard.writeText(text)
    toast(`Copied as ${label}`)
  } catch {
    toast(`Could not copy as ${label}`)
  }
}
