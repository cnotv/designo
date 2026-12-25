import type { DesignDocument } from '@designo/core'
import { createArtboardsDocument } from './artboardsDocument.ts'
import { createBrandDocument } from './brandDocument.ts'
import { createCodeExportDocument } from './codeExportDocument.ts'
import { createCommentsDocument } from './commentsDocument.ts'
import { createComponentsDocument } from './componentsDocument.ts'
import { createCvDocument } from './cvDocument.ts'
import { createGameOverlayDocument } from './gameOverlayDocument.ts'
import { createFilesListDocument } from './filesListDocument.ts'
import { createPaletteDocument } from './paletteDocument.ts'
import { createPdfDocument } from './pdfDocument.ts'
import { createScratchDocument } from './scratchDocument.ts'
import { createShapesDocument } from './shapesDocument.ts'
import { createTextFormattingDocument } from './textFormattingDocument.ts'
import { createThemesDocument } from './themesDocument.ts'
import { createViewLinkDocument } from './viewLinkDocument.ts'

/**
 * Builds every bundled sample file, one per feature, in the order the files list shows them when
 * sorted by name, which the demo's files all tie on.
 * @returns The sample documents.
 */
export const createSampleDocuments = (): DesignDocument[] => [
  createPaletteDocument(),
  createPdfDocument(),
  createCodeExportDocument(),
  createShapesDocument(),
  createComponentsDocument(),
  createArtboardsDocument(),
  createCommentsDocument(),
  createViewLinkDocument(),
  createTextFormattingDocument(),
  createCvDocument(),
  createScratchDocument(),
  createFilesListDocument(),
  createBrandDocument(),
  createThemesDocument(),
  createGameOverlayDocument()
]
