import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const componentsDirectory = path.dirname(import.meta.dirname)

const arrowTags = readdirSync(componentsDirectory, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.vue'))
  .flatMap((file) =>
    [
      ...readFileSync(path.join(componentsDirectory, file), 'utf8').matchAll(
        /<\w*Arrow\b[^]*?<\/\w*Arrow>|<\w*Arrow\b[^]*?\/>/g
      )
    ].map(([tag]) => ({ file, tag }))
  )

describe('popup arrows', () => {
  it('exist, so the rule below is checking something', () => {
    expect(arrowTags.length).toBeGreaterThan(0)
  })

  // Dark mode extensions recolour backgrounds and SVG fills by different rules, so an arrow filled
  // as SVG comes out in another colour than the body it points from.
  it.each(arrowTags)('takes its colour from a background in $file', ({ tag }) => {
    expect(tag).not.toMatch(/\bfill-|\bfill=/)
    expect(tag).toMatch(/as-child/)
    expect(tag).toMatch(/\bbg-/)
  })
})
