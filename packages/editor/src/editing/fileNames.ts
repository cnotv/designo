import type { DesignOperation } from '@designo/core'
import type { DocumentSummary } from '@designo/storage'

const UNTITLED_NAME = 'Untitled'

/**
 * Names a new file `Untitled`, or `Untitled 2`, `Untitled 3` and so on when that name is taken,
 * so files made one after another can be told apart in the list.
 * @param existingNames - The names of the files already in the list.
 * @returns The first free name.
 */
export const nextUntitledFileName = (existingNames: readonly string[]): string => {
  const taken = new Set(existingNames)
  const firstFreeNumber = (candidate: number): number =>
    taken.has(`${UNTITLED_NAME} ${candidate}`) ? firstFreeNumber(candidate + 1) : candidate
  return taken.has(UNTITLED_NAME) ? `${UNTITLED_NAME} ${firstFreeNumber(2)}` : UNTITLED_NAME
}

/**
 * Turns what was typed into a file's name field into a rename, or nothing when the name is blank
 * or unchanged, so leaving the field as it was saves nothing.
 * @param currentName - The file's name now.
 * @param typedName - What was typed.
 * @returns The rename operation, or undefined when there is nothing to save.
 */
export const renameOperationFor = (
  currentName: string,
  typedName: string
): Extract<DesignOperation, { kind: 'renameDocument' }> | undefined => {
  const name = typedName.trim()
  return name === '' || name === currentName ? undefined : { kind: 'renameDocument', name }
}

/**
 * Shows a new name in the file list before the server has saved it.
 * @param summaries - The file list.
 * @param fileId - The renamed file.
 * @param name - Its new name.
 * @returns The list with that file renamed.
 */
export const renameSummary = (
  summaries: readonly DocumentSummary[],
  fileId: string,
  name: string
): DocumentSummary[] =>
  summaries.map((summary) => (summary.id === fileId ? { ...summary, name } : summary))

/**
 * Names the file a PDF is imported into after the PDF, without its extension.
 * @param pdfName - The PDF's file name.
 * @returns The name, or undefined when nothing is left, so the file is called "Untitled".
 */
export const fileNameOfPdf = (pdfName: string): string | undefined =>
  pdfName.replace(/\.pdf$/i, '').trim() || undefined

/**
 * Turns the folder typed or picked for a file into an operation, or nothing when the file is
 * already there, so choosing the folder it is in saves nothing.
 * @param currentFolder - The folder the file is in now, if any.
 * @param typedFolder - The folder name; blank takes the file out of its folder.
 * @returns The operation, or undefined when there is nothing to save.
 */
export const folderOperationFor = (
  currentFolder: string | undefined,
  typedFolder: string
): Extract<DesignOperation, { kind: 'setDocumentFolder' }> | undefined => {
  const folder = typedFolder.trim()
  return folder === (currentFolder ?? '') ? undefined : { kind: 'setDocumentFolder', folder }
}

/**
 * Shows a file in its new folder in the list before the server has saved it.
 * @param summaries - The file list.
 * @param fileId - The moved file.
 * @param folder - Its folder; blank for none.
 * @returns The list with that file moved.
 */
export const moveSummaryToFolder = (
  summaries: readonly DocumentSummary[],
  fileId: string,
  folder: string
): DocumentSummary[] =>
  summaries.map((summary) =>
    summary.id === fileId ? { ...summary, folder: folder === '' ? undefined : folder } : summary
  )

/**
 * The folders the files are in, once each and by name.
 * @param summaries - The file list.
 * @returns The folder names.
 */
export const listFolders = (summaries: readonly DocumentSummary[]): string[] =>
  [...new Set(summaries.flatMap((summary) => (summary.folder ? [summary.folder] : [])))].toSorted(
    (first, second) => first.localeCompare(second)
  )

/**
 * The ids of the files in a folder, across the whole list.
 * @param summaries - The file list.
 * @param folder - The folder name.
 * @returns The ids, in list order.
 */
export const fileIdsInFolder = (summaries: readonly DocumentSummary[], folder: string): string[] =>
  summaries.filter((summary) => summary.folder === folder).map((summary) => summary.id)

/**
 * Opens a closed folder and closes an open one; folders start closed.
 * @param openFolders - The names of the open folders.
 * @param folder - The folder to toggle.
 * @returns The new list of open folders.
 */
export const toggleFolderOpen = (openFolders: readonly string[], folder: string): string[] =>
  openFolders.includes(folder)
    ? openFolders.filter((name) => name !== folder)
    : [...openFolders, folder]

/**
 * Carries the open mark of a renamed folder to its new name, and drops the old one.
 * @param openFolders - The names of the open folders.
 * @param from - The old folder name.
 * @param to - The new folder name.
 * @returns The new list of open folders.
 */
export const renameOpenFolder = (
  openFolders: readonly string[],
  from: string,
  to: string
): string[] =>
  openFolders.includes(from)
    ? [...new Set([...openFolders.filter((name) => name !== from), to])]
    : [...openFolders]
