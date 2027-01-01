---
sidebar_position: 11
---

# Editor (`@designo/editor`)

`@designo/editor` is the Vue 3 app: the canvas, the tools, the layers and properties panels, and
the production server that serves it with the API, sync and MCP endpoint. Using it is covered in
[the editor guide](../guides/editor.md); this page is about how it is built.

## What it holds

- `src/editing/`: **pure** editor logic with unit tests: viewport maths, hit testing, snapping,
  marquee selection, share links, account administration. Anything that can be pure lives here.
- `src/stores/`: Pinia setup stores (`files`, `editor`, `export`, `workspace`, `libraries`,
  `uploadedFonts`, `fontFamilyList`, `canvasInteraction`) holding the document and the UI state.
- `src/composables/`: wire the pure parts and the stores to the DOM (pointer tools, exporting, PDF
  import, live editing).
- `src/rendering/`: the Canvas 2D and WebGL renderers and the text rendering that sits on
  `@designo/text`.
- `src/components/`: panels and the shadcn-vue components in `components/ui`.
- `src/samples/paletteDocument.ts`: the default view, the sample every feature adds a case to.
- `src/samples/sampleDocuments.ts` and `mergeSamples.ts`: the demo's bundled sample files, one per theme, such as **Colours and fills** or **Text**. Each merges its features' sample documents as their own pages, 12 at most, so its all pages view stays short. Each id carries the feature's prefix, such as `palette-swatch-0`.
- `src/testing/`: the harness of the Storybook checks (`guides/storybook.md`), whose stories sit
  beside the components.
- `server/`: the production server (`pnpm start`): file, picture and font APIs, auth and OAuth
  routes, the sync hub, the MCP endpoint and share routes.

## How it works

```
pointer / keys ─▶ composable ─▶ DesignOperation[] ─▶ applyOperations (core) ─▶ store ─▶ renderer
                                          └──▶ file API / sync ─▶ storage on the server
```

Every change is an operation, so undo, validation and live editing are one path. The static demo
on GitHub Pages is the same app with a bundled sample and no server.

## Libraries

| Library                                              | Used for                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `vue`, `pinia`                                       | The app and its stores                                                 |
| `reka-ui`, shadcn-vue                                | Components (copied into `components/ui`, themed in `style.css`)        |
| `tailwind-merge`, `class-variance-authority`, `clsx` | Styling the components                                                 |
| `lucide-vue-next`                                    | Icons                                                                  |
| `@vueuse/core`                                       | Browser composables                                                    |
| `yjs`, `y-websocket`, `y-protocols`                  | The client of the sync hub                                             |
| `pdfjs-dist`                                         | PDF import and the ATS reader in the browser                           |
| `@modelcontextprotocol/sdk`, `sirv`                  | The server side: the MCP endpoint and static files                     |
| workspace packages                                   | core, storage, exporter, text, fonts, ats, auth, sync, mcp, pdf-import |

## Use it on its own

```sh
pnpm install
pnpm dev --port 5320 --strictPort   # http://localhost:5320, lists files from DESIGNO_DATA_DIR
pnpm build && pnpm start            # production server on 127.0.0.1:3000
```

The editor is an app, not a library; nothing imports it except `@designo/parity`, which loads its
renderers in a headless browser.

```sh
pnpm vitest run packages/editor
pnpm test:storybook   # the stories, in a headless browser
```

## Known limits

- The renderers must agree with the exporters; [render parity](../guides/render-parity.md) checks
  the effects.
- Large files are held whole in memory in the browser.
