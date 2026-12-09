/** A run of text as a PDF draws it, with its baseline measured from the top of the page. */
export interface RawTextItem {
  text: string
  x: number
  baselineY: number
  width: number
  fontSize: number
  /** pdf.js's own handle for the font, which tells two faces of one family apart. */
  fontKey: string
  fontFamily: string
  fontWeight: number
  fontStyle: 'normal' | 'italic'
  fill: string
  /** True when the text is turned, which a Designo text box cannot show yet. */
  isRotated: boolean
}

/** One path painted by the page: its commands in page space, measured from the top left. */
export interface RawShape {
  /** pdf.js drawing commands: 0 move (x y), 1 line (x y), 2 curve (x1 y1 x2 y2 x y), 3 quad (x1 y1 x y), 4 close. */
  commands: readonly number[]
  fill: string | null
  stroke: string | null
  strokeWidth: number
}

export interface RawPicture {
  x: number
  y: number
  width: number
  height: number
  /** The decoded pixels, or undefined when the reader could not decode them. */
  pixels?: PicturePixels
}

/** Unpremultiplied RGBA pixels, row by row. */
export interface PicturePixels {
  width: number
  height: number
  rgba: Uint8ClampedArray
}

export interface RawPage {
  width: number
  height: number
  texts: readonly RawTextItem[]
  shapes: readonly RawShape[]
  pictures: readonly RawPicture[]
  /** What the page uses that the import does not carry over, such as clipping or gradients. */
  notImported: readonly string[]
}

export interface RawPdf {
  /** The pages of the chunk that was read, in order. */
  pages: readonly RawPage[]
  /** The number of the first page read, counted from 1 in the whole PDF. */
  firstPage: number
  lastPage: number
  totalPages: number
  /** The page to continue from when the chunk stopped short of the end. */
  nextPage?: number
  title?: string
  author?: string
  subject?: string
  language?: string
}

/** What came across and what did not, in words a person or an agent can act on. */
export interface PdfImportReport {
  /** How many pages this import brought in. */
  pages: number
  /** Which pages of the PDF they are, and how many it has, so the rest can be imported in chunks. */
  firstPage: number
  lastPage: number
  totalPages: number
  /** The page to continue from; absent once the whole PDF is in. */
  nextPage?: number
  texts: number
  shapes: number
  pictures: number
  notImported: readonly string[]
  /** Fonts of the PDF that no loadable family matches, drawn in a fallback; empty when the font list was not available. */
  fontsNotFound: readonly string[]
}

/** A stretch of a run's text drawn in a family, size, weight, style or colour other than the run's own. */
export interface RunSpan {
  start: number
  end: number
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  fontStyle?: 'normal' | 'italic'
  fill?: string
}

/**
 * What a person edits as one text: a line, or a paragraph of wrapped lines, in the style most of
 * it has, with the stretches that differ listed as spans.
 */
export interface TextRun extends RawTextItem {
  spans: readonly RunSpan[]
  lineCount: number
  /** The distance between the baselines of a paragraph's lines; 0 for a single line. */
  lineStep: number
}
