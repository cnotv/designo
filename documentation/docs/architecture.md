---
sidebar_position: 3
---

# Architecture

Designo is a pnpm workspace. Every change to a document, whoever makes it, is a
`DesignOperation` applied by `@designo/core`, so the editor, agents and multiplayer share one
path for validation, undo and sync.

```
editor tab ──WebSocket /api/sync/<file>──┐
editor tab ──WebSocket /api/sync/<file>──┤
remote agent ──/mcp──────────────────────┼──▶ sync hub (one live room per open file) ──▶ *.designo.json
files API ──POST /api/files/<file>/ops───┘          ▲ follows the file for writes from elsewhere
agent (Claude) ──stdio──▶ @designo/mcp ──▶ @designo/storage ──┘
```

## Packages

| Package                                         | Status  | Role                                                                                                                                                                                                                               |
| ----------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@designo/core`                                 | built   | Document model, operations, queries. Pure: no DOM, no I/O                                                                                                                                                                          |
| `@designo/storage`                              | built   | Validated, atomic file reads and writes; the picture and font stores; the operation schema; applying a batch to a file                                                                                                             |
| `@designo/mcp`                                  | built   | MCP server for agents (stdio)                                                                                                                                                                                                      |
| `@designo/auth`                                 | built   | Accounts, approval rules, view links, session cookies, Google sign-in; no HTTP                                                                                                                                                     |
| `@designo/exporter`                             | built   | Pure SVG export of a node, code (HTML, Vue, React, JS), and a PDF in RGB or CMYK (pdfkit, `@designo/exporter/pdf`)                                                                                                                 |
| `@designo/ats`                                  | built   | Pure ATS checks over a document and the facts of its PDF, and a pdf.js reader for those facts (`@designo/ats/extract`)                                                                                                             |
| [`@designo/pdf-import`](packages/pdf-import.md) | built   | Reads a PDF with pdf.js into a design page for each PDF page, with a frame, text, shapes, paths and pictures as `DesignOperation`s, with a report of what it left out; used by `import_pdf` and the editor's **Import a PDF file** |
| `@designo/fonts`                                | built   | Finds the font files a text needs through the Fontsource API, and reads TrueType files                                                                                                                                             |
| `@designo/text`                                 | built   | Text layout with HarfBuzz: line breaking, shaping, measuring. The editor and MCP share it                                                                                                                                          |
| `@designo/sync`                                 | built   | Live editing: a Yjs copy of a file, merge repair and presence (pure), and the sync hub (`@designo/sync/server`)                                                                                                                    |
| `@designo/editor`                               | built   | Vue 3 app: canvas, tools, layers and properties panels; shadcn-vue on Reka UI                                                                                                                                                      |
| `@designo/parity`                               | built   | Draws effect cases with WebGL, resvg and the PDF writer in CI, and fails on pixel drift                                                                                                                                            |
| `renderer`                                      | partial | WebGL2 shapes (#9) and HarfBuzz text from a glyph atlas (#10); hit testing (#11)                                                                                                                                                   |

Each package has a page of its own in [Packages](packages/core.md): what it does, how it works, the
libraries it uses, how to use it on its own, where it is used and its known limits.

## Document model

A document is a flat map of nodes keyed by id. Each node has a `parentId` and an `order`
among its siblings, so a move is a two-field change and concurrent edits merge cleanly once
Yjs arrives. Coordinates are absolute on the page.

A document can hold several pages. The root is the first; a `createPage` operation adds more, each
a `page` node with no parent and an `order` among the pages, and the nodes on it hang from it like
any other. `getPageNodes` lists them in order, and the PDF exporter prints one PDF page for each, unless frames carry a `pdfPage`, in which case those frames are its pages.

A document may carry a `folder`, the name the files list groups it under, set by the `setDocumentFolder` operation like any other change and listed in each file's summary.

A document may carry `metadata` (`title`, `author`, `subject`), changed by the `updateMetadata` operation and written to the PDF's info dictionary and XMP. A text node may carry a `pdfTag` (`h1` to `h6`, `p`, `li`); when any exported text has one, the PDF is tagged and its reading order follows the order of the nodes as they are drawn.
The editor does not show more than the first page yet.

A frame can also be a printed page. `pageUnit` (`pt` or `mm`), `bleed`, `facing` (`single`, `left`,
`right` or `spread`) and `guides` (margins, columns, gutter, fold) are properties of the node, so
every change is an ordinary `update` operation. Lengths are stored in points, the unit the PDF is
written in; the unit only says how they are shown. `@designo/core` holds the pure parts in
`pageSetup.ts`: unit conversion, `getPageSetupPatch` (a setup in millimetres to the points
stored) and `getPageGuideGeometry` (the trim, bleed, margin and column boxes and the fold). The
editor draws guides as extra scene items placed right after their frame, so they lie over the
frame's fill and under its content; they are never nodes, which is why no exporter, screenshot or
hit test sees them.

`applyOperations` applies a batch atomically: if any operation fails, the document is returned
unchanged. The MCP `apply_ops` tool relies on this, so an agent's half-finished layout never
lands on disk.

## Editing

Every edit, whoever makes it, is a batch of `DesignOperation`s:

```mermaid
flowchart LR
  pointer[Pointer, keys, panels] --> editor[editor store commit]
  editor -->|applyOperations| local[Document in the tab]
  editor -->|invertOperations| history[Undo stack]
  editor -->|POST /api/files/:id/operations| api[filesApi]
  agent[Agent] -->|apply_ops| mcp[MCP server]
  api --> apply[applyOperationsToFile]
  mcp --> apply
  apply --> disk[(.designo.json)]
  disk -->|GET, polled each second| local
