import type {
  DesignDocument,
  LibraryEntry,
  LibraryLink,
  LibrarySource,
  LibraryState
} from '@designo/core'
import type { z } from 'zod'
import type {
  fontsourceFamilyListSchema,
  fileOperationSchema,
  fontsourceFamilySchema,
  uploadedFontSummarySchema
} from './schemas.ts'

export interface DocumentSummary {
  id: string
  name: string
  /** The folder the file is listed under; absent when it is in none. */
  folder?: string
  nodeCount: number
  /** When the file was last saved, in milliseconds since the epoch. */
  updatedAt: number
}

/** The order of a page of files: the most recently saved first, or by name. */
export type FilesSort = 'updated' | 'name'

/** Which page of the file list to answer, with the files whose name contains `query`. */
export interface FilesPageRequest {
  page: number
  pageSize: number
  sort: FilesSort
  query: string
  /** One folder's address segment; `-` is the files in no folder. Absent: every file. */
  folder?: string
}

/** One page of the file list, with how many files match in all. */
export interface FilesPage {
  items: DocumentSummary[]
  total: number
  page: number
  pageSize: number
}

/** An operation as an agent or the editor sends it: a create may leave its id to the server. */
export type OperationInput = z.infer<typeof fileOperationSchema>

export type GenerateId = (prefix: string) => string

/** One raw JSON object, before it is known to match any schema. */
export type RawDocument = Record<string, unknown>

/** Turns a raw document of one format version into the next version up. */
export type MigrationStep = (raw: RawDocument) => RawDocument

/** Migration steps keyed by the version they upgrade from. */
export type MigrationSteps = Readonly<Record<number, MigrationStep>>

export interface AppliedBatch {
  document: DesignDocument
  createdNodeIds: string[]
}

/** A family as the Fontsource API describes it, once validated. */
export type FontsourceFamily = z.infer<typeof fontsourceFamilySchema>

/** A family in the Fontsource list: its id, its name and its category, such as `serif`. */
export type FontsourceFamilySummary = z.infer<typeof fontsourceFamilyListSchema>[number]

/** An uploaded font: its id in the account's font store, and the family, weight and style it declares. */
export type UploadedFontSummary = z.infer<typeof uploadedFontSummarySchema>

/** Another account whose shared libraries may be read. */
export interface LibraryOwner {
  accountId: string
  name: string
  /** The folder that account's files, pictures and fonts live in. */
  directory: string
}

/** Where components may be copied from: every file of one's own, and others' shared ones. */
export interface LibraryAccess {
  dataDirectory: string
  /** The other accounts that may be read; left out on a server with one account. */
  listOwners?: () => Promise<readonly LibraryOwner[]>
  /**
   * Names the family a font file declares, so only the fonts a component draws with leave their
   * account. Left out, no font is copied.
   */
  readFontFamily?: (bytes: Uint8Array) => string
}

/** A file whose components can be copied. */
export interface LibraryFile {
  /** Left out for a file of one's own. */
  accountId?: string
  ownerName?: string
  fileId: string
  fileName: string
  components: LibraryEntry[]
}

/** How one copied component of a file stands against its source. */
export interface LibraryStatus {
  /** The id of the local copy. */
  componentId: string
  state: LibraryState
  source: LibrarySource
  fileName: string
}

export type LibraryLinks = Readonly<Record<string, LibraryLink>>

/** Who made a saved point of a file: the person editing it, or an agent through the API. */
export type VersionAuthor = 'you' | 'agent'

/** A saved point of a file. */
export interface FileVersion {
  id: string
  savedAt: number
  author: VersionAuthor
}
