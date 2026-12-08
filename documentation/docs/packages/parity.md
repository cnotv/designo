---
sidebar_position: 12
---

# Parity (`@designo/parity`)

`@designo/parity` guards against drift between the three ways Designo draws a design: the editor's
WebGL renderer, resvg (the MCP screenshots) and the PDF writer. For each effect it draws one small
document three ways and compares the pixels. The guide to running it and reading the report is
[Render parity](../guides/render-parity.md); this page is about how it is built.

## What it does

- `cases.ts` defines the cases: small documents, one per effect (blur, shadow, gradients, blend
  modes and so on).
- `browserSession.ts` and `browser/` open the editor's renderer in headless Chromium through
  Playwright, served by Vite.
- `references.ts` draws each case with resvg (from the SVG export) and with the PDF writer read back
  by pdf.js.
- `compare.ts` counts the pixels that differ beyond a per-channel tolerance; `tolerances.ts` holds
  the allowed share per case. `report.ts` writes `packages/parity/report/index.html`.
- `run.ts` is the entry point and exits with 1 when a renderer drifts.

## How it works

```
case document ─▶ resvg (SVG export) ──┐
              ─▶ WebGL in Chromium ───┼─▶ compare against resvg ─▶ report + exit code
              ─▶ PDF ─▶ pdf.js ───────┘
```

## Libraries

| Library                                                 | Used for                                 |
| ------------------------------------------------------- | ---------------------------------------- |
| `playwright` (pinned `1.63.0`)                          | Headless Chromium for the WebGL renderer |
| `vite`                                                  | Serving the page that runs the renderer  |
| `@resvg/resvg-js`                                       | The reference render                     |
| `pdfjs-dist`                                            | Reading the PDF export back as pixels    |
| `@designo/editor`, `@designo/exporter`, `@designo/core` | The things being compared                |

## Use it on its own

```sh
pnpm test:parity
PARITY_OUT=/tmp/parity-report pnpm test:parity
PARITY_CHROMIUM=/path/to/chromium pnpm test:parity   # when Playwright's own is not installed
```

A new effect gets a case in `cases.ts` and, if it needs a looser bound, an entry in
`tolerances.ts`. The comparison itself is tested without a browser:

```sh
pnpm vitest run packages/parity
```

## Where it is used

In CI, as its own check.

## Known limits

- It needs Chromium, so it is slower than the unit tests and runs separately.
- It compares pixels with a tolerance: it finds drift, not which renderer is right.