```

- **Pure parts** live in `packages/editor/src/editing/`: viewport maths, hit testing and marquee
  selection, the operations a move, resize or draw produces, history stacks and layer rows. They
  are unit tested without a browser. Components are checked by Storybook stories that run in a real one.
- **Shared state** lives in Pinia setup stores in `packages/editor/src/stores/`: `files` (the list,
  the open file, saving and polling), `editor` (page, selection, tool, view, history), and
  `canvasInteraction` and `export` over it, plus `uploadedFonts` and `fontFamilyList`. Each store's
  setup is the composable of the same concern in `composables/`, which reads the stores it builds
  on (`editor.document`, not a ref). The workspace disposes its four stores, state included, when
  it closes on a sign-out, so the next account starts empty. State that belongs to one component
  (the access gate, account administration, connected agents, view links) stays in its composable.
- **A drag** previews its operations on a copy of the document and commits once on pointer up, so
  it is one undo step and one save.
- **Undo** applies the inverse batch `invertOperations` worked out before the edit. When an agent
  has changed the file since, an inverse that no longer applies is dropped.
- **Saves** go out in order, one at a time. A poll that started before a local edit is discarded,
  so the tab never flashes back to the file without that edit.
- **The write endpoint** accepts only same-origin `application/json`. On a public deploy the
  browser sends the basic-auth login with every request to the site, including ones another site
  triggers; JSON forces a CORS preflight that the server never approves.
- **Two writers:** the MCP server and the editor's server are separate processes writing the same
  file, each reading it fresh for every batch. Two batches landing in the same instant can still
  lose one; the Yjs sync server in phase 5 removes the race.

## Rendering

The canvas is two stacked layers. The scene below is drawn by a `SceneRenderer`; the overlay on
top, always Canvas 2D, carries selection, guides and the marquee and takes the pointer.

- **Scene.** `buildScene` asks a packed R-tree (`editing/spatialIndex.ts`, Sort-Tile-Recursive,
  rebuilt once per document) for the nodes in view, sorts them back to front and records the
  frames each one is clipped by. `batchScene` splits the list into runs of shapes and runs of
  text, so paint order holds across both. Consecutive texts under the same clipping frames are
  one run, which draws together from the atlas.
- **Hit testing.** Click, hover and marquee ask the same index for the entries near the point or
  box, then sort those few by their paint order, so the cost follows what is nearby, not the
  node count. The editor builds the index once per committed document.
- **WebGL2.** Each run of shapes is one instanced draw: a quad per node, with a signed distance
  function for the rounded box or ellipse, its stroke and edge antialiasing in the fragment
  shader. Colours are premultiplied. A frame clips through the stencil buffer: each frame in a
  node's chain increments it, and the node draws where it equals the chain's length.
- **Text** is drawn from a glyph atlas, and described in its own section below.
- **Fallback.** Without WebGL2, or with `?renderer=canvas2d`, the same scene is painted with
  Canvas 2D. A lost WebGL context is rebuilt when the browser restores it.
- **Parity.** `@designo/parity` draws one small document per effect three ways: the SVG export
  through resvg (the reference), the editor's WebGL renderer in headless Chromium, and the PDF
  export through pdf.js. CI fails when either drifts past the tolerance in
  `packages/parity/src/tolerances.ts`; see [Render parity](guides/render-parity.md).

## Text

Text is shaped by HarfBuzz, compiled to WebAssembly (`harfbuzzjs`, loaded on first use), laid out
by pure code, and drawn as one textured quad per glyph from a shared atlas. All of it that does not
touch a canvas or a GL context is tested in Node. The layout itself (fonts, shaping, line breaking,
the engine) is `@designo/text`, shared by the editor and the MCP server; the glyph atlas and the
browser font handling stay in `packages/editor/src/rendering/text/`.

- **Fonts.** No font ships with Designo. `listFontCandidates` in `@designo/core` turns a node's
  `fontFamily`, a CSS-like list, into the families to look up: those it names, with fonts the API
  cannot have (Georgia, Arial and others) replaced by open stand-ins with the same letter widths,
  generic names by a real family, then the fallbacks: Inter, Noto Sans Arabic, Hebrew and
  Devanagari, Noto Sans Symbols and Symbols 2. `@designo/fonts` asks the Fontsource API for each,
  validated by a schema in `@designo/storage`, and gets one TrueType file per subset (Latin,
  Cyrillic and so on) with the characters it was cut for, served by jsDelivr. In the editor the
  font library turns a list into a catalog, the first family's files first, its Latin file the
  default that sets the baseline, and loads each file once, when a text needs it, into a store
  every list shares. A character goes to the first file whose range names it; once that file has
  loaded its own glyphs decide, because a subset can lack a character its range names. Letters go
  to the first file that has them; a space, digit or punctuation mark stays with the file of the
  text around it.
- **Uploaded fonts.** An account's own TrueType and OpenType files live in its folder under
  `fonts/<sha256>.ttf|otf` (`@designo/storage`, checked by signature); `readFontDescription` in
  `@designo/fonts` reads the family, weight and style from the `name` and `OS/2` tables, and
  `withUploadedFonts` puts them in front of the Fontsource lookup. The file claims every character
  until it loads, then its character map decides. The editor reads the list from
  `/api/files/fonts` and loads files from there; the MCP server reads them from disk as `file:`
  URLs, and keeps one layout and one screenshot font loader per account, made again when its fonts
  change.
- **Layout.** `layoutText` breaks lines with `Intl.Segmenter` and shaped advances, orders
  mixed-direction lines with a subset of the Unicode bidirectional algorithm, aligns them and
  returns every glyph's position. The `TextEngine` wraps it: it loads the fonts a text needs, asks
  `layoutText` once per (text, font family, size, line height, alignment, wrap width) and keeps the
  result, so panning and zooming shape nothing. Only a fixed-width node (`textWrap`) wraps, so
  every auto-width node of the same words shares one layout.
- **Atlas.** `createGlyphAtlas` packs glyph bitmaps into 2048 by 2048 pages of 8-bit coverage, up
  to four, with a shelf packer. A glyph is drawn once per zoom bucket, the device pixels per em
  rounded up to a power of two between 8 and 256, however many nodes use it; zooming inside a
  bucket only scales its quads. When the pages are full the one unused longest is cleared, but
  never one used since `beginFrame`, so a frame cannot lose a glyph it already placed; a glyph that
  cannot be placed makes its node fall back.
- **Rasteriser.** The outline from HarfBuzz (`glyphToPath`) is filled with `Path2D` on an
  `OffscreenCanvas` at the bucket's size and its alpha channel is the coverage. Plain coverage was
  chosen over a signed distance field, which was not built: a glyph is drawn at the size it is
  shown at or within a factor of two of it, which plain coverage handles, and the glyph path then
  needs no second shader. The measured comparison with the browser's own text is in the journey
  note.
- **Draw.** `buildTextDrawList` turns a run of text nodes into vertex data, four vertices a glyph
  (world position with the node's rotation already applied, atlas position as 16-bit integers, the
  premultiplied fill with the node's opacity as four bytes), and a list of steps: one draw per run
  of glyphs on the same atlas page, in paint order, and a fallback step for each node the glyph
  path cannot draw. Quads are plain indexed triangles over one shared index pattern, not
  instances: software GL (headless Chromium, machines with no GPU) drew 60,000 instanced quads
  1.4 s a frame and the same quads as triangles 42 ms. An upright node's glyph corners are snapped
  to the device's pixel grid, so a glyph drawn at its bucket's size is not filtered across two
  pixels; turned text is not snapped. `createAtlasTextures` applies the atlas's evictions and
  uploads to the GPU textures each frame.
- **Fallback.** A node is drawn the Canvas 2D way, as a texture of its own, while its fonts or
  HarfBuzz are still loading (the scene draws again when they arrive), when its text holds a
  character none of its fonts draws (emoji, CJK: the browser's own fonts draw it, in colour), when
  the font API cannot be reached, when its glyphs are shown larger than 512 device pixels per em, and when a glyph does
  not fit the atlas. Without WebGL2, or without WebAssembly, every text takes that path for good.
  `layoutFallbackText` gives it the same lines, alignment, line height and wrap width through the
  same chunking and greedy fill as the shaped layout, measured by the browser, so it can differ
  from the shaped layout by a kerning pair at a word boundary. A glyph a font lacks draws that
  font's missing-glyph shape.
- **Editing.** A text node's box comes from the layout: `createPropertyOperations` sizes it with a
  `TextBoxMeasurer`, which asks the engine for the layout the canvas draws (the browser's
  measurement while fonts load, a character-count estimate where there is no canvas). A fixed-width
  box keeps its width and is as tall as its lines wrap to; an auto-width box is as wide as its
  longest line. The in-place editor is a textarea sized by the same measurement, wrapping (`wrap`
  soft, `white-space: pre-wrap`) and aligned like the drawn text, in the browser's copies of the
  same files: each file is registered as a `FontFace` from the bytes the shaper loaded, with its
  range as `unicode-range`, under a `designo-` name so the app's own Inter is untouched.
- **Screenshots.** `get_screenshot` finds fonts the same way and keeps the files in a cache folder.
  The server runs the `@designo/text` engine over the same fonts (kept in a `layout` folder of the
  cache, unrenamed because HarfBuzz reads the real file), and the exporter draws every text as the
  outlines of its shaped glyphs (`getTextGlyphs`), each from the font that has it, so one line can
  mix fallback fonts. `measure_text` asks the same engine. A text the engine cannot lay out, as
  when no font loads, falls back to SVG text, for which resvg picks one font per family name and,
  for a missing character, reshapes the whole text with another font and keeps the result only
  when the glyph count matches, so each downloaded file is renamed to a family of its own
  (`designo-` and a hash), a text is drawn with the file that has most of its characters, and the
  files with the rest are loaded for resvg's fallback. Naming a font per run of text does not work:
  resvg shapes the whole line with every run's font and drops the text when their glyph counts
  differ. Lines sit on the alphabetic baseline the editor computes
  from the first family's metrics, read from the file, so mixed fonts share it.
- **Limits.** Bidi is a subset (no explicit embeddings or isolates); there is no CJK or colour emoji
  in the glyph path; text has one font size, weight and colour per node; the glyph path does not
  hint, so a glyph between two zoom buckets is filtered down from the larger; a text box an agent
  creates through the MCP tools keeps the width and height the agent gave it until the text is next
  edited in the editor, which refits it to the layout.

Tree queries in `@designo/core` group a document's children once and cache the grouping per
document, which is safe because documents are never mutated. Before that, every traversal
scanned all nodes per node, and a flat page of 5,000 layers took over five seconds to list.

## Auto-layout

`layoutDocument` in `@designo/core` is a pure function from a document to a document. Frames carry
`layoutMode` (`none`, `horizontal`, `vertical`), `layoutGap`, `layoutPadding`, `layoutAlign` and
`layoutCrossAlign`; every node carries `widthSizing` and `heightSizing` (`fixed`, `hug`, `fill`).
`applyOperation` runs the layout after every operation that succeeds, so the editor, the MCP tools
and undo take the same path and the laid out positions are stored in the file like any others;
a reader needs no engine. A pass has two walks: hugging frames size themselves from the inside
out, then each frame places its children and sizes those that fill, from the outside in. Positions
are absolute, as everywhere. A node that fills takes no part in what a hugging parent measures.
Hidden children are skipped, text keeps its size (the core has no font metrics) and rotation is
ignored. The pass costs O(nodes) per operation and is skipped when no frame uses layout; scope it
to the changed subtrees if a drag in a very large document lags. Dragging a child of a layout frame
snaps it back to its slot; reordering by drag is not built yet.

## Code export

`exportNodeToCode` in `@designo/exporter` (`src/code/`) is pure and shared by the editor and
`export_code`.

- **One representation.** `buildCodeTree` lays the document out, then turns the node and its
  visible descendants into `CodeElement`s: a tag, a unique class from the layer name, CSS
  declarations, and text paragraphs, an image source or a path's outline. Every target is emitted
  from it, so they agree.
- **Layout.** An auto-layout frame is a flex box (direction, gap, padding, alignment); a child of
  one takes no position, a `fill` child grows with `flex: 1 1 0` or stretches across, a hugging
  frame has no size of its own. Every other child is `position: absolute` at its offset in the
  parent, as on the canvas. A page takes the box its SVG export has.
- **Emitters.** HTML, Vue and JSX share one markup writer with a dialect each (class names, text
  escaping, empty elements); vanilla JavaScript writes the same tree as DOM calls. All four share
  one stylesheet, scoped in Vue.

## Generating an app from a design

A design becomes a running, tested app in a GitHub repository with one click, and the same path
runs on one laptop with no hosting. The guide is [Generating an app](guides/github-app.md); this
is how the pieces fit.

```mermaid
flowchart LR
  button[Editor: Create app on GitHub] -->|POST /api/files/:id/app| route[Server]
  agent[Agent] -->|create_github_app| mcp[MCP server]
  route --> generate[exportGithubApp]
  mcp --> generate
  generate --> kit{Framework kit: Vue, React, JS}
  kit --> files[Project files and workflows]
  files -->|folder| disk[(Empty folder on this machine)]
  files -->|github| publisher[GithubPublisher]
  publisher -->|Git data API| repo[(New GitHub repository)]
  repo --> actions[Actions: test.yml and deploy.yml]
