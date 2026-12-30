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
import { createLockedLayersDocument } from './lockedLayersDocument.ts'
import { mergeDocumentsAsPages, type SampleSource } from './mergeSamples.ts'
import { createOpacityDocument } from './opacityDocument.ts'
import { createSnappingDocument } from './snappingDocument.ts'
import { createStyleDocument } from './styleDocument.ts'
import { createFillOpacityDocument } from './fillOpacityDocument.ts'
import { createFoldersDocument } from './foldersDocument.ts'
import { createFlipDocument } from './flipDocument.ts'
import { createIsolateDocument } from './isolateDocument.ts'
import { createTabStepDocument } from './tabStepDocument.ts'
import { createAddAutoLayoutDocument } from './addAutoLayoutDocument.ts'
import { createClipContentDocument } from './clipContentDocument.ts'
import { createGithubAppDocument } from './githubAppDocument.ts'
import { createMissingFontDocument } from './missingFontDocument.ts'
import { createTextDecorationDocument } from './textDecorationDocument.ts'
import { createStrokeStyleDocument } from './strokeStyleDocument.ts'
import { createMaskDocument } from './maskDocument.ts'
import { createLayoutWrapDocument } from './layoutWrapDocument.ts'
import { createConstraintDocument } from './constraintDocument.ts'
import { createGradientStopsDocument } from './gradientStopsDocument.ts'
import { createExtraFillsDocument } from './extraFillsDocument.ts'
import { createCornerRadiiDocument } from './cornerRadiiDocument.ts'
import { createLayerGapDocument } from './layerGapDocument.ts'
import { createLayerLinkDocument } from './layerLinkDocument.ts'
import { createAltDragDocument } from './altDragDocument.ts'
import { createContrastDocument } from './contrastDocument.ts'
import { createAlignToDocument } from './alignToDocument.ts'
import { createFramesDocument } from './framesDocument.ts'
import { createRulersDocument } from './rulersDocument.ts'
import { createSearchDocument } from './searchDocument.ts'
import { createComponentStatesDocument } from './componentStatesDocument.ts'
import { createGapsDocument } from './gapsDocument.ts'
import { createPageThumbnailsDocument } from './pageThumbnailsDocument.ts'
import { createGridDocument } from './gridDocument.ts'
import { createOutlineDocument } from './outlineDocument.ts'
import { createCopyAsDocument } from './copyAsDocument.ts'
import { createPresentDocument } from './presentDocument.ts'
import { createPaletteDocument } from './paletteDocument.ts'
import { createRatioDocument } from './ratioDocument.ts'
import { createSameFillDocument } from './sameFillDocument.ts'
import { createPdfDocument } from './pdfDocument.ts'
import { createScratchDocument } from './scratchDocument.ts'
import { createShapesDocument } from './shapesDocument.ts'
import { createTextFormattingDocument } from './textFormattingDocument.ts'
import { createThemesDocument } from './themesDocument.ts'
import { createViewLinkDocument } from './viewLinkDocument.ts'

/** The palette's id, kept for the merged file because its link is shared in the sample's own text. */
export const SAMPLE_FILE_ID = 'file-3f9a1c2e'

