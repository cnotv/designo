import { escapeHtml } from './consentPage.ts'
import type { SharePreview } from './types.ts'

const metaTag = (attribute: 'name' | 'property', key: string, content: string): string =>
  `<meta ${attribute}="${key}" content="${escapeHtml(content)}">`

/**
 * Writes a shared file's name and picture into the editor's page, as the tags a chat or a social
 * network reads for its link preview. They have to come from the server: previews run no script.
 * @param html - The editor's page, with a title and a closing head tag.
 * @param preview - What the link shows.
 * @returns The page with its title replaced and the tags at the end of its head.
 */
export const addSharePreview = (html: string, preview: SharePreview): string => {
  const description = 'A design shared with Designo. Open the link to look at it.'
  const tags = [
    metaTag('name', 'description', description),
    metaTag('property', 'og:type', 'website'),
    metaTag('property', 'og:site_name', 'Designo'),
    metaTag('property', 'og:title', preview.name),
    metaTag('property', 'og:description', description),
    metaTag('property', 'og:url', preview.url),
    metaTag('property', 'og:image', preview.imageUrl),
    metaTag('property', 'og:image:alt', `The first page of ${preview.name}`),
    metaTag('name', 'twitter:card', 'summary_large_image')
  ]
  // Replaced through functions, since `$&` in a file's name would otherwise be read as a pattern.
  return html
    .replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(preview.name)} | Designo</title>`)
    .replace('</head>', () => `  ${tags.join('\n    ')}\n  </head>`)
}
