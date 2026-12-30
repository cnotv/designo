import type { DocumentSummary, FilesPage, FilesPageRequest } from './types.ts'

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
 * @param request - The page, its size, the order and the query.
 * @returns The files on that page and how many match in all.
 */
export const pageDocumentSummaries = (
  summaries: readonly DocumentSummary[],
  request: FilesPageRequest
): FilesPage => {
  const needle = request.query.toLocaleLowerCase()
  const matching = summaries.filter((summary) => summary.name.toLocaleLowerCase().includes(needle))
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