```

- **Pure generator.** `exportGithubApp` in `@designo/exporter` (`src/app/`) takes a document and
  returns files. It adds nothing to the code export: each frame on a design page goes through
  `exportNodeToCode` with a unique `componentName`, so two frames with one name never share a
  file. No DOM, no file system, no network.
- **One kit for each framework.** `FrameworkKit` is data plus the three files that follow from the
  screens (app, entry, test): scripts, dependencies, Vite plugins, ESLint config and whether a type
  check exists. The project around it (package, Vite config, page, README, workflows) is written
  once. A new framework is a new kit.
- **The pipelines travel with the project.** `test.yml` runs lint, type check (not in plain
  JavaScript), tests and build on every push and pull request; `deploy.yml` builds and deploys to
  GitHub Pages on a push to `main`. The generated test renders every screen.
- **Two destinations, one generator.** `folder` writes to an empty folder and needs neither an
  account nor a server, so the whole workflow works from the local stdio MCP server with no
  hosting. `github` goes through a `GithubPublisher` in `@designo/storage`: a function from files
  to a new repository. The token publisher creates the repository with `auto_init`, then pushes
  every file as blobs, one tree and one commit, so the repository has one commit. OAuth sign-in
  would be another `GithubPublisher`; nothing else changes.
- **Credentials stay out of tools.** The local server reads one token from `DESIGNO_GITHUB_TOKEN`;
  a self-hosted server keeps one for each account in `github-tokens.json` (`GithubTokenStore` in
  `@designo/auth`, mode 600) and builds the publisher for the account of the request, on `/mcp` and
  in `POST /api/files/:id/app`. A token is never an argument of a tool or part of a result or an
  error. `canWriteToFolders` is set only by
  the stdio server: on a shared server a folder path would name the server's own disk.
- **One route set, three servers.** The same routes (`/api/github-token`, `/api/files/:id/app`) are
  answered by a server with sign-in (the account's token), by the production server with no sign-in
  and by the Vite dev server (both for the one person: a token saved under the name `local` in
  `github-tokens.json`, or `DESIGNO_GITHUB_TOKEN`).
- **Known limit.** Pictures are not copied into the project; the result warns when the design has
  some.

## Live editing

`@designo/sync` keeps each open file as a Yjs document. Every node is a Yjs map of its properties,
so two people changing different properties of one node both keep their change; variables, text
styles and comments are maps of whole values; the id, name and root sit in a `meta` map.

Edits still go through `applyOperations`. `applyOperationsToLiveDocument` reads the live copy,
runs the batch through core, and writes back only the properties that changed, in one
transaction tagged with who made it. Undo is the editor's own history of inverse operations, so it
undoes only that tab's edits, whatever the others did since.

The **sync hub** (`createSyncHub`, in `@designo/sync/server`) runs inside the production server and
the dev server's `designoFilesPlugin`. It holds one room per open file, opened by the first
WebSocket on `/api/sync/<file id>` and closed when the last one leaves. The route checks the
request as the files API does: same site, a signed-in, approved account (its folder), a known file.
The protocol is y-websocket's, so the editor uses `WebsocketProvider` as it is.

After a change a room waits 50 ms, then repairs the merge, checks it against the stored-file schema
and writes the file. Repair (`repairDocument`) drops nodes no page reaches, which is how a node
moved into a frame someone else deleted ends, picks a page left when the root is gone, and runs
layout again, since an auto-layout frame depends on children two people may have changed. A merge
that fails the schema is not saved.

The files API and the remote `/mcp` endpoint write through the hub (`DesignoToolContext.sync`), so
the people on the file see an agent's change at once and the hub is the one writer. The stdio MCP
server is another process: it writes the file, and the room looks at the file's time every 500 ms
and merges what changed on disk since its own last save, so live edits not yet saved survive.

Presence (y-protocols awareness) carries each tab's name, colour, selection and pointer, checked
against `presenceStateSchema`. The hub writes it to `.presence/<file id>.json` in the data folder,
which is how `get_selection` answers from the stdio server; a file older than 60 seconds is ignored.

## Serving

- **Development:** `pnpm dev` runs Vite, whose `designoFilesPlugin` answers `/api/files` and
  `/api/sync`.
- **Self-hosted:** `pnpm start` runs `packages/editor/server/productionServer.ts`, which serves
  the built editor and the same `/api/files` handler (`server/filesApi.ts`). Node runs it
  straight from TypeScript. It listens on loopback unless `HOST` says otherwise. On a server, Compose
  publishes it on `127.0.0.1:3020` for the host's reverse proxy, which adds HTTPS and a login.
- **Static demo:** with no files API (Netlify), `useDesignoFiles` falls back to a bundled sample,
  and `/?share=sample` shows the [viewer](#view-links) on it.
- **MCP:** stdio, which a remote agent reaches through `ssh` and `docker exec`, and, with sign-in
  on, `/mcp` on the production server itself: agents sign in with OAuth in the browser
  (see Accounts below).

Deployment files: `Dockerfile`, `docker-compose.yml`, `netlify.toml` and the workflows in
`.github/workflows`. How to use them: the self-hosting guide.

## AI chat

`/chat` is a page of the editor that designs with the visitor's own OpenRouter key, which stays in
the browser. The model calls `create_file` and `apply_operations`, which go through the
same files API and `applyOperations` as the editor, so the chat is one more writer of
`DesignOperation`s rather than a path of its own. `list_skills` and `get_skill` answer from the MCP
server's skill files, bundled into the editor by `src/lib/designoSkills.ts` and read by the same
pure `@designo/mcp/skillFiles` the server uses, so the static demo has them too. `list_libraries`
and `place_component` go through the files store's library client (the server, or the demo's
files) and `createInsertLibraryOperations`, the operations the Libraries panel commits. The pure parts (requests, model ranking, the
transcript, the history) live in `src/editing/aiChat*.ts`; the `aiChat` store holds the chat, its
history and the request in flight, so moving between pages never ends it. The history is kept in
localStorage and, when the account asks, in `chat-history.json` in the account's folder. The
browser's copy is saved after every step; the account's gets the conversation once the chat
finishes, through `PUT /api/chat-history/<id>`, and `DELETE` on the same address removes one.
The whole history goes up through `PUT /api/chat-history` only when the browser's list and the
account's are joined, in one body of up to 8 MiB rather than the 1 MiB the other JSON routes
allow. Bodies go gzipped (`CompressionStream`), and the server unpacks them no further than the
route's limit; `GET /api/chat-history` answers gzipped, as the reverse proxy compresses only HTML.
Before a conversation is saved, each preview is kept in its lightest form: the SVG escaping only
`%`, `#` and line breaks, or a WebP at most 1024 pixels long (JPEG where the browser has no WebP
encoder, as in Safari), whichever is smaller (`src/rendering/compactPreview.ts`). On
the static demo the chat's files are kept in localStorage too, and the
demo's file list reads them from there. Why it is built this way: the AI chat journey page.

