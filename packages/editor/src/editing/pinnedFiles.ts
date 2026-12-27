import type { DocumentSummary } from '@designo/storage'

/**
 * Splits the Files list into the pinned files and the rest.
 * @param everyFile - Every file the list knows, which the pinned row draws from.
 * @param pageOfFiles - The files of the page being shown.
 * @param pinnedIds - The pinned file ids.
 * @param query - The search text; a pinned file that does not match it is not shown.
 * @returns The pinned files, and the page's files without them.
 */
export const splitPinnedFiles = (
  everyFile: readonly DocumentSummary[],
  pageOfFiles: readonly DocumentSummary[],
  pinnedIds: readonly string[],
  query: string
): { pinned: DocumentSummary[]; rest: DocumentSummary[] } => {
  const wanted = query.trim().toLowerCase()
  return {
    pinned: everyFile.filter(
      (file) => pinnedIds.includes(file.id) && file.name.toLowerCase().includes(wanted)
    ),
    rest: pageOfFiles.filter((file) => !pinnedIds.includes(file.id))
  }
}

/**
 * Pins a file that is not pinned and unpins one that is.
 * @param pinnedIds - The pinned file ids.
 * @param fileId - The file.
 * @returns The new list of pinned ids.
 */
export const togglePinned = (pinnedIds: readonly string[], fileId: string): string[] =>
  pinnedIds.includes(fileId) ? pinnedIds.filter((id) => id !== fileId) : [...pinnedIds, fileId]
