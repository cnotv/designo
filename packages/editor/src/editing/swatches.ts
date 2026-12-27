import type { DesignDocument } from '@designo/core'

const PLAIN_COLOUR = /^#[\da-f]{6}$/

/**
 * Lists the plain colours the file already uses, most used first, so one can be reused without
 * typing it again. Fills and strokes of every page count; gradients and colours with alpha do not.
 * @param document - The whole document.
 * @param limit - How many colours to return at most.
 * @returns Lower case `#rrggbb` values, most used first.
 */
export const collectFileColours = (document: DesignDocument, limit: number): string[] => {
  const counts = Object.values(document.nodes)
    .flatMap((node) => [node.fill, node.stroke])
    .flatMap((colour) =>
      colour && PLAIN_COLOUR.test(colour.toLowerCase()) ? [colour.toLowerCase()] : []
    )
    .reduce<ReadonlyMap<string, number>>(
      (found, colour) => new Map([...found, [colour, (found.get(colour) ?? 0) + 1]]),
      new Map()
    )
  return [...counts.entries()]
    .toSorted((first, second) => second[1] - first[1])
    .slice(0, limit)
    .map(([colour]) => colour)
}

/**
 * Puts a colour first in the list of recently used ones, once.
 * @param recent - The colours used before, newest first.
 * @param colour - The colour just applied.
 * @param limit - How many to keep.
 * @returns The new list.
 */
export const rememberColour = (
  recent: readonly string[],
  colour: string,
  limit: number
): string[] => [colour, ...recent.filter((entry) => entry !== colour)].slice(0, limit)