## View links

A view link lets someone without an account look at one file. It exists only with sign-in on.

```
owner editor ──POST /api/files/<id>/share──▶ shares.json  (token, account, file)
visitor /?share=<token> ──GET /api/shared/<token>──▶ owner's folder, read only
```

| Route                                    | Who                   | Answers                                        |
| ---------------------------------------- | --------------------- | ---------------------------------------------- |
| `GET /api/files/<id>/share`              | The owner (cookie)    | `{ "token": string or null }`                  |
| `POST /api/files/<id>/share`             | The owner, same site  | The file's token, made on the first call       |
| `DELETE /api/files/<id>/share`           | The owner, same site  | `{ "token": null }`; the old token is gone     |
| `GET /api/shared/<token>`                | Anyone with the token | `{ document, viewer }`                         |
| `GET /api/shared/<token>/thumbnail`      | Anyone with the token | The files view's picture of the first page     |
| `GET /api/shared/<token>/assets/<asset>` | Anyone with the token | A picture the file uses                        |
| `GET /api/shared/<token>/fonts`          | Anyone with the token | The uploaded fonts whose family the file names |
| `GET /api/shared/<token>/fonts/<font>`   | Anyone with the token | One of those font files                        |

The owner routes answer 401 or 403 as the files API does, and 404 for a file that is not in the
account's own folder. Under `/api/shared` a method other than `GET` is 405, and an unknown or ended
token, a deleted file or an owner who is not approved is 404. `viewer` is
`{ "kind": "owner", "fileId" }`, `{ "kind": "signed-in" }` or `{ "kind": "signed-out" }`, which is
all the viewer needs to offer **Edit**, nothing or **Sign in to edit**.

