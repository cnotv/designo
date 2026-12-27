import type { TextCase } from '@designo/core'

export const TEXT_CASE_OPTIONS: readonly {
  value: Exclude<TextCase, 'none'>
  label: string
  sample: string
}[] = [
  { value: 'capitalize', label: 'Title case', sample: 'Aa' },
  { value: 'uppercase', label: 'Uppercase', sample: 'AA' },
  { value: 'lowercase', label: 'Lowercase', sample: 'aa' }
]

/**
 * Reads what a control sent as a letter case; pressing the case that is on sends nothing, which
 * turns the case off.
 * @param raw - What the control sent.
 * @returns The case, or 'none' for anything else, including a deselect.
 */
export const readTextCase = (raw: unknown): TextCase =>
  TEXT_CASE_OPTIONS.find((option) => option.value === raw)?.value ?? 'none'
