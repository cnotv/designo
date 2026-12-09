import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import {
  DATA_DIRECTORY_ENVIRONMENT_VARIABLE,
  DEFAULT_DATA_DIRECTORY_NAME,
  type DesignDocument
} from '@designo/core'
import { parseStoredDocument } from './migrations.ts'
import { fileIdSchema } from './schemas.ts'
import type { DocumentSummary } from './types.ts'

const DOCUMENT_EXTENSION = '.designo.json'

/**
 * Works out where Designo files live: the environment variable if set, else a folder in home.
 * @param environment - The process environment.
 * @returns Absolute path of the data directory.
 */
export const resolveDataDirectory = (environment: NodeJS.ProcessEnv): string =>
  path.resolve(
    environment[DATA_DIRECTORY_ENVIRONMENT_VARIABLE] ??
      path.join(homedir(), DEFAULT_DATA_DIRECTORY_NAME)
  )

// The id becomes a file name, so it is validated before it can reach the file system.
const documentPath = (dataDirectory: string, fileId: string): string =>
  path.join(dataDirectory, `${fileIdSchema.parse(fileId)}${DOCUMENT_EXTENSION}`)

/**
 * Reads one document, upgrading an older file to the current format and validating it.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - Id of the file to read.
 * @returns The document.
 */
export const readDocument = async (
  dataDirectory: string,
  fileId: string
): Promise<DesignDocument> => {
  const raw = await readFile(documentPath(dataDirectory, fileId), 'utf8')
  return parseStoredDocument(JSON.parse(raw))
}

/**
 * Reads when a document was last written, so a watcher can tell another process changed it.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - Id of the file.
 * @returns The modification time in milliseconds, or undefined when the file is gone.
 */
export const readDocumentStamp = async (
  dataDirectory: string,
  fileId: string
): Promise<number | undefined> =>
  stat(documentPath(dataDirectory, fileId)).then(
    (stats) => stats.mtimeMs,
    () => undefined
  )

/**
 * Writes a document atomically, so a reader never sees half a file.
 * @param dataDirectory - Where Designo files live.
 * @param document - The document to save.
 * @returns Resolves once the file is in place.
 */
export const writeDocument = async (
  dataDirectory: string,
  document: DesignDocument
): Promise<void> => {
  await mkdir(dataDirectory, { recursive: true })
  const targetPath = documentPath(dataDirectory, document.id)
  const temporaryPath = `${targetPath}.${process.pid}.tmp`
  await writeFile(temporaryPath, `${JSON.stringify(document, undefined, 2)}\n`, 'utf8')
  await rename(temporaryPath, targetPath)
}

type CachedSummary = { stamp: string; summary: DocumentSummary | undefined }

// The editor lists files every second, and reading every whole document each time grows with the
// data directory until listing takes longer than the poll; only files whose stamp changed are read.
// Held like a ref and replaced whole, never changed in place.
const summaryCaches: { value: ReadonlyMap<string, ReadonlyMap<string, CachedSummary>> } = {
  value: new Map()
}

const summarize = (document: DesignDocument, updatedAt: number): DocumentSummary => ({
  id: document.id,
  name: document.name,
  nodeCount: Object.keys(document.nodes).length,
  updatedAt
})

const readCachedSummary = async (
  dataDirectory: string,
  fileId: string,
  cache: ReadonlyMap<string, CachedSummary> | undefined
): Promise<[string, CachedSummary] | undefined> => {
  const stats = await stat(documentPath(dataDirectory, fileId)).catch(() => undefined)
  if (!stats) return undefined
  const stamp = `${stats.mtimeMs}:${stats.size}`
  const cached = cache?.get(fileId)
  if (cached?.stamp === stamp) return [fileId, cached]
  const document = await readDocument(dataDirectory, fileId).catch(() => undefined)
  return [fileId, { stamp, summary: document && summarize(document, Math.round(stats.mtimeMs)) }]
}

/**
 * Lists every document in the data directory, reading again only the files changed since the last
 * listing.
 * @param dataDirectory - Where Designo files live.
 * @returns A summary of each readable document, sorted by name.
 */
export const listDocuments = async (dataDirectory: string): Promise<DocumentSummary[]> => {
  await mkdir(dataDirectory, { recursive: true })
  const fileNames = await readdir(dataDirectory)
  const fileIds = fileNames
    .filter((fileName) => fileName.endsWith(DOCUMENT_EXTENSION))
    .map((fileName) => fileName.slice(0, -DOCUMENT_EXTENSION.length))
    .filter((fileId) => fileIdSchema.safeParse(fileId).success)
  const cache = summaryCaches.value.get(dataDirectory)
  const entries = await Promise.all(
    fileIds.map((fileId) => readCachedSummary(dataDirectory, fileId, cache))
  )
  const freshCache = new Map(
    entries.filter((entry): entry is [string, CachedSummary] => entry !== undefined)
  )
  summaryCaches.value = new Map([...summaryCaches.value, [dataDirectory, freshCache]])
  return [...freshCache.values()]
    .flatMap(({ summary }) => (summary ? [summary] : []))
    .toSorted((first, second) => first.name.localeCompare(second.name))
}

/**
 * Deletes one document.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - Id of the file to delete.
 * @returns Resolves once the file is gone; rejects with ENOENT when it never existed.
 */
export const deleteDocument = async (dataDirectory: string, fileId: string): Promise<void> => {
  await rm(documentPath(dataDirectory, fileId))
}
