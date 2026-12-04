import type { ThemeChoice, ThemeOption } from './types.ts'

export const THEME_CHOICES: readonly ThemeOption[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'System' }
]

/**
 * Tells whether a value picked in the theme menu is one the editor offers.
 * @param value The picked value.
 * @returns True for light, dark or auto.
 */
export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  THEME_CHOICES.some((choice) => choice.value === value)
