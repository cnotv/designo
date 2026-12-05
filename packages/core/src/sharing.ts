import { parseFontFamilyList } from './fontFamilies.ts'
import type { DesignDocument } from './types.ts'

/**
 * Makes the copy of a file that someone with its view link gets: the design itself, without the
 * notes people left on it or the records of where its components came from.
 * @param document - The stored file.
 * @returns The file without comments, library records and the shared library switch.
 */
export const toSharedDocument = (document: DesignDocument): DesignDocument => {
  const { comments: _comments, libraries: _libraries, sharedLibrary: _shared, ...shown } = document
  return shown
}

// Walks the whole document, so nodes, text spans and text styles are all covered by the one key.
const listValuesOfKey = (document: DesignDocument, wantedKey: string): string[] => {
  let found: readonly string[] = []
  JSON.stringify(document, (key, value: unknown) => {
    if (key === wantedKey && typeof value === 'string') found = [...found, value]
    return value
  })
  return [...found]
}

/**
 * Lists the pictures a file uses, which are all that its view link may fetch.
 * @param document - The file.
 * @returns The asset ids.
 */
export const listSharedAssetIds = (document: DesignDocument): Set<string> =>
  new Set(listValuesOfKey(document, 'imageAsset'))

/**
 * Lists the font families a file names, which bound the uploaded fonts its view link may fetch.
 * @param document - The file.
 * @returns The family names in lower case.
 */
export const listSharedFontFamilies = (document: DesignDocument): Set<string> =>
  new Set(
    listValuesOfKey(document, 'fontFamily')
      .flatMap(parseFontFamilyList)
      .map((family) => family.toLowerCase())
  )
