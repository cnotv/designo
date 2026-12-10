import { randomUUID } from 'node:crypto'
import { rename, writeFile } from 'node:fs/promises'

/**
 * Writes a file beside its final name and renames it, so a reader never sees half a file. The
 * temporary name is unique per call: two writes of one path at once, such as the same picture
 * uploaded twice, would otherwise share it and the second rename would find nothing.
 * @param path - Where the file goes.
 * @param content - What it holds.
 * @returns Resolves once the file is in place.
 */
export const writeAtomically = async (
  path: string,
  content: string | Uint8Array
): Promise<void> => {
  const temporary = `${path}.${randomUUID()}.part`
  await writeFile(temporary, content)
  await rename(temporary, path)
}
