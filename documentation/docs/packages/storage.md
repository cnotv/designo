---
sidebar_position: 2
---

# Storage (`@designo/storage`)

`@designo/storage` reads and writes Designo files on disk. It validates everything that comes from
a file, the network or an agent before it is typed, keeps writes atomic, stores pictures and fonts,
and upgrades older files to the current format.

## What it does

- **Documents**: `readDocument`, `writeDocument`, `listDocuments`, `deleteDocument` over a data
  directory, one JSON file per design. `resolveDataDirectory` reads `DESIGNO_DATA_DIR` and falls
  back to `~/.designo-data`. A write lands atomically, so a reader never sees half a file.
- **Applying a batch to a file**: `prepareOperations` and `applyOperationsToFile` validate a batch
  with `operationInputSchema`, run `applyOperations` from core and save the result.
- **Pictures and fonts**: `writeAsset` and `readAsset` keep pictures by content hash, checked by
  signature (`detectImageType`) and a size cap. `writeFontFile`, `listFontFiles` and
  `readFontFile` do the same for uploaded fonts.
- **Libraries**: reading components from other files for the library feature.
- **Migrations**: `parseStoredDocument` detects a file's `formatVersion` and runs each step of
  `MIGRATION_STEPS` in order until it reaches the current one, then validates it.
- **Schemas** (`@designo/storage/schemas`): the zod schemas for operations, ids, uploaded font
  summaries and the font family list.

## How it works

```
file on disk ─▶ parseStoredDocument ─▶ migrate step by step ─▶ zod validate ─▶ DesignDocument
agent / network JSON ─▶ operationInputSchema ─▶ OperationInput[] ─▶ applyOperationsToFile
```

The rule is **validate at the edges**: data from disk, the network or an agent goes through a
schema here before the rest of the code sees it as a type. To add a format change, add the next
numbered step to `MIGRATION_STEPS` in `migrations.ts`: a pure function from the raw old document
to the raw new one.

## Libraries

| Library                  | Used for                                        |
| ------------------------ | ----------------------------------------------- |
| `zod`                    | Every schema: documents, operations, ids, fonts |
| `@designo/core`          | The document and operation types                |
| `node:fs`, `node:crypto` | Atomic writes and content hashes                |

## Use it on its own

```ts
import { applyOperationsToFile, readDocument, resolveDataDirectory } from '@designo/storage'
import { operationInputSchema } from '@designo/storage/schemas'

const dataDirectory = resolveDataDirectory(process.env)
const operations = [
  operationInputSchema.parse({ kind: 'update', id: 'page-1', patch: { name: 'Cover' } })
]

await applyOperationsToFile(
  dataDirectory,
  'file-1',
  operations,
  (prefix) => `${prefix}-${Date.now()}`
)
console.log((await readDocument(dataDirectory, 'file-1')).name)
```

It uses Node's file system, so it runs on a server or in a script, not in a browser.

```sh
pnpm vitest run packages/storage
```

## Where it is used

The MCP server (every file tool), the editor's production server (`filesApi.ts`, `assetsApi.ts`,
`fontsApi.ts`), `@designo/sync` (which saves a room back to its file) and `@designo/fonts`.

## Known limits

- One JSON file per design, with no database. Two processes writing the same file rely on the
  sync hub's room to merge changes; plain writers last-write-win.
- A migration runs on read; the file on disk is upgraded the next time it is written.
