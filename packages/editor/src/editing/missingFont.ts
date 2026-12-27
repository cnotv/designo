import {
  DEFAULT_FONT_FAMILY,
  FONT_SUBSTITUTES,
  GENERIC_FONT_FAMILIES,
  parseFontFamilyList
} from '@designo/core'

/**
 * Finds the family a text asks for first when no font of that name can be drawn. A generic family
 * and a font with an open stand-in count as drawn, so only a name nothing serves is reported.
 * @param fontFamily - The text's `fontFamily` list.
 * @param availableFamilies - Every family the font API lists, and the uploaded ones.
 * @returns The first family's name, or undefined when it is available or the list is empty.
 */
export const findMissingFontFamily = (
  fontFamily: string,
  availableFamilies: ReadonlySet<string>
): string | undefined => {
  const [first] = parseFontFamilyList(fontFamily)
  if (first === undefined) return undefined
  const key = first.toLowerCase()
  const served = GENERIC_FONT_FAMILIES[key] ?? FONT_SUBSTITUTES[key] ?? first
  return availableFamilies.has(served.toLowerCase()) ? undefined : first
}

/**
 * Lowercases family names for a lookup that ignores case.
 * @param names - Family names.
 * @returns The set a lookup reads.
 */
export const toFamilyLookup = (names: readonly string[]): ReadonlySet<string> =>
  new Set(names.map((name) => name.toLowerCase()))

/** The family offered in place of a missing one. */
export const REPLACEMENT_FONT_FAMILY = DEFAULT_FONT_FAMILY
