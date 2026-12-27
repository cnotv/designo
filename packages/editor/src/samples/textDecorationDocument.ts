import type { DesignDocument, DesignNodePatch } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

const LEFT = 40
const FIRST_ROW = 100
const ROW_STEP = 56

const line = (id: string, name: string, row: number, properties: DesignNodePatch) => ({
  id,
  type: 'text' as const,
  properties: {
    name,
    x: LEFT,
    y: FIRST_ROW + row * ROW_STEP,
    width: 320,
    height: 36,
    fontSize: 24,
    fill: '#111111',
    ...properties
  }
})

/**
 * Builds the sample for underline, strikethrough and letter case: a text underlined, a price struck
 * through, and a text each in upper, lower and title case, to select and change.
 * @returns The sample document.
 */
export const createTextDecorationDocument = (): DesignDocument =>
  buildSample(
    'file-8e2b5d71',
    'Sample: text lines and case',
    'Select a text, use the row above Font',
    [
      line('underlined', 'Underlined', 0, { text: 'Sale ends Sunday', underline: true }),
      line('struck', 'Struck through', 1, { text: '$49', strikethrough: true, fill: '#777777' }),
      line('upper', 'Uppercase', 2, { text: 'typed in lower case', textCase: 'uppercase' }),
      line('lower', 'Lowercase', 3, { text: 'TYPED IN UPPER CASE', textCase: 'lowercase' }),
      line('capitalised', 'Title case', 4, {
        text: 'every word starts big',
        textCase: 'capitalize'
      })
    ]
  )