const earlierFeatureSamples = (): SampleSource[] => [
  { prefix: 'palette', label: 'Palette', look: 'own', document: createPaletteDocument() },
  { prefix: 'pdf', label: 'PDF print', look: 'own', document: createPdfDocument() },
  { prefix: 'code', label: 'Code export', look: 'panel', document: createCodeExportDocument() },
  { prefix: 'shapes', label: 'Shapes', look: 'panel', document: createShapesDocument() },
  {
    prefix: 'components',
    label: 'Components',
    look: 'panel',
    document: createComponentsDocument()
  },
  { prefix: 'artboards', label: 'Artboards', look: 'own', document: createArtboardsDocument() },
  { prefix: 'comments', label: 'Comments', look: 'panel', document: createCommentsDocument() },
  { prefix: 'viewlink', label: 'View link', look: 'own', document: createViewLinkDocument() },
  {
    prefix: 'text',
    label: 'Text formatting',
    look: 'panel',
    document: createTextFormattingDocument()
  },
  { prefix: 'cv', label: 'CV', look: 'own', document: createCvDocument() },
  { prefix: 'scratch', label: 'Scratch', look: 'panel', document: createScratchDocument() },
  { prefix: 'fileslist', label: 'Files list', look: 'panel', document: createFilesListDocument() },
  { prefix: 'brand', label: 'Brand', look: 'own', document: createBrandDocument() },
  { prefix: 'themes', label: 'Themes', look: 'own', document: createThemesDocument() },
  { prefix: 'overlay', label: 'Game overlay', look: 'own', document: createGameOverlayDocument() },
  { prefix: 'opacity', label: 'Opacity', look: 'panel', document: createOpacityDocument() },
  { prefix: 'samefill', label: 'Same fill', look: 'panel', document: createSameFillDocument() },
  { prefix: 'style', label: 'Copy style', look: 'panel', document: createStyleDocument() },
  { prefix: 'ratio', label: 'Lock proportions', look: 'panel', document: createRatioDocument() },
  {
    prefix: 'locked',
    label: 'Locked layers',
    look: 'panel',
    document: createLockedLayersDocument()
  },
  { prefix: 'altdrag', label: 'Alt-drag', look: 'panel', document: createAltDragDocument() },
  { prefix: 'flip', label: 'Flip', look: 'panel', document: createFlipDocument() },
  {
    prefix: 'tabstep',
    label: 'Tab through layers',
    look: 'panel',
    document: createTabStepDocument()
  },
  {
    prefix: 'addautolayout',
    label: 'Add auto layout',
    look: 'panel',
    document: createAddAutoLayoutDocument()
  },
  {
    prefix: 'clipcontent',
    label: 'Clip content',
    look: 'panel',
    document: createClipContentDocument()
  },
  {
    prefix: 'githubapp',
    label: 'Create app on GitHub',
    look: 'panel',
    document: createGithubAppDocument()
  },
  {
    prefix: 'missingfont',
    label: 'Missing font',
    look: 'panel',
    document: createMissingFontDocument()
  },
  {
    prefix: 'textlines',
    label: 'Text lines and case',
    look: 'panel',
    document: createTextDecorationDocument()
  },
  { prefix: 'corners', label: 'Each corner', look: 'panel', document: createCornerRadiiDocument() },
  {
    prefix: 'strokestyle',
    label: 'Stroke style',
    look: 'panel',
    document: createStrokeStyleDocument()
  },
  { prefix: 'layergap', label: 'Layer gap', look: 'panel', document: createLayerGapDocument() },
  { prefix: 'layerlink', label: 'Layer link', look: 'panel', document: createLayerLinkDocument() },
  { prefix: 'masks', label: 'Masks', look: 'panel', document: createMaskDocument() },
  { prefix: 'folders', label: 'Folders', look: 'panel', document: createFoldersDocument() }
]

const designPowerSamples = (): SampleSource[] => [
  {
    prefix: 'constraints',
    label: 'Constraints',
    look: 'panel',
    document: createConstraintDocument()
  },
  {
    prefix: 'gradientstops',
    label: 'Gradient stops',
    look: 'panel',
    document: createGradientStopsDocument()
  },
  {
    prefix: 'layoutwrap',
    label: 'Wrapping layout',
    look: 'panel',
    document: createLayoutWrapDocument()
  },
  {
    prefix: 'extrafills',
    label: 'More fills',
    look: 'panel',
    document: createExtraFillsDocument()
  }
]

const laterFeatureSamples = (): SampleSource[] => [
  { prefix: 'isolate', label: 'Isolate', look: 'panel', document: createIsolateDocument() },
  { prefix: 'contrast', label: 'Contrast', look: 'panel', document: createContrastDocument() },
  { prefix: 'alignto', label: 'Align to', look: 'panel', document: createAlignToDocument() },
  { prefix: 'grid', label: 'Grid', look: 'panel', document: createGridDocument() },
  { prefix: 'snapping', label: 'Snapping', look: 'panel', document: createSnappingDocument() },
  {
    prefix: 'fillopacity',
    label: 'Fill opacity',
    look: 'panel',
    document: createFillOpacityDocument()
  },
  { prefix: 'outline', label: 'Outline', look: 'panel', document: createOutlineDocument() },
  { prefix: 'copyas', label: 'Copy as', look: 'panel', document: createCopyAsDocument() },
  { prefix: 'frames', label: 'Export frames', look: 'panel', document: createFramesDocument() },
  { prefix: 'present', label: 'Present', look: 'panel', document: createPresentDocument() },
  { prefix: 'gaps', label: 'Measure gaps', look: 'panel', document: createGapsDocument() },
  { prefix: 'rulers', label: 'Rulers', look: 'panel', document: createRulersDocument() },
  { prefix: 'search', label: 'Search', look: 'panel', document: createSearchDocument() },
  {
    prefix: 'states',
    label: 'Component states',
    look: 'panel',
    document: createComponentStatesDocument()
  },
  {
    prefix: 'pictures',
    label: 'Page pictures',
    look: 'panel',
    document: createPageThumbnailsDocument()
  }
]

const featureSamples = (): SampleSource[] => [
  ...earlierFeatureSamples(),
  ...designPowerSamples(),
  ...laterFeatureSamples()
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
