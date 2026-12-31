import type { DocumentSummary, FilesPage, FilesPageRequest } from './types.ts'

/** The address segment that stands for "no folder", as in `/folders/-`. */
export const NO_FOLDER_SEGMENT = '-'

const ONLY_DASHES = /^-+$/

/**
 * The address segment of a folder. The placeholder is a single dash, so a folder whose name is
 * only dashes gets one more and stays reachable without colliding with it.
 * @param folder - The folder's name, or undefined for the files in no folder.
 * @returns The segment, before any URL encoding.
 */
export const folderSegment = (folder: string | undefined): string =>
  folder === undefined ? NO_FOLDER_SEGMENT : ONLY_DASHES.test(folder) ? `${folder}-` : folder

/**
 * The folder an address segment names, the inverse of {@link folderSegment}.
 * @param segment - The decoded segment.
 * @returns The folder's name, or undefined for the placeholder, which means no folder.
 */
export const folderFromSegment = (segment: string): string | undefined =>
  segment === NO_FOLDER_SEGMENT ? undefined : ONLY_DASHES.test(segment) ? segment.slice(1) : segment

const byName = (first: DocumentSummary, second: DocumentSummary): number =>
  first.name.localeCompare(second.name)

const byLatest = (first: DocumentSummary, second: DocumentSummary): number =>
  second.updatedAt - first.updatedAt || byName(first, second)

// Files of a folder come first, a folder after folder, so each folder stays whole across pages and
// the files in no folder follow.
const byFolder =
  (inside: (first: DocumentSummary, second: DocumentSummary) => number) =>
  (first: DocumentSummary, second: DocumentSummary): number =>
    first.folder === second.folder
      ? inside(first, second)
      : first.folder === undefined
        ? 1
        : second.folder === undefined
          ? -1
          : first.folder.localeCompare(second.folder)

/**
 * Cuts one page out of the file list: the files whose name contains the query, case ignored, in
 * the order asked for.
 * @param summaries - Every file.
 * @param request - The page, its size, the order, the query and, optionally, one folder.
 * @returns The files on that page and how many match in all.
 */
export const pageDocumentSummaries = (
  summaries: readonly DocumentSummary[],
  request: FilesPageRequest
): FilesPage => {
  const needle = request.query.toLocaleLowerCase()
  const inScope = (summary: DocumentSummary): boolean =>
    request.folder === undefined || summary.folder === folderFromSegment(request.folder)
  const matching = summaries.filter(
    (summary) => inScope(summary) && summary.name.toLocaleLowerCase().includes(needle)
  )
  const start = (request.page - 1) * request.pageSize
  return {
    items: matching
      .toSorted(byFolder(request.sort === 'name' ? byName : byLatest))
      .slice(start, start + request.pageSize),
    total: matching.length,
    page: request.page,
    pageSize: request.pageSize
  }
}
