const SUBSET_PREFIX = /^[A-Z]{6}\+/
const STYLE_WORDS = /[,-]?(semibold|demibold|bold|italic|oblique|regular|light|black|heavy)/gi
const POSTSCRIPT_SUFFIX = /(PS)?MT$|PS$/

/**
 * Reads a PDF font's name into what Designo draws with: a family, a weight and a style.
 * @param rawName - The BaseFont name, such as `ABCDEF+Helvetica-BoldOblique`.
 * @param genericFamily - pdf.js's guess of serif, sans-serif or monospace, kept as the fallback.
 * @returns A CSS family list, a weight from 100 to 900 and a style.
 */
export const readFontFace = (
  rawName: string,
  genericFamily: string
): { fontFamily: string; fontWeight: number; fontStyle: 'normal' | 'italic' } => {
  const name = rawName.replace(SUBSET_PREFIX, '')
  const fontWeight = /black|heavy/i.test(name)
    ? 900
    : /semibold|demibold/i.test(name)
      ? 600
      : /bold/i.test(name)
        ? 700
        : /light/i.test(name)
          ? 300
          : 400
  const family = name
    .replace(STYLE_WORDS, '')
    .replace(POSTSCRIPT_SUFFIX, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll(/[,_-]+/g, ' ')
    .trim()
  return {
    fontFamily: family ? `${family}, ${genericFamily}` : genericFamily,
    fontWeight,
    fontStyle: /italic|oblique/i.test(name) ? 'italic' : 'normal'
  }
}
