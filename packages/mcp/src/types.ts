import type { TextFace, Theme } from '@designo/core'
import type { FontLineMetrics, PdfColorSpace } from '@designo/exporter'
import type { FontFetch, UploadedFont } from '@designo/fonts'
import type {
  AppliedBatch,
  GenerateId,
  GithubPublisher,
  LibraryAccess,
  OperationInput
} from '@designo/storage'
import type { PresenceEntry } from '@designo/sync'
import type { GlyphOutline, TextLayout, TextLayoutRequest } from '@designo/text'

/** The outcome of rasterizing: the PNG, or one sentence an agent can act on. */
export type RasterizeOutcome = { ok: true; png: Buffer } | { ok: false; message: string }

/** Draws SVG to PNG with the font files given and, after them, whatever fonts the machine has. */
export type Rasterize = (
  svg: string,
  scale: number,
  fontFiles: readonly string[]
) => Promise<RasterizeOutcome>

/** A text on the page being drawn, which needs fonts. */
export interface ScreenshotText extends TextFace {
  text: string
}

/** The fonts found for a screenshot, and how the SVG names them. */
export interface ScreenshotFonts {
  /** The font files, as paths a renderer can read. */
  files: readonly string[]
  /** The renamed family of the file that draws a family list at a weight and style. */
  resolveFontFamily: (face: TextFace) => string | undefined
  /** The metrics of the font a family list draws with, which place its baseline. */
  getFontMetrics: (face: TextFace) => FontLineMetrics | undefined
}

/** Finds the fonts the texts need. */
export type LoadScreenshotFonts = (texts: readonly ScreenshotText[]) => Promise<ScreenshotFonts>

export interface ScreenshotFontLoaderOptions {
  /** Fetches the font API's description of a family. */
  fetchJson?: FontFetch
  /** Fetches a font file. */
  fetchBytes?: (url: string) => Promise<Uint8Array>
  /** Where the answers and the files are kept between screenshots. */
  cacheDirectory?: string
  /** Hears why a font was left out. */
  warn?: (message: string) => void
  /** The account's uploaded fonts, found before the font API's families of the same name. */
  uploadedFonts?: readonly UploadedFont[]
}

export interface RenderLimits {
  /** How long one render may run before the renderer process is killed. */
  timeoutMilliseconds: number
  /** The most pixels one render may draw, which bounds the memory it can need. */
  maxPixels: number
  /** The most memory the renderer process may hold before it is killed. */
  maxMemoryBytes: number
}

export interface RasterizerOptions {
  /** The script run by `node` for each render: SVG on stdin, PNG on stdout. */
  workerPath: string
  limits: RenderLimits
}

/** Lays a text out with the same engine the editor draws with; undefined when it cannot. */
export type LayoutText = (request: TextLayoutRequest) => Promise<TextLayout | undefined>

/** What the text layout needs from outside, so tests can replace the network and the disk. */
export interface TextLayoutFetchers {
  fetchJson?: FontFetch
  fetchBytes?: (url: string) => Promise<Uint8Array>
  cacheDirectory?: string
  /** The account's uploaded fonts, found before the font API's families of the same name. */
  uploadedFonts?: readonly UploadedFont[]
}

/** The live-editing hub of the server the tools run in, when it has one. */
export interface DesignoLiveSync {
  /** Applies a batch through the file's live room, so people editing it see it at once. */
  applyOperations: (
    dataDirectory: string,
    fileId: string,
    operations: readonly OperationInput[],
    generateId: GenerateId
  ) => Promise<AppliedBatch>
  /** Everyone on the file now. */
  getPresence: (dataDirectory: string, fileId: string) => PresenceEntry[]
}

/** One person or agent on a file, as `get_selection` reports them. */
export interface SelectionReport {
  name: string
  kind: 'person' | 'agent'
  color: string
  /** The selected nodes, with their names and types. */
  selection: { id: string; name: string; type: string }[]
  /** The pointer on the page, in design units; null when it is off the canvas. */
  cursor: { x: number; y: number } | null
}

/** Permission to send one picture to the account's store. */
export interface ImageUpload {
  /** Where the picture is sent with PUT; the same for everyone. */
  url: string
  /** Works once and for a short time, as a Bearer token. */
  token: string
  expiresInSeconds: number
}

