import type { DesignDocument } from '@designo/core'
import { ref } from 'vue'
import { createArtboardsDocument } from './artboardsDocument.ts'
import { createBrandDocument } from './brandDocument.ts'
import { createCodeExportDocument } from './codeExportDocument.ts'
import { createCommentsDocument } from './commentsDocument.ts'
import { createComponentsDocument } from './componentsDocument.ts'
import { createCvDocument } from './cvDocument.ts'
import { createFilesListDocument } from './filesListDocument.ts'
import { createGameOverlayDocument } from './gameOverlayDocument.ts'
import { mergeDocumentsAsPages, type SampleSource } from './mergeSamples.ts'
import { createPaletteDocument } from './paletteDocument.ts'
import { createPdfDocument } from './pdfDocument.ts'
import { createScratchDocument } from './scratchDocument.ts'
import { createShapesDocument } from './shapesDocument.ts'
import { createTextFormattingDocument } from './textFormattingDocument.ts'
import { createThemesDocument } from './themesDocument.ts'
import { createViewLinkDocument } from './viewLinkDocument.ts'

/** The palette's id, kept for the merged file because its link is shared in the sample's own text. */
export const SAMPLE_FILE_ID = 'file-3f9a1c2e'

const featureSamples = (): SampleSource[] => [
  { prefix: 'palette', label: 'Palette', document: createPaletteDocument() },
  { prefix: 'pdf', label: 'PDF print', document: createPdfDocument() },
  { prefix: 'code', label: 'Code export', document: createCodeExportDocument() },
  { prefix: 'shapes', label: 'Shapes', document: createShapesDocument() },
  { prefix: 'components', label: 'Components', document: createComponentsDocument() },
  { prefix: 'artboards', label: 'Artboards', document: createArtboardsDocument() },
  { prefix: 'comments', label: 'Comments', document: createCommentsDocument() },
  { prefix: 'viewlink', label: 'View link', document: createViewLinkDocument() },
  { prefix: 'text', label: 'Text formatting', document: createTextFormattingDocument() },
  { prefix: 'cv', label: 'CV', document: createCvDocument() },
  { prefix: 'scratch', label: 'Scratch', document: createScratchDocument() },
  { prefix: 'fileslist', label: 'Files list', document: createFilesListDocument() },
  { prefix: 'brand', label: 'Brand', document: createBrandDocument() },
  { prefix: 'themes', label: 'Themes', document: createThemesDocument() },
  { prefix: 'overlay', label: 'Game overlay', document: createGameOverlayDocument() }
]

/**
 * Builds the bundled sample file: every feature's sample is merged into it as its own pages, so one
 * file holds every case and a test can open it without removing anything.
 * @returns The sample documents, which is the one file.
 */
export const createSampleDocuments = (): DesignDocument[] => [
  mergeDocumentsAsPages({ id: SAMPLE_FILE_ID, name: 'Samples' }, featureSamples())
]

/**
 * Builds each feature's sample as a file of its own, as the stories that act on a whole file need
 * them: a file's components, comments and pages are all of the file's.
 * @returns One document per feature.
 */
export const createFeatureSampleDocuments = (): DesignDocument[] =>
  featureSamples().map((sample) => sample.document)

/** Which samples the demo lists; the stories switch it to the one file per feature. */
export const sampleSource = ref<() => DesignDocument[]>(createSampleDocuments)
