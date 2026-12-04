import {
  getLibraryState,
  listLibraryComponents,
  readLibraryComponent,
  type DesignDocument,
  type LibraryComponent,
  type LibrarySource
} from '@designo/core'
import { readAsset, writeAsset } from './assets.ts'
import { listFontFiles, readFontFile, writeFontFile } from './fonts.ts'
import { listDocuments, readDocument } from './store.ts'
import type {
  LibraryAccess,
  LibraryFile,
  LibraryLinks,
  LibraryOwner,
  LibraryStatus
} from './types.ts'

const listOwners = async (access: LibraryAccess): Promise<readonly LibraryOwner[]> =>
  (await access.listOwners?.()) ?? []

const readDocumentsIn = async (directory: string): Promise<DesignDocument[]> => {
  const summaries = await listDocuments(directory)
  return Promise.all(summaries.map(({ id }) => readDocument(directory, id)))
}

const toLibraryFiles = (
  documents: readonly DesignDocument[],
  owner?: LibraryOwner
): LibraryFile[] =>
  documents.flatMap((document) => {
    const components = listLibraryComponents(document)
    if (components.length === 0) return []
    return [
      {
        ...(owner ? { accountId: owner.accountId, ownerName: owner.name } : {}),
        fileId: document.id,
        fileName: document.name,
        components
      }
    ]
  })

/**
 * Lists the files components can be copied from: every file of one's own with a component, and the
 * files other accounts share.
 * @param access - One's own folder and the accounts that may be read.
 * @returns The files, one's own first.
 */
export const listLibraryFiles = async (access: LibraryAccess): Promise<LibraryFile[]> => {
  const own = toLibraryFiles(await readDocumentsIn(access.dataDirectory))
  const shared = await Promise.all(
    (await listOwners(access)).map(async (owner) => {
      const documents = await readDocumentsIn(owner.directory).catch(() => [])
      return toLibraryFiles(
        documents.filter((document) => document.sharedLibrary),
        owner
      )
    })
  )
  return [...own, ...shared.flat()]
}

// The folder of the account a source names, when it may be read at all.
const sourceDirectory = async (
  access: LibraryAccess,
  source: LibrarySource
): Promise<string | undefined> =>
  source.accountId === undefined
    ? access.dataDirectory
    : (await listOwners(access)).find((owner) => owner.accountId === source.accountId)?.directory

const findSource = async (
  access: LibraryAccess,
  source: LibrarySource
): Promise<{ directory: string; component: LibraryComponent } | undefined> => {
  const directory = await sourceDirectory(access, source)
  if (!directory) return undefined
  const document = await readDocument(directory, source.fileId).catch(() => undefined)
  // Another account's file is closed unless its owner shares it, whatever id is asked for.
  if (!document || (source.accountId !== undefined && !document.sharedLibrary)) return undefined
  const component = readLibraryComponent(document, source)
  return component ? { directory, component } : undefined
}

const copyPictures = async (
  from: string,
  to: string,
  component: LibraryComponent
): Promise<void> => {
  const assetIds = [...new Set(component.nodes.flatMap((node) => node.imageAsset ?? []))]
  await Promise.all(
    assetIds.map(async (assetId) => {
      // A picture the source itself has lost is left lost rather than failing the whole copy.
      const asset = await readAsset(from, assetId).catch(() => undefined)
      if (asset) await writeAsset(to, asset.bytes)
    })
  )
}

// Every family a component names, as a CSS-like list may, in lower case.
const namedFamilies = (component: LibraryComponent): ReadonlySet<string> =>
  new Set(
    [...component.nodes, ...component.textStyles]
      .flatMap(({ fontFamily }) => fontFamily.split(','))
      .map((family) => family.replaceAll(/["']/g, '').trim().toLowerCase())
  )

// Only the fonts the component names may leave their account; the others stay private.
const copyFonts = async (
  { from, to }: { from: string; to: string },
  component: LibraryComponent,
  readFontFamily: (bytes: Uint8Array) => string
): Promise<void> => {
  const wanted = namedFamilies(component)
  await Promise.all(
    (await listFontFiles(from)).map(async (fontId) => {
      const bytes = await readFontFile(from, fontId)
      // A file that no longer reads as a font draws nothing, so it is not worth copying.
      const family = await Promise.resolve()
        .then(() => readFontFamily(bytes))
        .catch(() => undefined)
      if (family && wanted.has(family.toLowerCase())) await writeFontFile(to, bytes)
    })
  )
}

/**
 * Reads a component to be copied into one's own files, and brings the pictures and fonts it draws
 * with into one's own folder.
 * @param access - One's own folder and the accounts that may be read.
 * @param source - The file and component.
 * @returns The component, to put into a file with `putLibraryComponent`; rejects when the source
 *   is gone or not shared.
 */
export const fetchLibraryComponent = async (
  access: LibraryAccess,
  source: LibrarySource
): Promise<LibraryComponent> => {
  const found = await findSource(access, source)
  if (!found)
    throw new Error(`Component ${source.componentId} of ${source.fileId} is not available`)
  if (found.directory !== access.dataDirectory) {
    await copyPictures(found.directory, access.dataDirectory, found.component)
    if (access.readFontFamily) {
      const folders = { from: found.directory, to: access.dataDirectory }
      await copyFonts(folders, found.component, access.readFontFamily)
    }
  }
  return found.component
}

/**
 * Says for every copied component whether its source has changed or gone.
 * @param access - One's own folder and the accounts that may be read.
 * @param links - The consuming file's `libraries`.
 * @returns One status per link.
 */
export const getLibraryStatuses = async (
  access: LibraryAccess,
  links: LibraryLinks
): Promise<LibraryStatus[]> =>
  Promise.all(
    Object.entries(links).map(async ([componentId, link]) => ({
      componentId,
      state: getLibraryState(link, (await findSource(access, link.source))?.component),
      source: link.source,
      fileName: link.fileName
    }))
  )