- **Storage.** `createShareStore` in `@designo/auth` keeps `shares.json` in the data folder
  (zod-validated on every read, written atomically with mode 0600, writes queued). The token is 256
  random bits, one per file, stored as it is so the owner can copy the link again. Sharing is not
  part of the document, so it is not a `DesignOperation`, not undoable and out of agents' reach.
- **What leaves.** `toSharedDocument` in `@designo/core` drops comments, library records and the
  shared library switch. `listSharedAssetIds` and `listSharedFontFamilies` bound what else the token
  reaches, so a link never opens the rest of the account's pictures or fonts. Hidden layers and
  component pages are part of the file and are sent.
- **Read only by construction.** There is no write route and no WebSocket under a token. The viewer,
  `ShareViewer.vue`, shares the editor's renderer and pure viewport code but none of its stores, so
  the page has no editing path to switch off. `App.vue` shows it in place of the access gate.
- **Link preview.** Chats and social networks read a page's tags and run no script, so the server
  writes them. For a navigation whose `share` token works, `renderSharePage` puts the file's name and
  the address of its `thumbnail`, with the save time in it, into `index.html` as Open Graph and
  Twitter card tags. Any other address gets the plain page, so an ended link gives nothing away. The
  absolute addresses come from `DESIGNO_PUBLIC_URL`.
