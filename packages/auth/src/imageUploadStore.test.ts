import { describe, expect, it } from 'vitest'
import { IMAGE_UPLOAD_LIFETIME_MILLISECONDS, createImageUploadStore } from './imageUploadStore.ts'

describe('createImageUploadStore', () => {
  it('names the account a token was made for, once', () => {
    const store = createImageUploadStore(() => 0)
    const token = store.issue('account-1')
    expect(store.redeem(token)).toBe('account-1')
    expect(store.redeem(token)).toBeUndefined()
  })

  it('keeps the tokens of two accounts apart', () => {
    const store = createImageUploadStore(() => 0)
    const first = store.issue('account-1')
    const second = store.issue('account-2')
    expect(store.redeem(second)).toBe('account-2')
    expect(store.redeem(first)).toBe('account-1')
  })

  it('makes a different unguessable token each time', () => {
    const store = createImageUploadStore(() => 0)
    const tokens = new Set([store.issue('a'), store.issue('a'), store.issue('a')])
    expect(tokens.size).toBe(3)
    expect([...tokens].every((token) => token.length >= 43)).toBe(true)
  })

  it('does not know a token it never made', () => {
    expect(createImageUploadStore(() => 0).redeem('guess')).toBeUndefined()
  })

  it('refuses a token once its lifetime is over', () => {
    const time = { now: 0 }
    const store = createImageUploadStore(() => time.now)
    const onTime = store.issue('account-1')
    const late = store.issue('account-1')
    time.now = IMAGE_UPLOAD_LIFETIME_MILLISECONDS - 1
    expect(store.redeem(onTime)).toBe('account-1')
    time.now = IMAGE_UPLOAD_LIFETIME_MILLISECONDS
    expect(store.redeem(late)).toBeUndefined()
  })

  it('drops the oldest token of an account that asks for too many, and no one else', () => {
    const store = createImageUploadStore(() => 0, 2)
    const other = store.issue('account-2')
    const oldest = store.issue('account-1')
    const middle = store.issue('account-1')
    store.issue('account-1')
    expect(store.redeem(oldest)).toBeUndefined()
    expect(store.redeem(middle)).toBe('account-1')
    expect(store.redeem(other)).toBe('account-2')
  })
})
