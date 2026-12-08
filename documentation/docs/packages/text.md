---
sidebar_position: 7
---

# Text layout (`@designo/text`)

`@designo/text` lays text out: it breaks it into lines, shapes it into glyphs with HarfBuzz, orders
bidirectional runs and measures the box. The editor, the MCP server and the PDF exporter share it,
so a text breaks at the same place everywhere.

## What it does

- `layoutText(input, shaper, spanShapers)` returns the lines with their glyphs and the width and
  height of the text box. Line breaking (`lineBreaking.ts`) finds break chunks and graphemes;
  letter spacing, line height, alignment and spans of different faces are honoured.
- `createTextShaper` and `createHarfBuzzShapingFont` shape a string with a loaded font.
- Bidirectional text: `detectBaseDirection`, `resolveBidiLevels`, `getVisualOrder`.
- Font handling: `createFontLibrary` loads faces, `compileFontCatalog` and `splitIntoFontRuns` pick
  a font per character across the font list, falling back through it.
- `createTextEngine({ library })` caches layouts so panning and zooming never shape again, and
  answers `undefined` for anything it cannot do (fonts still loading, a missing family, no
  WebAssembly), so the caller can draw that text the Canvas 2D way.
- `loadTextLayout(runtime, request)` is the awaiting version for code with no canvas, such as the
  MCP server.
- `getTextBaselineOffset` gives where the first baseline sits.

## How it works

```
text + font list ─▶ font runs (per character coverage) ─▶ bidi order ─▶ HarfBuzz shaping
        └────────────────▶ line breaking against the box width ─▶ TextLayout (lines, glyphs, size)
```

## Libraries

| Library          | Used for                                            |
| ---------------- | --------------------------------------------------- |
| `harfbuzzjs`     | Shaping, as WebAssembly, in the browser and in Node |
| `@designo/fonts` | Finding the font files a request needs              |
| `@designo/core`  | The text properties and span types                  |

Test fonts for other packages come from `@designo/text/fixtures`.

## Use it on its own

```ts
import {
  createFontLibrary,
  createTextEngine,
  loadTextLayout,
  toTextLayoutRequest
} from '@designo/text'

// resolveFamily finds a family's files (see @designo/fonts); store holds the loaded bytes.
const library = createFontLibrary({ resolveFamily, store })
const runtime = { library, engine: createTextEngine({ library }) }
const layout = await loadTextLayout(runtime, toTextLayoutRequest(textNode))
console.log(layout?.height)
```

`packages/mcp/src/textLayout.ts` is a complete Node example; the editor's
`rendering/text/` is the browser one.

```sh
pnpm vitest run packages/text
```

## Where it is used

The editor's canvas, text measuring and screenshots in the MCP server, and the PDF exporter.

## Known limits

- It shapes with HarfBuzz when WebAssembly is available; otherwise the editor falls back to the
  browser's own text drawing.
- A character none of the fonts covers makes the layout undefined rather than drawing a box.
