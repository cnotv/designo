import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { GithubTokenStore } from './types.ts'

const TOKENS_FILE_NAME = 'github-tokens.json'
const TOKENS_FILE_FORMAT_VERSION = 1
// The file holds the tokens themselves: only the server's user may read it.
const PRIVATE_FILE_MODE = 0o600

const tokensFileSchema = z.object({
  formatVersion: z.literal(TOKENS_FILE_FORMAT_VERSION),
  tokens: z.record(z.string(), z.string())
})

type Tokens = Readonly<Record<string, string>>

const readTokens = async (filePath: string): Promise<Tokens> => {
  const raw = await readFile(filePath, 'utf8').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  })
  return raw === undefined ? {} : tokensFileSchema.parse(JSON.parse(raw)).tokens
}

const writeTokens = async (filePath: string, tokens: Tokens): Promise<void> => {
  await mkdir(path.dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${process.pid}.tmp`
  const contents = { formatVersion: TOKENS_FILE_FORMAT_VERSION, tokens }
  await writeFile(temporaryPath, `${JSON.stringify(contents, undefined, 2)}\n`, {
    encoding: 'utf8',
    mode: PRIVATE_FILE_MODE
  })
  await rename(temporaryPath, filePath)
}

/**
 * Opens the store of GitHub tokens, `github-tokens.json` in the data folder, one for each
 * account. Writes go through one queue and land atomically, as the share store's do.
 * @param dataDirectory - Where Designo files live.
 * @returns The store.
 */
export const createGithubTokenStore = (dataDirectory: string): GithubTokenStore => {
  const filePath = path.join(dataDirectory, TOKENS_FILE_NAME)
  // Settled writes are chained here, and a failed one must not block the next.
  let queueTail: Promise<unknown> = Promise.resolve()

  const modify = (change: (tokens: Tokens) => Tokens): Promise<void> => {
    const run = queueTail.then(async () =>
      writeTokens(filePath, change(await readTokens(filePath)))
    )
    queueTail = run.catch(() => undefined)
    return run
  }

  return {
    find: async (accountId) => (await readTokens(filePath))[accountId],
    save: (accountId, token) => modify((tokens) => ({ ...tokens, [accountId]: token })),
    remove: (accountId) =>
      modify((tokens) =>
        Object.fromEntries(Object.entries(tokens).filter(([id]) => id !== accountId))
      )
  }
}
