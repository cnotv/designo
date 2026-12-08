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
  pages: readonly RawPage[]
  title?: string
  author?: string
  subject?: string
  language?: string
}

/** What came across and what did not, in words a person or an agent can act on. */
export interface PdfImportReport {
  pages: number
  texts: number
  shapes: number
  pictures: number
  notImported: readonly string[]
}
