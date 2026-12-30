---
sidebar_position: 4
---

# Exporter (`@designo/exporter`)

`@designo/exporter` turns a design into something else: an SVG of any node, code (HTML, Vue, React
or JS), and a PDF in RGB or CMYK. The SVG and code exports are **pure**; the PDF export writes
bytes with pdfkit.

## What it does

- **SVG**: `exportNodeToSvg(document, nodeId, options)` returns the SVG source. Text is laid out by
  the caller's `@designo/text` result, or, with no options, drawn as the node's own font list
  hanging from the top of its box. `getExportBounds` and `hasFilter` help callers size and
  rasterise it.
- **Code**: `exportNodeToCode(document, nodeId, target, options)` returns files for `html`, `vue`,
  `react` or `js`. It builds a tree of elements and a stylesheet (`code/`), so the markup follows
  the layers and auto layout instead of one absolute box per node.
- **Pictures**: `toImageLookups(images)` turns pictures the caller has loaded, by asset id, into
  `getImageHref` (a data URI) for the SVG and `getImageBytes` for the PDF. Without them an image
  node draws as its fill.
- **PDF** (`@designo/exporter/pdf`): `exportDocumentToPdf(document, options)` writes one PDF page per
  design page, with text as real text, glyph outlines where a font cannot be embedded, links, a
  document outline, tags, and colour in RGB or CMYK (`hexToCmyk`).

## How it works

```
DesignDocument ─▶ layout (core) ─▶ visibleRegion: what falls on the page ─▶ SVG string
                                                              │
                                                              └▶ PDF: pdfkit draws the same nodes
```

The PDF path shares the visible-region and glyph-outline helpers with the SVG one, so the two agree
on where things land. The `@designo/parity` package checks that.

## Libraries

| Library         | Used for                                            |
| --------------- | --------------------------------------------------- |
| `pdfkit`        | Writing the PDF: pages, fonts, links, outline, tags |
| `@designo/text` | Line breaking and glyph positions for the PDF       |
| `@designo/core` | The document and its layout                         |

## Use it on its own

```ts
import { exportNodeToCode, exportNodeToSvg } from '@designo/exporter'
import { exportDocumentToPdf } from '@designo/exporter/pdf'

const svg = exportNodeToSvg(document, 'frame-1')
const files = exportNodeToCode(document, 'frame-1', 'vue')
const pdf = await exportDocumentToPdf(document, pdfOptions) // pdfOptions: text layout and font files
```

`pdfOptions` needs `getTextLayout` (a text node's layout from `@designo/text`) and `getFontBytes`
(a font file by id), and optionally `rasterizeNode` for blurred nodes and `getImageBytes` for
pictures; the MCP server's `export_pdf`
tool (`packages/mcp/src/tools.ts`) shows how to build them. See also the
[code export guide](../guides/code-export.md). `exportGithubApp` builds a whole project from a
design; see [Generating an app](../guides/github-app.md).

```sh
pnpm vitest run packages/exporter
```

## Where it is used

The editor's export section, the MCP tools `export_svg`, `export_pdf`, `export_code` and
`get_screenshot` (SVG then resvg), and the ATS check, which reads back the PDF it writes.

## Known limits

- Effects such as blur are drawn per renderer; the PDF rasterises a blurred node.
- Layout guides are not exported.