- **Following changes.** The viewer polls every three seconds and stops once the link is gone. The
  sync hub saves a live edit within 50 ms, so the file it reads is current. A read-only live
  connection would need the room to refuse a viewer's messages, which it does not do today.
- **Pictures and fonts.** `filesRouteFor` points the image cache and uploaded fonts at
  `/api/shared/<token>` while the address carries a share token, and at `/api/files` otherwise.
- **Static demo.** With no server, the token `sample` shows the bundled palette file.

The server side is `packages/editor/server/shareRoutes.ts`; the address helpers are in
`packages/editor/src/editing/shareLinks.ts`.

## Accounts

With `DESIGNO_AUTH=google`, `@designo/auth` adds accounts to the production server; unset, nothing
below exists and the server is single-user as before. An account is a record in `accounts.json`
in the data folder (zod-validated on every read, written atomically with mode 0600): Google's
`sub` it is matched on, the email, whether Google verified it, a status of `pending`, `approved`
or `blocked`, and a random id. A first sign-in is approved at once only for a verified admin or
a verified auto-approved address, and a verified admin is approved again at every sign-in, so the
admin list can never lock anyone out. The id names the account's folder,
`DESIGNO_DATA_DIR/accounts/<id>/`; it is validated before it becomes a path, `/api/files` works
inside that folder only, and `@designo/core` does not know accounts exist. Designs in the data
folder's root stay on disk, visible to no account.

A session is a signed, `HttpOnly` cookie holding the account id, an expiry and the account's
**session epoch**. The account is read from the store on every request, so approval and blocking
apply at once, and a cookie counts only while its epoch equals the stored one. Signing out raises
the epoch, which ends every session of that account, including a copied cookie. The stdio MCP
server takes the account's folder from `DESIGNO_ACCOUNT` (an email) and refuses one that is
missing, pending or blocked. The editor asks `/api/me` first and shows a sign-in, waiting or
blocked screen in front of the editor; with sign-in off the answer is `{ authEnabled: false }`
and no screen appears.

**Admin routes.** `GET /api/admin/accounts` lists the accounts (id, email, name, status, creation
date and whether the account is an admin, nothing else) and
`POST /api/admin/accounts/<id>/status` with `{ "status": "approved" | "blocked" }` approves,
blocks or unblocks one. Admin is derived, never stored: an approved account whose verified email is
in `DESIGNO_ADMIN_EMAILS`, so removing an address takes effect at once. Everyone else, signed out,
pending, blocked or approved without being an admin, gets the same 404 as a path that does not
exist, so the routes do not show themselves. The status change takes the same-origin JSON rule as
every write, validates the id and the body with zod, and refuses to block an admin (409): the
list re-approves an admin at every sign-in, so a block would only last until then, and the check
also keeps an admin from blocking themselves and the last admin from being blocked. A status
change keeps the session epoch, because the status is read on every request and a blocked person
should see that they are blocked. The editor shows an account menu with Sign out, and for admins an
Accounts dialog; what it offers for each status is a pure function in
`packages/editor/src/editing/accountAdministration.ts`.

**Agents sign in (remote MCP).** With sign-in on, the production server is also an OAuth 2.1
authorization server and the MCP resource server, on plain `node:http` with the MCP SDK's
schemas and streamable HTTP transport, no web framework. An agent that opens `/mcp` unauthenticated
gets `401` with `WWW-Authenticate: Bearer resource_metadata=...`; from there the standard flow
runs: the protected-resource and authorization-server metadata under `/.well-known/`, dynamic
registration at `/register` (RFC 7591, public clients only), `/authorize`, `/token` and
`/revoke`. The issuer and every URL in the metadata come from `DESIGNO_PUBLIC_URL`, never from the
`Host` header.

- **Authorize.** The browser needs its Designo session: signed out, it goes through
  `/auth/google` and back to the same request, the return location carried inside the signed login
  cookie and accepted only as a plain same-site path. Only a client and a redirect URI that match
  a registration exactly are answered by redirecting; anything else is an error page, never a
  redirect. PKCE with S256 is required and the `resource` must be the `/mcp` URL. The consent page
  is served by the server: its form carries a signed token tied to the account and to exactly the
  request shown, the post must come from this origin, and the page is sent with
  `X-Frame-Options: DENY`, `frame-ancestors 'none'` and a CSP that allows no script. Allow makes a
  single-use authorization code, held hashed in memory for 60 seconds and bound to client,
  redirect URI, challenge, account and resource; a code used twice also revokes what its first use
  produced.
- **Tokens.** Opaque, 256 random bits. `oauth.json` in the data folder keeps only their SHA-256
  hashes, with the registered clients and the grants (zod-validated on every read, atomic writes
  through one queue, mode 0600). An access token lasts an hour; a refresh token 30 days and is
  traded in at every use, and a traded-in refresh token that comes back revokes the whole grant,
  except for 30 seconds after the trade, when the same new pair is handed out again, because a
  client with an expired token usually refreshes twice at once. Registered clients, grants per
  account and grants overall are capped, with the oldest unused dropped first, and expired entries
  are pruned on write. `/register` and `/token` are rate limited per remote address.
- **`/mcp`.** Stateless: each POST builds the same server as the stdio one (`createDesignoServer`
  from `@designo/mcp`) with `dataDirectory` set to the token's account folder, and a transport
  that lives for that request. The bearer token is looked up, and the account read from the
  account store, on every request, so blocking an account, revoking a grant or an hour passing
  cuts an agent off at once. Tokens do not depend on the browser's session epoch.
