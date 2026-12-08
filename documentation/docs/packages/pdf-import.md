---
sidebar_position: 8
---

# PDF import (`@designo/pdf-import`)

`@designo/pdf-import` turns a PDF into an editable design. It reads the file with pdf.js and
returns ordinary `DesignOperation`s, so what it makes goes through the same path as every other
edit: validation, undo and sync. It is used by the `import_pdf` MCP tool and by the editor's
**Import a PDF file** button, and it can be used by itself.

## What it makes

- One **design page** for each PDF page, named `Page N` after the page's place in the PDF.
- On it, one **frame** at 0,0 the size of the PDF page, numbered as that page (`pdfPage`), so the
  file exports to PDF in the same order. A rectangle that covers the page becomes the frame's fill.
- Inside the frame, in this order: **shapes** (rectangles, and every other filled or stroked path
  as a path node), then **pictures** (image nodes), then **text** on top. Drawing order between the
  three kinds is not kept; within a kind it is.
- **Text** is one node for each run of words on a line that share a font, size and colour, with
  the family, weight, style and colour read from the PDF.
- The PDF's title, author, subject and language become the document's metadata.

It does not read scans as text (a scan comes in as one picture), and it reports what it could not
carry over instead of dropping it silently.

## How it works

```
PDF bytes
  │  getImportLimits(free memory)         importLimits.ts     refuse a file that is too big,
  │  chooseChunk(first, last, total)                           cut the pages to one chunk
  ▼
readPdf        pdf.js document ─ for each page, one at a time ─┐
  │            getOperatorList ─▶ readPageDrawing   pageDrawing.ts   shapes, pictures, clipping,
  │                                                                   colours and text colours
  │            getTextContent  ─▶ text pieces, font names           readFontFace, pairTextFills
  ▼
RawPdf         pages of text pieces, shapes and pictures, in page space, measured from the top
  │  importPdf stores each picture through the caller's storePicture
  ▼
buildImportOperations
  │  groupTextRuns        pieces ─▶ runs on a line                  groupTextRuns.ts
  │  shapeFromCommands    path ─▶ rectangle or path data            shapeFromCommands.ts
  │  matchFontFamily      PDF font ─▶ a family the editor loads    matchFontFamily.ts
  ▼
DesignOperation[] + PdfImportReport
```

The parts, in `packages/pdf-import/src/`:

| Module                     | What it does                                                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `importPdf.ts`             | The entry point. Checks the limits, reads the PDF, stores the pictures and builds the operations                                                                 |
| `importLimits.ts`          | `getImportLimits`, `chooseChunk` and `describeFileTooLarge`: how much of a PDF one import takes                                                                  |
| `readPdf.ts`               | The only module that touches pdf.js. Reads one page at a time into plain data (`RawPdf`)                                                                         |
| `pageDrawing.ts`           | Follows pdf.js's operator list: the transform, fill and stroke colours and line width in force, each painted path, each picture, and what cannot be carried over |
| `pairTextFills.ts`         | Gives each text piece the colour it was drawn in, by lining up visible characters, since pdf.js's text content has no colours                                    |
| `fontFace.ts`              | Reads a PDF font name such as `ABCDEF+Helvetica-BoldOblique` into a family, a weight and a style                                                                 |
| `matchFontFamily.ts`       | Matches that family with the families the font API serves                                                                                                        |
| `groupTextRuns.ts`         | Joins the pieces on a line into one text, a piece in another family, size, weight, style or colour a span; keeps columns apart                                   |
| `shapeFromCommands.ts`     | Turns a painted path into a rectangle, or into SVG path data in the space of its own box                                                                         |
| `buildImportOperations.ts` | Pure: turns the raw pages into operations and the report                                                                                                         |
| `png.ts`                   | `@designo/pdf-import/png`: writes RGBA pixels as a PNG with `node:zlib`, for callers that store pictures on a server                                             |
| `fixtures/samplePdf.ts`    | Makes a multi-page PDF for the tests, with `@designo/exporter`                                                                                                   |

Everything except `readPdf.ts` and `png.ts` is pure and has unit tests; `readPdf.ts` is covered by
the round trip tests, which export a document to PDF and import it back.

### Limits and chunks

A big PDF is not read whole. `getImportLimits(freeMemoryBytes)` takes half of the memory the caller
says it can count on and turns it into two numbers: the largest file (8 bytes of memory for each
byte of PDF, at most 21 MB) and the most pages one import reads (24 MB for each page, between 1 and
50). A file over the limit is refused before it is read, naming both sizes. The pages are read one
at a time, never all at once.

