import type { PaletteEntry } from './types.ts'

const MAX_ENTRIES = 30
const GROUP_ORDER: readonly PaletteEntry['group'][] = ['Actions', 'Pages', 'Layers']

const rank = (entry: PaletteEntry, words: readonly string[]): number | undefined => {
  const label = entry.label.toLowerCase()
  if (!words.every((word) => label.includes(word))) return undefined
  return label.startsWith(words[0] ?? '') ? 0 : 1
}

/**
 * Narrows the palette to what a search names: every word of it in the label, in any order. A label
 * that starts with the first word comes before one that only contains it; actions come before
 * pages and pages before layers.
 * @param entries - Everything the palette can run.
 * @param query - What was typed.
 * @returns At most 30 entries, in the order to show them.
 */
export const searchPalette = (entries: readonly PaletteEntry[], query: string): PaletteEntry[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return entries
    .flatMap((entry) => {
      const score = rank(entry, words)
      return score === undefined ? [] : [{ entry, score }]
    })
    .toSorted(
      (first, second) =>
        first.score - second.score ||
        GROUP_ORDER.indexOf(first.entry.group) - GROUP_ORDER.indexOf(second.entry.group)
    )
    .slice(0, MAX_ENTRIES)
    .map(({ entry }) => entry)
}