- **CORS.** Only the metadata, `/register`, `/token`, `/revoke` and `/mcp` allow other origins;
  they answer to a bearer token and never to the cookie. `/authorize` and `/api/*` allow none.
- **Connected agents.** `GET /api/connections` and `DELETE /api/connections/<id>` (cookie, and the
  same-origin check on the delete) show and end the signed-in account's own grants, nothing
  more. The editor's dialog is `ConnectedAgentsDialog.vue`; what it does with the answers is pure,
  in `packages/editor/src/editing/connectedAgents.ts`.

The pieces: `packages/auth/src/oauth/` (store, authorization codes, PKCE, redirect URI rules,
consent token, rate limiter) holds the logic without HTTP; `packages/editor/server/` has the
routes (`oauthRoutes.ts`, `authorizeRoute.ts`, `tokenRoutes.ts`, `registrationRoute.ts`,
`mcpEndpoint.ts`, `imageUploadRoute.ts`, `connectionsRoutes.ts`).

## Component libraries

A component from another file is a **linked local copy**: it sits on a component page of the
consuming file, and `libraries` records for it the source file, the source component, the account
when it is another one, and a hash of what was copied. Instances point at the copy, so rendering,
export, sync and `syncInstances` need no second document.

- `readLibraryComponent` in `@designo/core` takes a component out of its file under ids made from
  where it came from, so they meet no local id and stay the same across versions, which keeps
  overrides on their layers. Variables and text styles it uses travel under ids made the same way,
  named after the source file, so they never overwrite local ones.
- `putLibraryComponent` adds or replaces a copy, `unlinkLibraryComponent` frees it, and
  `setSharedLibrary` opens a file to other accounts. Core refuses any other change to a copy.
- An update is a hash that differs. Nothing changes until `putLibraryComponent` is applied.
- `@designo/storage` reads other files (`LibraryAccess`): every file of one's own folder, and the
  shared files of the other approved accounts the server names. Pictures and uploaded fonts are
  copied into the consuming account's stores, since both are kept per account.
- The editor asks for the state of its copies every few seconds, because a live room watches only
  its own file. The routes are under `/api/files/libraries`; the static demo answers the same
  questions from the files in the tab.

## Files

Files are `<id>.designo.json` in `DESIGNO_DATA_DIR`, by default `~/.designo-data`. Writes go to
a temporary file and are renamed into place, so the editor never reads half a file. File ids
are validated before they become paths.

