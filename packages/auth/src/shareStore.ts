import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createOpaqueToken } from './oauth/tokens.ts'
import { sharesFileSchema } from './schemas.ts'
import type { Share, ShareStore } from './types.ts'

const SHARES_FILE_NAME = 'shares.json'
const SHARES_FILE_FORMAT_VERSION = 1
// The file holds the links themselves, which the owner has to be able to copy again.
const PRIVATE_FILE_MODE = 0o600

const readShares = async (filePath: string): Promise<readonly Share[]> => {
  const raw = await readFile(filePath, 'utf8').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  })
  return raw === undefined ? [] : sharesFileSchema.parse(JSON.parse(raw)).shares
}

const writeShares = async (filePath: string, shares: readonly Share[]): Promise<void> => {
  await mkdir(path.dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${process.pid}.tmp`
  const contents = { formatVersion: SHARES_FILE_FORMAT_VERSION, shares }
  await writeFile(temporaryPath, `${JSON.stringify(contents, undefined, 2)}\n`, {
    encoding: 'utf8',
    mode: PRIVATE_FILE_MODE
  })
  await rename(temporaryPath, filePath)
}

const isOfFile =
  (accountId: string, fileId: string) =>
  (share: Share): boolean =>
    share.accountId === accountId && share.fileId === fileId

/**
 * Opens the store of view links, `shares.json` in the data folder. Writes go through one queue
 * and land atomically, as the account store's do.
 * @param dataDirectory - Where Designo files live.
 * @returns The store.
 */
export const createShareStore = (dataDirectory: string): ShareStore => {
  const filePath = path.join(dataDirectory, SHARES_FILE_NAME)
  // Settled writes are chained here, and a failed one must not block the next.
  let queueTail: Promise<unknown> = Promise.resolve()

  const modify = <Result>(
    change: (shares: readonly Share[]) => { shares: readonly Share[]; result: Result }
  ): Promise<Result> => {
    const run = queueTail.then(async () => {
      const current = await readShares(filePath)
      const { shares, result } = change(current)
      if (shares !== current) await writeShares(filePath, shares)
      return result
    })
    queueTail = run.catch(() => undefined)
    return run
  }

  return {
    findByToken: async (token) =>
      (await readShares(filePath)).find((share) => share.token === token),
    findByFile: async (accountId, fileId) =>
      (await readShares(filePath)).find(isOfFile(accountId, fileId)),
    enable: (accountId, fileId) =>
      modify((shares) => {
        const existing = shares.find(isOfFile(accountId, fileId))
        if (existing) return { shares, result: existing }
        const created = { token: createOpaqueToken(), accountId, fileId }
        return { shares: [...shares, created], result: created }
      }),
    disable: (accountId, fileId) =>
      modify((shares) => ({
        shares: shares.some(isOfFile(accountId, fileId))
          ? shares.filter((share) => !isOfFile(accountId, fileId)(share))
          : shares,
        result: undefined
      }))
  }
}
