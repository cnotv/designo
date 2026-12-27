import { resolveMasters } from '@designo/core'
import { computed, type Ref } from 'vue'
import { getFrameExportTargets, getFramePageIds } from '../editing/export.ts'
import type { ExportSettings } from '../editing/types.ts'
import type { EditorStore } from '../stores/types.ts'
import { downloadBlob, exportFramesZip } from './exportRendering.ts'

/**
 * Exports every frame of what is on show as one ZIP: the page's frames, or every page's in the
 * all pages view.
 * @param editor - The editor state.
 * @param settings - The export settings.
 * @param isExporting - The export's running flag, shared with the other exports.
 * @param error - The export's error, shared with the other exports.
 * @returns The frames and the action that downloads them.
 */
export const useFrameExport = (
  editor: EditorStore,
  settings: Ref<ExportSettings>,
  isExporting: Ref<boolean>,
  error: Ref<string | undefined>
) => {
  const frameTargets = computed(() =>
    editor.document
      ? getFrameExportTargets(editor.document, getFramePageIds(editor.document, editor.isAllPages))
      : []
  )

  const runFrames = async (): Promise<void> => {
    const storedDocument = editor.document
    if (!storedDocument || isExporting.value) return
    isExporting.value = true
    error.value = undefined
    try {
      downloadBlob(
        await exportFramesZip(resolveMasters(storedDocument), frameTargets.value, settings.value),
        'frames.zip'
      )
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The export failed'
    } finally {
      isExporting.value = false
    }
  }

  return { frameTargets, runFrames }
}
