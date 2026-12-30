---
sidebar_position: 4
---

# Roadmap

Phases 0 and 1 are done, and the shared-server deploy is merged. What is left runs in the order below.

| Step                        | Scope                                                                                                                                                                                                                                                                                                                                                                      | Estimate | Status  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- |
| 0. Core                     | Node model, operations, tests                                                                                                                                                                                                                                                                                                                                              | 1–2 wks  | done    |
| 1. Canvas MVP               | Pan and zoom, select, move, resize, draw shapes and text, layers and properties panels, undo                                                                                                                                                                                                                                                                               | 3–4 wks  | done    |
| Shared-server deploy        | Server deploy behind a reverse proxy                                                                                                                                                                                                                                                                                                                                       |          | done    |
| Accounts and sign-in        | Google sign-in, approval by admins or auto-approve lists, designs kept per account, an Accounts screen, stdio MCP as an account, a remote `/mcp` agents sign in to with OAuth (#32)                                                                                                                                                                                        |          | done    |
| View links                  | A per-file link that shows a design without an account, read only; only the owner edits (#178)                                                                                                                                                                                                                                                                             |          | done    |
| 2. MCP v1                   | Read and write tools done. `get_screenshot` ships with SVG and PNG export below. `get_selection` from presence (#123)                                                                                                                                                                                                                                                      | 1–2 wks  | done    |
| Editor basics               | Duplicate, copy and paste, group and ungroup, bring forward and send back, align and distribute, snapping and smart guides, rotation, inline text editing, frames clipping their contents, more than one page per file (#13, #14, #16, #73)                                                                                                                                | 2–3 wks  | done    |
| File format versions        | Files carry a `formatVersion` (3 now) and old files are migrated one step at a time on read (#12)                                                                                                                                                                                                                                                                          | 1 wk     | done    |
| SVG and PNG export          | SVG from the document, PNG through resvg, both in Node. Ships `get_screenshot` and completes MCP v1 screenshots (#15)                                                                                                                                                                                                                                                      | 1 wk     |         |
| ATS check for PDFs          | The pure ATS rules and pdf.js reader (`@designo/ats`), `check_ats` and a report in the export section for a Designo file (#112, built), then the same check on a PDF made elsewhere, with no import (#132, built). Then importing a PDF as an editable design: text, shapes, paths and pictures, one frame per page, in the editor and as `import_pdf` (#195, in progress) |          | partial |
| WebGL renderer: shapes      | WebGL2 drawing of basic shapes and a spatial index for culling (#9, split from #5)                                                                                                                                                                                                                                                                                         | 2 wks    |         | done |
| WebGL renderer: text        | Text through HarfBuzz and WebAssembly with a glyph atlas, the biggest risk (#10)                                                                                                                                                                                                                                                                                           | 3–4 wks  | done    |
| WebGL renderer: hit testing | Hit testing through the spatial index (#11)                                                                                                                                                                                                                                                                                                                                | 1 wk     | done    |
| 3. Real design work         | In order: auto-layout (a pure engine in `@designo/core`, done, #67), components and instances with overrides, variables with an MCP tool, images with asset storage (built: image nodes, a picture store, `add_image`, fit modes and drop on the canvas), pen tool and booleans last                                                                                       | 6–8 wks  |         |
| Print and book design       | Guides, pages in millimetres with bleed (pages, units and guides done, #68), master pages, gradients and blur, fonts and text styles, MCP fixes, then multi-page PDF. See [Print and book design](#print-and-book-design) (#42)                                                                                                                                            | 5–7 wks  |         |
| 4. Export                   | Vue, React, HTML and vanilla JS code from one intermediate representation (done, #122), then PDF. SVG and PNG are already done                                                                                                                                                                                                                                             | 2–3 wks  |         |
| App generation              | A design becomes a Vue, React or plain JavaScript app with test and Pages pipelines, written to a local folder or pushed to a new GitHub repository: generator and `create_github_app` built; the editor button and a token setting follow (#418)                                                                                                                          |
| 5. Multiplayer              | Yjs sync server. The MCP server writes through it, which removes the two-writer race. `get_selection` comes from presence. Cursors, comments (#123)                                                                                                                                                                                                                        | 2–3 wks  | done    |
| 6. Polish                   | WebGPU backend, sandboxed plugin API                                                                                                                                                                                                                                                                                                                                       | ongoing  |         |

MCP v1 is done: the read and write tools, `get_screenshot`, `export_code`, and `get_selection` from
the presence of multiplayer.

## Print and book design

A 40-page picture book template was built twice, once as a PDF from a script and once in Designo through
the MCP server. The Designo version came out far worse, because each missing feature had to be faked with
shapes: 316 translucent fills and 110 stacked ellipses stood in for watercolour, 80 rectangles for guides,
37 page numbers were placed by hand, and text was broken into lines by hand. Each fake is listed below with the
feature that replaces it.

| What the template faked                                                                                                          | The feature                                                                                                                                                                                                                                 | Lands in               |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Text set to wrap draws on one line in screenshots and SVG, so lines were broken by hand                                          | Wrapping in `get_screenshot` and `export_svg` through the same layout engine the editor uses (done, #52)                                                                                                                                    | MCP follow-up, first   |
| Children placed relative to a frame landed outside it, and nothing said so                                                       | Create and update results carry a warning when a node lies outside its parent frame, and the tool text says which coordinates it takes (done, #52)                                                                                          | MCP follow-up, first   |
| Panels sized by guesswork, because text height is unknown                                                                        | A `measure_text` tool (done, #52), and text boxes that grow to fit their text (done, #52)                                                                                                                                                   | MCP follow-up, first   |
| Georgia drawn as a sans-serif in screenshots, with one font and no way to pick another                                           | Fonts from the Fontsource API in the editor and the screenshot (done, #45), a font picker (done, #48). Still to come: weight and style, fonts uploaded per account, and text drawn as paths so a line can mix fallback fonts in screenshots | Text (rest of it)      |
| Bold italic chapter titles described in prose on a style card                                                                    | Font weight and style, letter spacing, paragraph spacing, justified text, rich-text spans                                                                                                                                                   | Text                   |
| 80 rectangles drawn as margin, gutter, fold and focal guides, which would print                                                  | Layout guides (margins, columns, gutter, fold) kept on the page, always drawn under the content and never exported                                                                                                                          | Done (#68)             |
| Spreads as 840 x 420 pixel frames, with 3 mm bleed and trim converted by hand                                                    | Page size in millimetres or points, bleed, trim, facing pages and spreads, page order. Extends more than one page per file (#16). Built (#68)                                                                                               | Done                   |
| 37 page numbers placed by hand                                                                                                   | Master pages and a page-number field, built (#116)                                                                                                                                                                                          | Done                   |
| A palette of 10 colours copied by hex into every node                                                                            | Colour and text styles, and variables                                                                                                                                                                                                       | 3. Real design work    |
| 316 translucent fills and 110 stacked ellipses as watercolour washes, with no place for painted artwork                          | Gradients, layer blur, blend modes such as multiply, shadows, and images with asset storage. Paper grain as a pattern or an image fill                                                                                                      | New, images in step 3  |
| Organic shapes limited to rectangles and ellipses                                                                                | Pen tool, paths, lines, polygons and booleans, brought forward in step 3                                                                                                                                                                    | 3. Real design work    |
| One file drawn by the editor, the screenshot tool and the PDF writer, with differences in blur, text or colour found only by eye | A shared visual test: render the same document in every renderer and compare the images, run with each new effect                                                                                                                           | New, alongside effects |
| No PDF at all                                                                                                                    | Multi-page PDF with embedded fonts and an `export_pdf` MCP tool, built (#58), with frames markable as its pages (#65). Bleed and trim marks follow page units. CMYK output, built (#115)                                                    | 4. Export              |

The order follows how much each item improves what a person sees, per week of work:

1. **Fonts, done** (#45, #48). Text now loads its fonts from the Fontsource API in the editor and in
   screenshots, and a Font field in the properties panel picks any Google family. What is left of fonts
   comes with text styles below: weight and style, fonts uploaded per account, and drawing text as paths,
   because resvg can draw boxes when one line needs two different fallback fonts.
2. **Blur, gradients, blend modes and shadows, done** (#50). Hard-edged stacked ellipses are what make the washes in the
   template look flat. One blurred, gradient-filled shape replaces five of them. This is the larger half of the
   visual gap, and the harder half, since the WebGL editor and the SVG and PNG exporter must both draw it.
3. **The MCP fixes, done** (#52): wrapping in screenshots and SVG export, a warning for a node outside its
   frame, and `measure_text`.
4. **Text styles** (bold, italic, letter spacing, justified text), then **pages, units and guides**, then images and master pages.
5. **PDF last**, because it needs all of the above.

**Render parity** runs alongside step 2. Designo draws with three renderers: WebGL in the editor, resvg for
screenshots and a PDF writer later. The screenshot is the only way an agent sees its work, so one file is
rendered by every renderer and compared, and each new effect lands with that comparison, not after it.
The effects of #50 were compared by eye at first; now `pnpm test:parity` compares the pixels of
every effect in CI (#121), with WebGL drawn by SwiftShader in headless Chromium.

## Shared component libraries

Components are designed on component pages (#157) and copied between files, and between accounts of
one server, as linked read only copies that take a new version when it is accepted (#159); see
[Component libraries](architecture.md#component-libraries). Open: sharing with chosen accounts only,
and code export writing each component as its own file.

## Risks

- **Text** is the hardest part: shaping, line breaking, rich-text spans and font loading.
- **Pen tool and boolean operations:** reuse a proven library (paper.js booleans, lyon or kurbo
  through WebAssembly) rather than writing one.
- **Two writers:** the editor and remote agents write through the sync hub; the stdio MCP server
  still writes the file, which the hub merges within half a second, so a clash inside that window is
  possible.
- **Legal:** copy features and workflows, not any other tool's branding, icons or file internals.
