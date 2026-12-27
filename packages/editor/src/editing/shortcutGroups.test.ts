import { describe, expect, it } from 'vitest'
import { shortcutGroups } from './shortcutGroups.ts'

const keysOf = (isMac: boolean, label: string): string | undefined =>
  shortcutGroups(isMac)
    .flatMap((group) => group.entries)
    .find((entry) => entry.label === label)?.keys

describe('shortcutGroups', () => {
  it('writes command and shift keys the way the platform does', () => {
    expect(keysOf(false, 'Redo')).toBe('Shift+Ctrl+Z')
    expect(keysOf(true, 'Redo')).toBe('⇧⌘Z')
  })

  it('lists no shortcut twice', () => {
    const labels = shortcutGroups(false).flatMap((group) => group.entries.map((e) => e.label))
    expect(new Set(labels).size).toBe(labels.length)
  })
})
