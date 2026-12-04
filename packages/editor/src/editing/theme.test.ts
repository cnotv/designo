import { describe, expect, it } from 'vitest'
import { isThemeChoice, THEME_CHOICES } from './theme.ts'

describe('theme choices', () => {
  it('offers light, dark and the system scheme', () => {
    expect(THEME_CHOICES.map(({ value }) => value)).toEqual(['light', 'dark', 'auto'])
  })

  it('accepts only offered values', () => {
    expect(isThemeChoice('dark')).toBe(true)
    expect(isThemeChoice('sepia')).toBe(false)
    expect(isThemeChoice(undefined)).toBe(false)
  })
})
