const MEGABYTE = 1_048_576
// The file is held as bytes, copied for pdf.js and decoded again: several times its own size.
const MEMORY_PER_FILE_BYTE = 8
// A page's operator list, text and decoded pictures, which a picture heavy page makes large.
const MEMORY_PER_PAGE = 24 * MEGABYTE
const SHARE_OF_FREE_MEMORY = 0.5
const HARD_MAX_FILE_BYTES = 21 * MEGABYTE
const HARD_MAX_PAGES_PER_CHUNK = 50
const MIN_PAGES_PER_CHUNK = 1

/** How much of a PDF one import takes: the file's size, and how many pages at a time. */
export interface ImportLimits {
  maxFileBytes: number
  maxPagesPerChunk: number
}

/**
 * Works out what one import may take from the memory that is free, so a big PDF is refused or cut
 * into chunks instead of exhausting the machine. A file is never accepted above a fixed ceiling,
 * and at least one page is always allowed.
 * @param freeMemoryBytes - Memory the import may count on, as the host reports it.
 * @returns The largest file and the most pages one import takes.
 */
export const getImportLimits = (freeMemoryBytes: number): ImportLimits => {
  const budget = Math.max(0, freeMemoryBytes) * SHARE_OF_FREE_MEMORY
  return {
    maxFileBytes: Math.min(HARD_MAX_FILE_BYTES, Math.floor(budget / MEMORY_PER_FILE_BYTE)),
    maxPagesPerChunk: Math.min(
      HARD_MAX_PAGES_PER_CHUNK,
      Math.max(MIN_PAGES_PER_CHUNK, Math.floor(budget / MEMORY_PER_PAGE))
    )
  }
}

/**
 * Picks the pages one import reads: from the first asked for, as many as the limit allows.
 * @param request - The first and last page asked for, counted from 1; both optional.
 * @param totalPages - The pages the PDF has.
 * @param limits - What one import may take.
 * @returns The pages to read and the page to continue from, if any are left.
 */
export const chooseChunk = (
  request: { firstPage?: number; lastPage?: number },
  totalPages: number,
  limits: ImportLimits
): { firstPage: number; lastPage: number; nextPage?: number } => {
  const firstPage = Math.min(Math.max(request.firstPage ?? 1, 1), totalPages)
  const asked = Math.min(request.lastPage ?? totalPages, totalPages)
  const lastPage = Math.max(firstPage, Math.min(asked, firstPage + limits.maxPagesPerChunk - 1))
  return { firstPage, lastPage, ...(lastPage < totalPages ? { nextPage: lastPage + 1 } : {}) }
}

/**
 * Says why a file is too big for this machine, or nothing when it fits.
 * @param fileBytes - The size of the PDF.
 * @param limits - What one import may take.
 * @returns A sentence a person can act on, or undefined.
 */
export const describeFileTooLarge = (
  fileBytes: number,
  limits: ImportLimits
): string | undefined =>
  fileBytes > limits.maxFileBytes
    ? `The PDF is ${Math.ceil(fileBytes / MEGABYTE)} MB and this machine's free memory allows ${Math.floor(limits.maxFileBytes / MEGABYTE)} MB; split the PDF into smaller files and import each.`
    : undefined
