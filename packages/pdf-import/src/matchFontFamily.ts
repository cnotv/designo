import { FONT_SUBSTITUTES, parseFontFamilyList } from '@designo/core'

const MIN_PREFIX_LENGTH = 4

/** What became of a PDF's font: found, drawn by an open stand-in, or not found at all. */
export interface FontMatch {
  fontFamily: string
  status: 'found' | 'substituted' | 'not-found' | 'unchecked'
}

// Names differ in case, spaces and hyphens between a PDF and the font list: "Open Sans" and
// "OpenSans-Regular" are the same family.
const keyOf = (name: string): string => name.toLowerCase().replaceAll(/[^\da-z]/g, '')

/**
 * Matches the family named in a PDF with one the editor can load, so the text is drawn in the font
 * the PDF used instead of a fallback. A name matches when it equals a family or starts with one
 * (`OpenSansBold` starts with `Open Sans`); a font the font API cannot serve but Designo has an
 * open stand-in for counts as substituted. Without a list, nothing can be said.
 * @param fontFamily - The family list read from the PDF's font name, such as `Helvetica, sans-serif`.
 * @param availableFamilies - The family names the font API serves, or undefined when unknown.
 * @returns The list to draw with, and whether the family was found.
 */
export const matchFontFamily = (
  fontFamily: string,
  availableFamilies: readonly string[] | undefined
): FontMatch => {
  const [name = '', ...generics] = parseFontFamilyList(fontFamily)
  if (name === '' || generics.length === 0 || /^(sans-serif|serif|monospace)$/.test(name))
    return { fontFamily, status: 'unchecked' }
  if (FONT_SUBSTITUTES[name.toLowerCase()] !== undefined)
    return { fontFamily, status: 'substituted' }
  if (!availableFamilies) return { fontFamily, status: 'unchecked' }
  const key = keyOf(name)
  const found = availableFamilies
    .filter(
      (family) =>
        keyOf(family) === key ||
        (keyOf(family).length >= MIN_PREFIX_LENGTH && key.startsWith(keyOf(family)))
    )
    .toSorted((first, second) => keyOf(second).length - keyOf(first).length)[0]
  return found
    ? { fontFamily: [`"${found}"`, ...generics].join(', '), status: 'found' }
    : { fontFamily, status: 'not-found' }
}
