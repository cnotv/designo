---
sidebar_position: 1
---

# Core (`@designo/core`)

`@designo/core` is the document model. It defines what a design is (pages, frames, text, paths,
images, components, styles), the `DesignOperation`s that change it, and the pure queries and
layout that read it. The editor, the MCP server, the exporters and the sync server all build on it.

## What it holds

- **The model**: `DesignDocument`, its nodes and every property type (`types.ts`), with the limits
  and defaults (`defaults.ts`) and `CURRENT_FORMAT_VERSION`.
- **Operations**: `applyOperations` (`document.ts`) is the only way to change a document. It takes
  a batch of `DesignOperation`s and returns a new document or an error, so a bad batch changes
  nothing. `invertOperation` and `invertOperations` (`history.ts`) work out what undoes a batch.
- **Queries**: `getChildren`, `getSubtreeIds`, `getNodeTree`, `getDesignPages` and friends. The
  grouping of children is cached per document.
- **Layout**: `layoutDocument` is a pure function from a document to a document that resolves
  auto layout, sizing and constraints.
- **Geometry**: boolean operations on paths (`combinePaths`, `getBooleanOperations`), path anchors
  and outlines, image fit placement, page setup in points and millimetres, paper sizes.
- **Features that are operations too**: components and instances, libraries, shared styles, master
  pages, comments, text spans, stationery templates, and `toSharedDocument` for view links.
- **Font lists**: `parseFontFamilyList` and `FONT_SUBSTITUTES`, the stand-ins for families such as
  Helvetica, which the font lookup and the PDF import use.

## How it works

```
DesignOperation[] ──▶ applyOperations(document, operations) ──▶ new DesignDocument
                            │  checks each step (ids, parents, limits), then runs layoutDocument
                            └─ on a problem: { ok: false, error } and the old document stays
```

Nothing writes `document.nodes` directly. The editor commits operations for a gesture as one undo
step, an agent sends them through a tool, and sync replays them on the shared copy, so one path
carries validation, undo and multiplayer.

## Libraries

| Library | Used for                                                                                              |
| ------- | ----------------------------------------------------------------------------------------------------- |
| `paper` | Path maths only: boolean operations, outlines and anchors, through a headless scope (`paperScope.ts`) |

There is nothing else. The package is pure: **no DOM, no file system, no network**, so it runs
unchanged in the browser and in Node.

## Use it on its own

Add `"@designo/core": "workspace:*"` to another workspace package.

```ts
import { applyOperations, createDocument, getDesignPages } from '@designo/core'

const document = createDocument('file-1', 'Poster', 'page-1')
const result = applyOperations(document, [
  {
    kind: 'create',
    id: 'frame-1',
    type: 'frame',
    parentId: 'page-1',
    properties: { name: 'A4', x: 0, y: 0, width: 595, height: 842 }
  }
])
if (!result.ok) throw new Error(result.error)
console.log(getDesignPages(result.document).length)
```

The operation shapes are the `DesignOperation` union in `types.ts`, told apart by `kind`; they are
what `apply_ops` accepts over MCP. Run the package's tests with:

```sh
pnpm vitest run packages/core
```

## Where it is used

Everywhere: it is a dependency of every other package. See [the architecture](../architecture.md)
for how the pieces fit.

## Known limits

- It knows nothing of files, accounts or fonts on disk; those belong to `@designo/storage`,
  `@designo/auth` and `@designo/fonts`.
- Text is stored as a string, spans and a font list. Measuring and breaking it into lines is
  `@designo/text`, which needs HarfBuzz.
