import { mkdir, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import type { DesignDocument } from '@designo/core'
import { parseStoredDocument } from './migrations.ts'
import { fileIdSchema } from './schemas.ts'
import type { FileVersion, VersionAuthor } from './types.ts'
import { writeAtomically } from './writeAtomically.ts'

/** How long edits by one author share a saved point: the next save after it starts a new one. */
export const VERSION_INTERVAL_MILLISECONDS = 10 * 60_000
const MAX_VERSIONS = 50
const VERSIONS_DIRECTORY = '.versions'
const VERSION_EXTENSION = '.designo.json'
const VERSION_ID = /^(\d+)-(you|agent)$/

// The directory is named by a validated file id, so it cannot leave the versions folder.
const versionsDirectory = (dataDirectory: string, fileId: string): string =>
  path.join(dataDirectory, VERSIONS_DIRECTORY, fileIdSchema.parse(fileId))

const toVersion = (fileName: string): FileVersion | undefined => {
  const match = VERSION_ID.exec(fileName.slice(0, -VERSION_EXTENSION.length))
  const [, savedAt, author] = match ?? []
  return fileName.endsWith(VERSION_EXTENSION) && savedAt && (author === 'you' || author === 'agent')
    ? { id: `${savedAt}-${author}`, savedAt: Number(savedAt), author }
    : undefined
}

/**
 * Lists a file's saved points, newest first.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - Id of the file.
 * @returns Its versions; none for a file that was never recorded.
 */
export const listVersions = async (
  dataDirectory: string,
  fileId: string
): Promise<FileVersion[]> => {
  const fileNames = await readdir(versionsDirectory(dataDirectory, fileId)).catch(() => [])
  return fileNames
    .flatMap((fileName) => toVersion(fileName) ?? [])
    .toSorted((first, second) => second.savedAt - first.savedAt)
}

/**
 * Reads a saved point back as the document it held.
 * @param dataDirectory - Where Designo files live.
 * @param fileId - Id of the file.
 * @param versionId - The version's id, as `listVersions` gave it.
 * @returns The document, upgraded to the current format.
 */
export const readVersion = async (
  dataDirectory: string,
  fileId: string,
  versionId: string
): Promise<DesignDocument> => {
  if (!VERSION_ID.test(versionId)) throw new Error('Unknown version')
  const raw = await readFile(
    path.join(versionsDirectory(dataDirectory, fileId), `${versionId}${VERSION_EXTENSION}`),
    'utf8'
  )
  return parseStoredDocument(JSON.parse(raw))
}

/**
 * Keeps a saved point of a document after a save: when there is none yet, when the newest is older
 * than the interval, or when a different author made it. The oldest go beyond fifty. A failure to
 * record never fails the save it follows.
 * @param dataDirectory - Where Designo files live.
 * @param document - The document as just saved.
 * @param author - Who saved it.
 * @param now - The time of the save, in milliseconds.
 * @returns Resolves once the point is kept or skipped.
 */
export const recordVersion = async (
  dataDirectory: string,
  document: DesignDocument,
  author: VersionAuthor,
  now: number
): Promise<void> => {
  try {
    const existing = await listVersions(dataDirectory, document.id)
    const [newest] = existing
    const isCurrent =
      newest !== undefined &&
      newest.author === author &&
      now - newest.savedAt < VERSION_INTERVAL_MILLISECONDS
    if (isCurrent) return
    const directory = versionsDirectory(dataDirectory, document.id)
    await mkdir(directory, { recursive: true })
    await writeAtomically(
      path.join(directory, `${now}-${author}${VERSION_EXTENSION}`),
      `${JSON.stringify(document, undefined, 2)}\n`
    )
    await Promise.all(
      [{ id: `${now}-${author}` }, ...existing]
        .slice(MAX_VERSIONS)
        .map((old) => rm(path.join(directory, `${old.id}${VERSION_EXTENSION}`), { force: true }))
    )
  } catch {
    // A saved point is a convenience; the save it follows has already succeeded.
  }
}
