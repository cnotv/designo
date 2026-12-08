import { getChildren } from '@designo/core'
import type { PdfImportReport, PicturePixels } from '@designo/pdf-import'
import { ref } from 'vue'
import type { Ref } from 'vue'
import { createNodeId } from '../lib/nodeIds.ts'
import { uploadImage } from '../lib/uploadImage.ts'
import type { EditorStore } from '../stores/types.ts'

const IMPORTED_FRAME_GAP = 40

// A picture found in a PDF is raw pixels; the server's picture store takes an encoded file.
const storePicturePixels = async (pixels: PicturePixels): Promise<string> => {
  const canvas = new OffscreenCanvas(pixels.width, pixels.height)
  canvas
    .getContext('2d')
    ?.putImageData(
      new ImageData(new Uint8ClampedArray(pixels.rgba), pixels.width, pixels.height),
      0,
      0
    )
  const blob = await canvas.convertToBlob({ type: 'image/png' })
  return uploadImage(new File([blob], 'picture.png', { type: 'image/png' }))
}

/**
 * Imports a PDF from disk as frames, text, shapes and pictures on the open page.
 * @param editor - The editor state, which receives the operations as one undo step.
 * @param error - The line a failure is reported on.
 * @returns Whether an import is running, what the last one brought in, and the action.
 */
export const usePdfImport = (editor: EditorStore, error: Ref<string | undefined>) => {
  const isImportingPdf = ref(false)
  const importReport = ref<PdfImportReport | undefined>()

  const importPdfFile = async (file: File): Promise<void> => {
    const document = editor.document
    if (!document || isImportingPdf.value) return
    isImportingPdf.value = true
    error.value = undefined
    try {
      const [{ importPdf }, { default: workerSource }] = await Promise.all([
        import('@designo/pdf-import'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
      ])
      const startX = Math.max(
        0,
        ...getChildren(document, document.rootId).map(
          (node) => node.x + node.width + IMPORTED_FRAME_GAP
        )
      )
      const { operations, report } = await importPdf(new Uint8Array(await file.arrayBuffer()), {
        generateId: createNodeId,
        parentId: document.rootId,
        startX,
        storePicture: storePicturePixels,
        workerSource
      }).catch(() => {
        throw new Error('The file could not be read as a PDF; it may be damaged or protected.')
      })
      editor.commit(operations)
      importReport.value = report
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The PDF could not be imported'
    } finally {
      isImportingPdf.value = false
    }
  }

  return { isImportingPdf, importReport, importPdfFile }
}
