import { describe, expect, it } from 'vitest'
import {
  accountStatusRoute,
  countPendingAccounts,
  isAdminRefusal,
  readAccountList,
  readChangedAccount,
  sortAccountsForReview,
  statusBadgeVariant,
  actionsForAccount
} from './accountAdministration.ts'
import type { AccountSummary } from './types.ts'

const summary = (overrides: Partial<AccountSummary> = {}): AccountSummary => ({
  id: 'abc-123',
  email: 'sam@example.com',
  name: 'Sam',
  status: 'pending',
  createdAt: '2026-03-04T10:20:30.000Z',
  isAdmin: false,
  ...overrides
})

describe('accountStatusRoute', () => {
  it('names the status route of one account', () => {
    expect(accountStatusRoute('abc-123')).toBe('/api/admin/accounts/abc-123/status')
  })

  it('encodes an id so it can never add a path segment', () => {
    expect(accountStatusRoute('a/b')).toBe('/api/admin/accounts/a%2Fb/status')
  })
})

describe('readAccountList', () => {
  it('reads the accounts of an answer', () => {
    expect(readAccountList(200, { accounts: [summary()] })).toEqual([summary()])
  })

  it.each([
    ['a refusal', 404, { error: 'Not found' }],
    ['a status other than 200', 500, { accounts: [] }],
    ['a body of the wrong shape', 200, { accounts: 'nope' }],
    ['an unknown status', 200, { accounts: [{ ...summary(), status: 'root' }] }],
    ['no body', 200, undefined]
  ])('reads %s as no list', (_label, status, body) => {
    expect(readAccountList(status, body)).toBeUndefined()
  })
})

describe('readChangedAccount', () => {
  it('reads the account the server answers with', () => {
    expect(readChangedAccount(200, summary({ status: 'approved' }))).toEqual(
      summary({ status: 'approved' })
    )
  })

  it('reads anything else as no account', () => {
    expect(readChangedAccount(409, { error: 'no' })).toBeUndefined()
    expect(readChangedAccount(200, { id: 1 })).toBeUndefined()
  })
})

describe('isAdminRefusal', () => {
  it.each([401, 403, 404])('counts %i as losing the right to manage accounts', (status) => {
    expect(isAdminRefusal(status)).toBe(true)
  })

  it.each([200, 400, 409, 500])('does not count %i', (status) => {
    expect(isAdminRefusal(status)).toBe(false)
  })
})

describe('actionsForAccount', () => {
  it('marks Block as the destructive action', () => {
    const [approve, block] = actionsForAccount(summary({ status: 'pending' }))
    expect(approve).toMatchObject({ action: 'approve', variant: 'outline' })
    expect(block).toMatchObject({ action: 'block', variant: 'destructive' })
  })
})

describe('statusBadgeVariant', () => {
  it('tells the three statuses apart', () => {
    expect(statusBadgeVariant('approved')).toBe('default')
    expect(statusBadgeVariant('pending')).toBe('secondary')
    expect(statusBadgeVariant('blocked')).toBe('destructive')
  })
})

describe('sortAccountsForReview', () => {
  it('does not change the list it is given', () => {
    const accounts = [summary({ id: 'a', status: 'approved' }), summary({ id: 'b' })]
    sortAccountsForReview(accounts)
    expect(accounts.map((account) => account.id)).toEqual(['a', 'b'])
  })
})

describe('countPendingAccounts', () => {
  it('counts the accounts waiting for approval', () => {
    expect(
      countPendingAccounts([
        summary({ status: 'pending' }),
        summary({ status: 'approved' }),
        summary({ status: 'pending' })
      ])
    ).toBe(2)
    expect(countPendingAccounts([])).toBe(0)
  })
})
