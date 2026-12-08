---
sidebar_position: 5
---

# ATS checks (`@designo/ats`)

`@designo/ats` checks whether a CV or resume survives an applicant tracking system: text that
cannot be extracted, a wrong reading order, text inside images, missing contact details, headings
a parser does not recognise. It is pure over two inputs, the document and the facts a PDF reader
finds in its exported PDF, plus a reader for those facts.

## What it does

- `extractPdfFacts(bytes, workerSource?)` (`@designo/ats/extract`) reads an exported PDF the way a
  pdf.js based parser does and collects positioned text, fonts, metadata and links.
- `checkAts(document, facts)` runs every rule over the document and the facts and returns an
  `AtsReport`: each finding as pass, warn or fail, a count of each, and the text in reading order.
- `checkPdfAts(facts)` runs the rules that need only a PDF, for a PDF made by another program. The
  rules it could not run are listed in `notChecked`, never reported as passed.
- The rules are grouped: text extraction, layout traps (columns, tables), structure (reading order,
  contact details, section headings), and the PDF's own fonts, metadata and links.

## How it works

```
document ──────────────┐
exported PDF ─▶ extractPdfFacts ─▶ PdfFacts ─▶ checkAts ─▶ AtsReport
```

Every rule is a function from the placed nodes and the facts to a list of findings, so a rule is
tested without a PDF when its input is built by hand.

## Libraries

| Library         | Used for                                                |
| --------------- | ------------------------------------------------------- |
| `pdfjs-dist`    | Reading the PDF in `extractPdfFacts` only (`./extract`) |
| `@designo/core` | The document and its layout                             |

Importing `@designo/ats` alone pulls in no pdf.js.

## Use it on its own

```ts
import { checkAts } from '@designo/ats'
import { extractPdfFacts } from '@designo/ats/extract'
import { exportDocumentToPdf } from '@designo/exporter/pdf'

const bytes = await exportDocumentToPdf(document, pdfOptions)
const report = checkAts(document, await extractPdfFacts(bytes))
console.log(report.counts, report.findings)
```

```sh
pnpm vitest run packages/ats
```

## Where it is used

The MCP `check_ats` tool and the editor's ATS check panel.

## Known limits

- It models one parser (`ATS_PARSER`, pdf.js). A real ATS may read the file differently.
- It judges text and structure, not content quality.
