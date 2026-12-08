import type { DesignDocument, DesignOperation, TextSpan } from '@designo/core'
import { ref, watch, type Ref } from 'vue'
import { createTextCommitOperations } from '../editing/textEditing.ts'
import type { TextBoxMeasurer, TextEditSession } from '../editing/types.ts'

/**
 * Tracks which text node is being edited in place and ends the edit as one undoable step.
 * @param document - The open document.
 * @param commit - Applies, records and saves a batch of operations.
 * @param measureTextBox - Sizes the box the committed text fills.
 * @returns The running edit and how to start and end it.
 */
export const useTextEditing = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  commit: (operations: readonly DesignOperation[]) => boolean,
  measureTextBox: TextBoxMeasurer
) => {
  const editingText = ref<TextEditSession>()

  // A node an agent or an undo removed, or another file, ends the edit without a commit.
  watch(document, (current) => {
    const session = editingText.value
    if (session && !current?.nodes[session.nodeId]) editingText.value = undefined
  })

  const startTextEdit = (nodeId: string, isNew: boolean): void => {
    editingText.value = { nodeId, isNew }
  }

  const commitTextEdit = (draftText: string, draftSpans: readonly TextSpan[]): void => {
    const session = editingText.value
    const current = document.value
    editingText.value = undefined
    if (!session || !current) return
    commit(createTextCommitOperations(current, session, draftText, draftSpans, measureTextBox))
  }

  return { editingText, startTextEdit, commitTextEdit }
}