Every file carries a `formatVersion`. `CURRENT_FORMAT_VERSION` in `@designo/core` is the one
place that names the version this code writes; the zod schema and `createDocument` read it.
`readDocument` (used by the editor's files API and the MCP server alike) runs the raw JSON
through `parseStoredDocument` in `@designo/storage`: it detects the file's version, applies each
step from that version up to the current one in order, then validates with the current schema. A
file newer than the code fails with an error asking for an update, and a gap in the steps fails
rather than guessing.

To bump the format: change the schema, raise `CURRENT_FORMAT_VERSION` from N to N + 1, and add
the entry `N` to `MIGRATION_STEPS` in `packages/storage/src/migrations.ts`, a pure function from
the raw version-N object to a version-(N + 1) one. The pipeline sets `formatVersion` itself. Add a
test in `migrations.test.ts` with a sample of the old file.

| Version | Change                                                                                                             | Step                       |
| ------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| 1       | First format; a node turns around its top-left corner                                                              |                            |
| 2       | A node turns around its centre; rotated nodes move so they are drawn exactly where they were                       | `migrateRotationPivot.ts`  |
| 3       | Every node carries `textAlign`, `lineHeight` and `textWrap`; old files get the defaults, which draw text as before | `migrateTextProperties.ts` |
| 8       | Every node carries `pageUnit`, `bleed`, `facing` and `guides`; old files get no bleed and no guides                | `migratePageSetup.ts`      |
| 9       | Every node carries `imageAsset`, for the image node; old files get none, so they draw as before                    | `migrateImages.ts`         |
| 10      | Every node carries `imageFit` (`stretch`, `fit` or `fill`); old files get `stretch`, so they draw as before        | `migrateImageFit.ts`       |
| 11      | Every node carries `link`; old files get none, so they export as before                                            | `migrateLinks.ts`          |
| 12      | A file may carry `libraries` and `sharedLibrary`; old files have neither                                           | `migrateLibraries.ts`      |
| 13      | Every node carries `pathData`, which version 12 required without a step; old nodes get the empty path              | `migratePathData.ts`       |

A new property every node carries needs a version, even with a default: the stored schema requires
every property, so version 3 added `textAlign` (`left`), `lineHeight` (`1.2`) and `textWrap`
(`false`) through `migrateTextProperties.ts` rather than loosening the schema. The migration holds
its own copy of the defaults, so a later change to the live defaults never rewrites an old step.

A text node is one of two boxes. With `textWrap` false its `width` follows its words and its lines
break only at newlines; with `textWrap` true the `width` is a wrap width, which the layout in
`@designo/text` breaks lines at. The SVG exporter has no shaper of its own: it breaks a fixed-width
text where the `getTextLines` option says, and the MCP server fills that from the layout engine.
Without the option it aligns lines inside the `width` but never wraps them.

### Listing files

`GET /api/files` answers every file's summary (`id`, `name`, `nodeCount`, `updatedAt`), which the
editor polls every second and agents read through `list_files`. `listDocuments` keeps each summary
with the file's modification time and size, and reads a file again only when either changes, so a
poll costs a `stat` per file however large the files are. The editor skips a poll while the one
before it is still running.

The same route answers one page when the query names any of `page`, `pageSize` (at most 100),
`sort` (`updated`, the default, or `name`) and `query` (a case-insensitive part of the name):
`{ items, total, page, pageSize }`, cut by `pageDocumentSummaries` in `@designo/storage`, which the
static demo runs on its samples too. A query that does not validate answers 400.

`GET /api/files/<id>/thumbnail` answers a PNG of the file's first page, 600 pixels wide, drawn by
`drawFileThumbnail` in `@designo/mcp` with the renderer `get_screenshot` uses. The editor server
keeps each picture in memory with the file's modification time and draws one at a time, so a page
of cards cannot start two dozen renderers at once. The files list asks with `?v=<updatedAt>`, so
the browser keeps a picture until its file is saved again. A [view link](#view-links) serves the
same picture for its preview. In the static demo the browser draws
the page's SVG instead.

## Pictures

An image node holds `imageAsset`, the id of a picture in the asset store, never the bytes. The
store is the `assets/` folder of the data directory, and an id is the SHA-256 of the file plus its
type (`<64 hex>.png`), so the same picture is kept once. `writeAsset` in `@designo/storage` decides
the type from the file's first bytes, caps the size at 20 MB and refuses everything but PNG, JPEG,
WebP and GIF, so no script can be stored as a picture. The editor server reaches the store at
`/api/files/assets` (POST an image, GET `assets/<id>`), and the MCP `add_image` tool writes to it
directly. A remote agent sends a picture from its own machine through
[an upload of its own](#picture-uploads-from-an-agent). `imageFit` says how the picture meets the node's box, worked out once by `getImagePlacement` in
`@designo/core` for the editor's renderers; SVG maps it to `preserveAspectRatio`, and the PDF draws
a picture that is not stretched through the rasteriser. A renderer that cannot read the picture
draws the node's fill. The SVG exporter takes
a `getImageHref` option and the PDF exporter a `getImageBytes` one. `toImageLookups` in
`@designo/exporter` builds both from loaded pictures: the MCP server loads them from the store, and
the editor's export from the tab or `/api/files/assets`. The editor's canvas draws from the same
places through an in-memory cache.

### Picture uploads from an agent

```mermaid
sequenceDiagram
  autonumber
  participant Model as Agent (model)
  participant Shell as Agent's shell
  participant Server as Designo server
  participant Folder as Your account's folder
  Note over Model,Server: Signed in once over MCP. No SSH and no browser.
  Model->>Server: create_image_upload, over /mcp
  Server-->>Model: curl command with a token (one use, five minutes)
  Model->>Shell: run the command with the path of the photo
  Shell->>Server: PUT /api/image-uploads with the token and the photo
  Note over Server: Spend the token, then check the account
  alt unknown, used or late token, or blocked account
    Server-->>Shell: 401, before the photo is read
  else over 20 MB or not a picture
    Server-->>Shell: 413 or 400, nothing stored
  else accepted
    Server->>Folder: store the photo
    Server-->>Shell: assetId
    Shell-->>Model: assetId
    Model->>Server: add_image with the assetId
    Server->>Folder: add an image node to the design
  end
```

An agent on `/mcp` cannot hand the server a file: `path` is read on the server, and base64 has to be
written out by the model. So the tool hands out a permission and the agent's own shell moves the
bytes.

- **The token.** 256 random bits, kept only as a SHA-256 hash, in memory
  (`packages/auth/src/imageUploadStore.ts`): a restart costs asking again. It names the account that
  asked, so the request has no say in which folder is written. An account holds at most 20 unused
  ones, the oldest dropped first.
- **In a header, not in the address.** Proxies log addresses. The address is the same for everyone
  and comes from `DESIGNO_PUBLIC_URL`, never from the `Host` header.
- **Spent before the body is read.** Redeeming removes the token in one synchronous step, so two
  uploads racing with it cannot both pass, and a sender without one never makes the server hold a
  body. A refused file spends the token as well.
- **What it does not open.** The route reads no cookie and no access token, and an upload token means
  nothing to `/mcp` or `/api/files`. It allows no other origin. The account is read again at the
  upload, so blocking it ends its uploads at once. Disconnecting only the agent leaves an upload it
  had already asked for usable until its five minutes are over.
- **Only where it is needed.** The endpoint passes `createImageUpload` in the tool context; the
  stdio server has none, so it does not list the tool.

## Agent skills

Designo owns the knowledge of its own tools. The skills that say how to build with it live in
`packages/mcp/skills/`, one folder each with a `SKILL.md` and its references, and the MCP server
hands them out through `get_skill`. Its instructions tell an agent to load the matching skill
first. The skill is read from the same checkout as the tools, so it always describes the version the
agent is connected to, and someone who runs only Designo needs nothing else. The editor's AI chat
bundles the same files and reads them through the same `skillFiles` module.

```
agent ──▶ designo MCP ──▶ get_skill ──▶ packages/mcp/skills/<name>/SKILL.md
                 ▲
skill packs elsewhere (for example agent-base): tool neutral craft, plus a thin router skill that
says "building in Designo? load Designo's skill first"
```

The dependency runs one way. A skill pack may point at Designo's skills; a Designo skill never
names a skill pack, and only the documentation suggests one, as an optional extra. A skill pack carries what is true of any tool (style, workflow, review), and
Designo carries what is true only of Designo (its operations, its limits, its print specs).
Calling an agent outside Designo, such as from another editor, goes through the router, which
fetches the skill from a connected Designo server; with none connected it says so and stops.

## Decisions

- **UI library:** shadcn-vue, on Reka UI, with Tailwind CSS v4. Its components are copied into
  `packages/editor/src/components/ui` from the shadcn-vue repository, as its CLI does, and themed
  through the CSS variables in `src/style.css`.

## Still open
