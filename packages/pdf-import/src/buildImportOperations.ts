import type { DesignNodePatch, DesignOperation } from '@designo/core'
import { groupParagraphs } from './groupParagraphs.ts'
import { groupTextRuns } from './groupTextRuns.ts'
import { matchFontFamily } from './matchFontFamily.ts'
import { shapeFromCommands } from './shapeFromCommands.ts'
import type { ImportedShape } from './shapeFromCommands.ts'
import type { PdfImportReport, RawPage, RawPdf, TextRun } from './types.ts'

const WHOLE_PAGE = 0.98
const FALLBACK_ASCENT = 0.9
const LINE_HEIGHT = 1.2
const NOT_COVERED_BY_DESCENT = 0.2

/** The ids, the page to reuse and the stored pictures the import builds with. */
export interface ImportContext {
  generateId: (prefix: string) => string
  /** An empty design page that takes the first PDF page, so a new file does not keep a blank one. */
  reusePageId?: string
  /** The family names the font API serves, so a PDF's fonts can be matched; unknown when absent. */
  availableFamilies?: readonly string[]
  /** For each page, the stored picture of each picture the reader found, or undefined when it was not stored. */
  pictureAssetIds: readonly (readonly (string | undefined)[])[]
}

const coversPage = (shape: ImportedShape, page: RawPage): boolean =>
  shape.type === 'rectangle' &&
  shape.fill !== null &&
  shape.width >= page.width * WHOLE_PAGE &&
  shape.height >= page.height * WHOLE_PAGE

const shapeProperties = (shape: ImportedShape): DesignNodePatch => ({
  name: shape.type === 'rectangle' ? 'Rectangle' : 'Path',
  x: shape.x,
  y: shape.y,
  width: shape.width,
  height: shape.height,
  fill: shape.fill,
  stroke: shape.stroke,
  strokeWidth: shape.strokeWidth,
  ...(shape.type === 'path' ? { pathData: shape.pathData } : {})
})

// The box's top is where the first line starts, which sits half the line's spare room above the
// font's ascent; a font whose metrics are unknown gets a typical ascent.
const textTop = (run: TextRun, lineHeight: number): number =>
  run.baselineY -
  getLargestFontSize(run) *
    (FALLBACK_ASCENT + (lineHeight - (FALLBACK_ASCENT + NOT_COVERED_BY_DESCENT)) / 2)

// A line is as tall as its largest text, so a span in a bigger size sets the box's height.
const getLargestFontSize = (run: TextRun): number =>
  Math.max(run.fontSize, ...run.spans.map((span) => span.fontSize ?? 0))

// A family the font API does not have is left out, so the span keeps the text's own and the line
// is still shaped with fonts that load.
const getSpanFamily = (
  fontFamily: string | undefined,
  availableFamilies: readonly string[] | undefined
): { fontFamily?: string } => {
  if (fontFamily === undefined) return {}
  const match = matchFontFamily(fontFamily, availableFamilies)
  return match.status === 'not-found' ? {} : { fontFamily: match.fontFamily }
}

const textProperties = (
  run: TextRun,
  fontFamily: string,
  availableFamilies: readonly string[] | undefined
): DesignNodePatch => {
  const lineHeight =
    run.lineCount > 1
      ? Math.round((run.lineStep / getLargestFontSize(run)) * 100) / 100
      : LINE_HEIGHT
  return {
    name: run.text.slice(0, 40),
    x: run.x,
    y: textTop(run, lineHeight),
    width: Math.max(run.width, 1),
    height: getLargestFontSize(run) * lineHeight * run.lineCount,
    text: run.text,
    fontSize: run.fontSize,
    fontFamily,
    fontWeight: run.fontWeight,
    fontStyle: run.fontStyle,
    fill: run.fill,
    // A paragraph wraps inside its width so editing it reflows; a line stays one line.
    textWrap: run.lineCount > 1,
    lineHeight,
    ...(run.spans.length > 0
      ? {
          spans: run.spans.map(({ fontFamily: spanFamily, ...span }) => ({
            ...span,
            ...getSpanFamily(spanFamily, availableFamilies)
          }))
        }
      : {})
  }
}

const notFoundFamily = (fontFamily: string, available: readonly string[] | undefined): string[] =>
  matchFontFamily(fontFamily, available).status === 'not-found'
    ? [fontFamily.split(',')[0]?.trim() ?? fontFamily]
    : []