`chooseChunk` picks the pages: from `firstPage` (default 1) to `lastPage` (default the end), cut at
the page limit. The report says `firstPage`, `lastPage`, `totalPages` and, while pages remain,
`nextPage`; call again with `firstPage: nextPage` to continue. Page names and numbers come from the
PDF, so chunks line up.

### Fonts

pdf.js does not give a font's family, only its internal name and the file. `readFontFace` reads the
family, weight and style out of the PDF font name. `matchFontFamily` then compares the family with
the names the font API serves (ignoring case, spaces and hyphens, and accepting a longest prefix
such as `OpenSansBold` for `Open Sans`). A font the API cannot serve but Designo has an open
stand-in for (Helvetica, Arial, Times) is left to the editor's own substitution. A family nobody
serves is drawn in its CSS fallback and listed in the report as `fontsNotFound`. Without a family
list nothing is matched and nothing is reported.

## Libraries

| Library                              | Used for                                                                                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pdfjs-dist` (`^6.5.438`)            | Reading the PDF: the operator list, text content, metadata and picture objects. The `legacy` build, which runs in Node and in browsers without top level `await` |
| `@designo/core`                      | The `DesignOperation` and node types, `parseFontFamilyList` and the font stand-in table. The package never writes a document itself                              |
| `node:zlib`                          | Only in `@designo/pdf-import/png`, to compress the PNG that stores a picture                                                                                     |
| `@designo/exporter`, `@designo/text` | Dev only: the tests write a PDF with them and read it back                                                                                                       |

The browser supplies `OffscreenCanvas` to turn pdf.js's decoded bitmaps into pixels; Node's pdf.js
hands over the bytes directly.

## Use it on its own

The package is private to the workspace. From another workspace package, add
`"@designo/pdf-import": "workspace:*"` to its `package.json`.

```ts
import { readFile } from 'node:fs/promises'
import { applyOperations, createDocument } from '@designo/core'
import { importPdf } from '@designo/pdf-import'
import { encodePng } from '@designo/pdf-import/png'

const bytes = new Uint8Array(await readFile('resume.pdf'))
let counter = 0

const { operations, report } = await importPdf(bytes, {
  generateId: (prefix) => `${prefix}-${(counter += 1)}`,
  // An empty page of the document that takes the first PDF page. Leave it out to add pages only.
  reusePageId: 'page',
  // Where a picture of the PDF goes; return the id a node will refer to it by.
  storePicture: async (pixels) => {
    const png = encodePng(pixels)
    return saveSomewhere(png)
  },
  // Memory the import may count on. A server passes os.freemem(); a browser a share of
  // navigator.deviceMemory.
  freeMemoryBytes: 2_000_000_000,
  // Optional: the families the font API serves, to match the PDF's fonts.
  availableFamilies: ['Open Sans', 'Roboto', 'Lora']
})

const result = applyOperations(createDocument('file-1', 'Resume', 'page'), operations)
if (!result.ok) throw new Error(result.error)

console.log(report)
// { pages, firstPage, lastPage, totalPages, nextPage?, texts, shapes, pictures,
//   notImported: ['Page 1: 2 gradients'], fontsNotFound: ['Zapfino'] }
```

In a browser, pass `workerSource` (the URL of pdf.js's worker, for example from
`import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'` in Vite), and encode pictures
with a canvas instead of `encodePng`; the editor's `usePdfImport.ts` is a working example.

To run the package's tests alone:

```sh
pnpm vitest run packages/pdf-import
pnpm --filter @designo/pdf-import type-check
```

## Where it is used

- **MCP:** [`import_pdf`](../guides/mcp.md) in `packages/mcp/src/importPdfTool.ts` creates or opens
  a file, stores pictures as assets and applies the operations through `operationInputSchema`.
- **Editor:** **Import a PDF file** in the export section, see [the editor guide](../guides/editor.md).
  `usePdfImport.ts` commits the operations as one undo step.

## Known limits

- Gradients, image masks, inline pictures, clipping that is not as large as the page, rotated text
  and pictures that cannot be decoded are not imported; each is counted in `notImported`.
- Text colour is paired with text pieces by counting visible characters; when the totals differ,
  every piece takes the most used colour.
- A PDF font is matched by name only. A font with an unhelpful name is drawn in its CSS fallback.
- A scan has no text to read; it comes in as one picture.
