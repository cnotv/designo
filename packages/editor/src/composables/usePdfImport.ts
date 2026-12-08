import { getChildren } from '@designo/core'
import type { PdfImportReport, PicturePixels } from '@designo/pdf-import'
import { ref } from 'vue'
import type { Ref } from 'vue'
import { createNodeId } from '../lib/nodeIds.ts'
import { uploadImage } from '../lib/uploadImage.ts'
import { useFontFamilyListStore } from '../stores/fontFamilyList.ts'
import type { EditorStore } from '../stores/types.ts'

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

const GIGABYTE = 1_073_741_824
const UNKNOWN_DEVICE_MEMORY_GB = 2
// A browser reports the machine's memory, not what is free, and the tab shares it with everything else.
const SHARE_THE_TAB_MAY_USE = 0.25

const estimateFreeMemoryBytes = (): number =>
  (Reflect.get(navigator, 'deviceMemory') ?? UNKNOWN_DEVICE_MEMORY_GB) *
  GIGABYTE *
  SHARE_THE_TAB_MAY_USE

/**
 * Imports a PDF from disk as pages of the file, each with a frame holding its text, shapes and pictures.
 * @param editor - The editor state, which receives the operations as one undo step.
 * @param error - The line a failure is reported on.
 * @returns Whether an import is running, what the last one brought in, and the actions: import a
 * file, and import the pages that did not fit in the last chunk.
 */
export const usePdfImport = (editor: EditorStore, error: Ref<string | undefined>) => {
  const familyList = useFontFamilyListStore()
  const isImportingPdf = ref(false)
  const importReport = ref<PdfImportReport | undefined>()

  // The file whose later pages are still to come, kept so the next chunk needs no second choosing.
  const chunkSource = ref<File | undefined>()

  const importPdfFile = async (file: File, firstPage?: number): Promise<void> => {
    const document = editor.document
    if (!document || isImportingPdf.value) return
    isImportingPdf.value = true
    error.value = undefined
    try {
      const [{ importPdf }, { default: workerSource }] = await Promise.all([
        import('@designo/pdf-import'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
      ])
      // The list lets the PDF's fonts be matched; without it the import still works, unmatched.
      await familyList.load()
      const families = familyList.families
      // An empty page takes the first PDF page; otherwise every PDF page is a new page.
      const isPageEmpty = getChildren(document, document.rootId).length === 0
      const { operations, report } = await importPdf(new Uint8Array(await file.arrayBuffer()), {
        generateId: createNodeId,
        ...(isPageEmpty ? { reusePageId: document.rootId } : {}),
        storePicture: storePicturePixels,
        workerSource,
        ...(families.length > 0
          ? { availableFamilies: families.map((entry) => entry.family) }
          : {}),
        freeMemoryBytes: estimateFreeMemoryBytes(),
        ...(firstPage === undefined ? {} : { firstPage })
      })
      editor.commit(operations)
      importReport.value = report
      chunkSource.value = report.nextPage === undefined ? undefined : file
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The PDF could not be imported'
    } finally {
      isImportingPdf.value = false
    }
  }

  const importNextPdfPages = async (): Promise<void> => {
    const file = chunkSource.value
    const nextPage = importReport.value?.nextPage
    if (file && nextPage !== undefined) await importPdfFile(file, nextPage)
  }

  return { isImportingPdf, importReport, importPdfFile, importNextPdfPages }
}