const buildPage = (
  page: RawPage,
  index: number,
  context: ImportContext,
  firstPage: number
): {
  operations: DesignOperation[]
  counts: Pick<PdfImportReport, 'texts' | 'shapes' | 'pictures'>
  notImported: string[]
} => {
  const frameId = context.generateId('frame')
  const reusedPageId = index === 0 ? context.reusePageId : undefined
  const designPageId = reusedPageId ?? context.generateId('page')
  const shapes = page.shapes.flatMap((raw) => {
    const shape = shapeFromCommands(raw)
    return shape ? [shape] : []
  })
  const background = shapes.find((shape) => coversPage(shape, page))
  const drawnShapes = shapes.filter((shape) => shape !== background)
  const pictureIds = context.pictureAssetIds[index] ?? []
  const pictures = page.pictures.flatMap((picture, pictureIndex) => {
    const assetId = pictureIds[pictureIndex]
    return assetId ? [{ picture, assetId }] : []
  })
  const runs = groupParagraphs(groupTextRuns(page.texts.filter((item) => !item.isRotated)))
  const rotated = page.texts.filter((item) => item.isRotated && item.text.trim() !== '').length
  const pageNumber = firstPage + index
  const label = `Page ${pageNumber}`
  const notImported = [
    ...page.notImported,
    ...(rotated > 0 ? [`${rotated} rotated text pieces`] : []),
    ...(page.pictures.length > pictures.length
      ? [`${page.pictures.length - pictures.length} pictures that could not be decoded`]
      : [])
  ].map((reason) => `${label}: ${reason}`)
  const create = (
    type: 'rectangle' | 'path' | 'text' | 'image',
    properties: DesignNodePatch
  ): DesignOperation => ({
    kind: 'create',
    id: context.generateId(type),
    type,
    parentId: frameId,
    properties
  })
  return {
    operations: [
      // Each PDF page is a design page of its own, with one frame the size of the PDF page.
      reusedPageId
        ? { kind: 'update', id: reusedPageId, patch: { name: label } }
        : { kind: 'createPage', id: designPageId, properties: { name: label } },
      {
        kind: 'create',
        id: frameId,
        type: 'frame',
        parentId: designPageId,
        properties: {
          name: label,
          x: 0,
          y: 0,
          width: page.width,
          height: page.height,
          fill: background?.fill ?? '#ffffff',
          pdfPage: pageNumber
        }
      },
      ...drawnShapes.map((shape) => create(shape.type, shapeProperties(shape))),
      ...pictures.map(({ picture, assetId }) =>
        create('image', {
          name: 'Image',
          x: picture.x,
          y: picture.y,
          width: picture.width,
          height: picture.height,
          imageAsset: assetId
        })
      ),
      ...runs.map((run) =>
        create(
          'text',
          textProperties(
            run,
            matchFontFamily(run.fontFamily, context.availableFamilies).fontFamily,
            context.availableFamilies
          )
        )
      )
    ],
    counts: { texts: runs.length, shapes: drawnShapes.length, pictures: pictures.length },
    notImported
  }
}

/**
 * Turns what was read from a PDF into the operations that build it: one design page for each PDF
 * page, holding a frame the size of the page with its shapes, then its pictures, then its text on
 * top. Drawing order between those three kinds is not kept; within a kind it is.
 * @param pdf - The pages as the reader found them.
 * @param context - The ids, the page to reuse and the stored pictures.
 * @returns The operations, the document's metadata among them, and a report of what came across.
 */
export const buildImportOperations = (
  pdf: RawPdf,
  context: ImportContext
): { operations: DesignOperation[]; report: PdfImportReport } => {
  const built = pdf.pages.map((page, index) => buildPage(page, index, context, pdf.firstPage))
  const metadata = Object.fromEntries(
    Object.entries({
      title: pdf.title,
      author: pdf.author,
      subject: pdf.subject,
      language: pdf.language
    }).filter(([, value]) => value)
  )
  return {
    operations: [
      ...built.flatMap((page) => page.operations),
      ...(Object.keys(metadata).length > 0
        ? [{ kind: 'updateMetadata' as const, patch: metadata }]
        : [])
    ],
    report: {
      pages: pdf.pages.length,
      firstPage: pdf.firstPage,
      lastPage: pdf.lastPage,
      totalPages: pdf.totalPages,
      ...(pdf.nextPage === undefined ? {} : { nextPage: pdf.nextPage }),
      texts: built.reduce((sum, page) => sum + page.counts.texts, 0),
      shapes: built.reduce((sum, page) => sum + page.counts.shapes, 0),
      pictures: built.reduce((sum, page) => sum + page.counts.pictures, 0),
      notImported: built.flatMap((page) => page.notImported),
      fontsNotFound: [
        ...new Set(
          pdf.pages.flatMap((page) =>
            page.texts.flatMap((item) => notFoundFamily(item.fontFamily, context.availableFamilies))
          )
        )
      ]
    }
  }
}
