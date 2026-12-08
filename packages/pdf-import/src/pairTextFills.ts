import type { TextDraw } from './pageDrawing.ts'

const WHITESPACE = /\s/g
const visible = (text: string): string => text.replaceAll(WHITESPACE, '')

/**
 * Finds the colour of each text piece pdf.js reports, from the colour each show-text operator drew
 * in. The two lists cut the same characters differently (pdf.js merges and splits runs), so they
 * are lined up by counting visible characters; if the totals differ they cannot be lined up.
 * @param draws - The operators' colours and characters, in drawing order.
 * @param pieces - The text of each piece pdf.js reports, in its order.
 * @returns The colour of each piece, or undefined when the two do not line up.
 */
export const pairTextFills = (
  draws: readonly TextDraw[],
  pieces: readonly string[]
): string[] | undefined => {
  const fillOfCharacter = draws.flatMap((draw) => [...visible(draw.text)].map(() => draw.fill))
  const counts = pieces.map((piece) => [...visible(piece)].length)
  if (counts.reduce((sum, count) => sum + count, 0) !== fillOfCharacter.length) return undefined
  const starts = counts.map((_count, index) =>
    counts.slice(0, index).reduce((sum, count) => sum + count, 0)
  )
  return starts.map((start) => fillOfCharacter[start] ?? fillOfCharacter.at(-1) ?? '#000000')
}
