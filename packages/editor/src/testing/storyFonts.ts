// Stands in for the Fontsource API and its files, so a story that needs real glyphs, as a PDF
// does, works without the network.
import interUrl from '../../../text/src/fixtures/Inter-Regular.subset.ttf?url'
import type { ServerAnswers } from './types.ts'

const FILE_URL = 'https://fonts.example.test/inter.ttf'

const inter = {
  id: 'inter',
  family: 'Inter',
  subsets: ['latin'],
  weights: [400],
  styles: ['normal'],
  unicodeRange: { latin: 'U+0000-00FF' },
  variants: { '400': { normal: { latin: { url: { woff2: FILE_URL } } } } }
}

/** The answers that hand the editor's default font over. */
export const interFont: ServerAnswers = {
  'GET https://api.fontsource.org/v1/fonts/inter': () => Response.json(inter),
  [`GET ${FILE_URL}`]: () => fetch(interUrl)
}