export interface DesignoToolContext {
  dataDirectory: string
  generateId: GenerateId
  /** The font families the font API serves, so an imported PDF's fonts can be matched; the default asks the API. Tests replace it. */
  loadFontFamilies?: () => Promise<readonly string[]>
  /** Memory an import may count on, in bytes; the default is what the machine has free. Tests replace it. */
  getFreeMemoryBytes?: () => number
  /** Draws SVG to PNG; the default runs resvg in a child process. Tests and hosts replace it. */
  rasterize?: Rasterize
  /** Finds the fonts a screenshot needs; the default asks the Fontsource API. Tests replace it. */
  loadScreenshotFonts?: LoadScreenshotFonts
  /** Wraps and measures text; the default shapes with fonts from the Fontsource API. Tests replace it. */
  layoutText?: LayoutText
  /** The bytes of a font file by id, which `export_pdf` embeds; the default has the files the layout loaded. */
  getFontBytes?: (fontId: string) => Uint8Array | undefined
  /** Glyph outlines, which a screenshot draws text with; the default has the fonts the layout loaded. */
  getGlyphOutline?: GetGlyphOutline
  /**
   * The server's live-editing hub. Without it, as in the stdio server, writes go to the file,
   * which the hub of a running editor picks up, and presence is read from the file it writes.
   */
  sync?: DesignoLiveSync
  /** The other accounts whose shared libraries may be read; left out when there is one account. */
  listLibraryOwners?: LibraryAccess['listOwners']
  /**
   * Makes a permission to upload one picture. Left out where the tools can read the agent's files
   * by path, as over stdio, and then `create_image_upload` is not offered.
   */
  createImageUpload?: () => ImageUpload
  /** The name a comment an agent adds is signed with. */
  authorName?: string
  /**
   * Publishes a generated app as a GitHub repository. Left out where no token is set, and then
   * `create_github_app` can only write the project to a folder. Tests replace it.
   */
  publishToGithub?: GithubPublisher
  /**
   * Whether a tool may write to a folder the agent names. Only the local stdio server sets it:
   * on a shared server, a folder path would be a path on the server's own disk.
   */
  canWriteToFolders?: boolean
}

export interface ScreenshotImage {
  mimeType: 'image/png'
  /** Base64-encoded PNG bytes. */
  data: string
}

/** What `export_pdf` answers. */
/** What export_pdf is asked for: the file, and how its pages are prepared for print. */
export interface PdfExportInput {
  fileId: string
  trimMarks?: boolean
  colorSpace?: PdfColorSpace
  theme?: Theme
}

export interface PdfFile {
  mimeType: 'application/pdf'
  /** Base64-encoded PDF bytes. */
  data: string
}

/** What `measure_text` answers: the box a text fills and how it breaks into lines. */
export interface TextMeasurement {
  width: number
  height: number
  lineCount: number
  /** The text of each line, as it breaks. */
  lines: string[]
}

/** An outline of a glyph of a font the layout has loaded; undefined for a font it has not. */
export type GetGlyphOutline = (fontId: string, glyphId: number) => GlyphOutline | undefined

/** The layout, and the bytes and outlines of every font file it has loaded. */
export type NodeLayoutText = LayoutText & {
  getFontBytes: (fontId: string) => Uint8Array | undefined
  getGlyphOutline: GetGlyphOutline
}

/** The text layout and screenshot fonts one account works with, its uploaded fonts included. */
export interface AccountFonts {
  layoutText: NodeLayoutText
  loadScreenshotFonts: LoadScreenshotFonts
}

/** An agent skill the server carries: what it is for and the files it holds. */
/** The files of skill folders: each file's text by `<skill name>/<path in the skill>`. */
export type SkillFiles = Readonly<Record<string, string>>

export interface SkillSummary {
  name: string
  description: string
  /** Paths inside the skill folder, SKILL.md first among them by name order. */
  files: string[]
}

/** One file of a skill, with the other files the skill holds. */
export interface SkillContent {
  name: string
  file: string
  content: string
  files: string[]
}

/** A component copied into a file: the id instances are placed of, and the page the copy is on. */
export interface ImportedComponent {
  componentId: string
  pageId: string
}

/** One page of a file, as `list_pages` shows it. */
export interface PageSummary {
  pageId: string
  name: string
  nodeCount: number
}

/** The pages `copy_pages` made: where each came from and the id it took in the receiving file. */
export interface CopiedPages {
  pages: { sourcePageId: string; pageId: string; name: string }[]
  nodeCount: number
}
