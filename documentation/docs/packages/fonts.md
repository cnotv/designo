---
sidebar_position: 6
---

# Fonts (`@designo/fonts`)

No font ships with Designo. `@designo/fonts` finds the font files a text needs, through the
Fontsource API, and reads the tables of TrueType files.

## What it does

- `createFontsourceResolver({ fetch })` builds a lookup from a family and variant to its font
  files (`FontFamilyFiles`), one TrueType file per Unicode subset (Latin, Cyrillic, Devanagari,
  symbols and so on). It answers `undefined` for a family the API does not have.
- `resolveFontFamilies(face, resolve)` resolves a node's whole `fontFamily` list and waits for every
  lookup before reporting a failure, so text is never drawn in a different family than it asks for
  without anyone knowing.
- `loadFontFamilyList` loads the names the API serves, which the editor's font picker and the PDF
  import's font matching use.
- `readFontDescription` reads family, weight and style from a font's `name` and `OS/2` tables (used
  for uploaded fonts); `readCharacterMap`, `readLineMetrics` and `renameFontFamily` read and rename
  inside an SFNT file.
- `withUploadedFonts` and `findUploadedFamily` put a user's uploaded fonts ahead of the API's.
- Code point ranges (`parseCodePointRange`, `isInCodePointRanges`) decide which subset covers a
  character.

## How it works

```
fontFamily list ─▶ listFontCandidates (core) ─▶ resolver ─▶ Fontsource API ─▶ .ttf per subset
uploaded fonts (storage) ─────────────────────────────────▶ ahead of the API
```

The `fetch` is injected, so tests and the MCP server's cache supply their own and nothing here
reaches the network on its own.

## Libraries

| Library                   | Used for                                                   |
| ------------------------- | ---------------------------------------------------------- |
| Fontsource API            | Finding font files (over `fetch`, no client library)       |
| `zod`, `@designo/storage` | Validating the API's answers (the schemas live in storage) |
| `@designo/core`           | Font list parsing and stand-ins                            |

## Use it on its own

```ts
import { createFontsourceResolver, resolveFontFamilies } from '@designo/fonts'

const resolve = createFontsourceResolver({ fetch })
const families = await resolveFontFamilies(
  { fontFamily: 'Lora, serif', fontWeight: 400, fontStyle: 'normal' },
  resolve
)
console.log(families[0]?.files.map((file) => file.url))
```

```sh
pnpm vitest run packages/fonts
```

## Where it is used

`@designo/text` (to load faces for layout), the MCP server (screenshots and PDF export), the
editor's font handling and `/api/fonts`.

## Known limits

- It needs the network for a family it has not seen; callers cache the files.
- Only families Fontsource has, plus uploads.
