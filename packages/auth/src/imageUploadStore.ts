import { createOpaqueToken, hashToken } from './oauth/tokens.ts'
import type { Clock, ImageUploadStore } from './types.ts'

/** How long an upload token works, in milliseconds: enough to run one command. */
export const IMAGE_UPLOAD_LIFETIME_MILLISECONDS = 300_000
const DEFAULT_MAX_PER_ACCOUNT = 20

interface PendingUpload {
  accountId: string
  expiresAt: number
}

/**
 * Keeps the tokens that let an agent send one picture to its account. In memory on purpose: a
 * token lives five minutes, so a restart costs asking again. Only hashes are kept.
 * @param clock - The current time source.
 * @param maxPerAccount - How many unused tokens an account may hold; its oldest is dropped beyond
 * this.
 * @returns The store.
 */
export const createImageUploadStore = (
  clock: Clock,
  maxPerAccount: number = DEFAULT_MAX_PER_ACCOUNT
): ImageUploadStore => {
  let pending: ReadonlyMap<string, PendingUpload> = new Map()

  const withoutExpired = (): [string, PendingUpload][] => {
    const now = clock()
    return [...pending].filter(([, upload]) => upload.expiresAt > now)
  }

  return {
    issue: (accountId) => {
      const token = createOpaqueToken()
      const live = withoutExpired()
      const own = live.filter(([, upload]) => upload.accountId === accountId)
      const others = live.filter(([, upload]) => upload.accountId !== accountId)
      const entry: [string, PendingUpload] = [
        hashToken(token),
        { accountId, expiresAt: clock() + IMAGE_UPLOAD_LIFETIME_MILLISECONDS }
      ]
      pending = new Map([...others, ...[...own, entry].slice(-maxPerAccount)])
      return token
    },
    redeem: (token) => {
      const live = new Map(withoutExpired())
      const key = hashToken(token)
      const accountId = live.get(key)?.accountId
      pending = new Map([...live].filter(([storedKey]) => storedKey !== key))
      return accountId
    }
  }
}
