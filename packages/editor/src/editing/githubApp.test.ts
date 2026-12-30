import { describe, expect, it } from 'vitest'
import { isValidRepositoryName, suggestRepositoryName } from './githubApp.ts'

describe('suggestRepositoryName', () => {
  it('turns a file name into a repository name', () => {
    expect(suggestRepositoryName('My Shop: landing page')).toBe('my-shop-landing-page')
  })

  it('falls back to a name that is always valid', () => {
    expect(suggestRepositoryName('   ')).toBe('designo-app')
    expect(isValidRepositoryName(suggestRepositoryName('???'))).toBe(true)
  })
})

describe('isValidRepositoryName', () => {
  it('accepts what GitHub accepts', () => {
    expect(isValidRepositoryName('my-shop_2.0')).toBe(true)
  })

  it('refuses spaces, empty names and the names GitHub reserves', () => {
    expect(isValidRepositoryName('my shop')).toBe(false)
    expect(isValidRepositoryName('')).toBe(false)
    expect(isValidRepositoryName('..')).toBe(false)
  })
})
