---
sidebar_position: 10
---

# MCP server (`@designo/mcp`)

`@designo/mcp` is the Model Context Protocol server that lets an agent read and edit designs with
no plan limits. It runs over stdio (`pnpm mcp`) or is mounted on the editor's production server at
`/mcp` for connected agents. The tools themselves are listed in [the MCP guide](../guides/mcp.md);
this page is about how the package is built.

## What it does

- `createDesignoServer` (`server.ts`) registers the tools: files and nodes (`list_files`,
  `create_file`, `get_document_tree`, `get_node`, `create_node`, `update_node`, `delete_node`,
  `apply_ops`), pictures (`create_image_upload` only when the host passes `createImageUpload`), fonts, libraries, `get_screenshot`, `export_svg`, `export_pdf`,
  `export_code`, `check_ats`, `import_pdf`, comments, selection and page setup.
- **Skills** (`skills/`, served by `get_skill`): instructions an agent loads before a template, a
  picture book or a card, so how an agent edits designs lives in markdown, not in the tools.
  Listing and reading them is the pure `skillFiles.ts`, exported as `@designo/mcp/skillFiles`, which
  the editor's AI chat uses on the same files bundled into the page.
- **Screenshots**: SVG from `@designo/exporter`, rasterised by resvg in a worker
  (`rasterizeWorker.ts`) so a slow draw does not block other tools.
- **Text**: `textLayout.ts` runs the `@designo/text` engine over the fonts of the data directory.
- **Accounts**: with sign-in on, a token resolves to an account folder and the server runs with
  `dataDirectory` set to it (`accountDirectory.ts`).
- `installOpencode.ts` writes the configuration for OpenCode.

## How it works

```
agent ─ stdio or HTTP ─▶ tool handler ─▶ zod input ─▶ @designo/storage
                                              │             └ applyOperationsToFile
                                              └ screenshots, export, ATS, import
```

Every tool validates its input with a zod schema and changes a file only by sending operations
through storage. A tool that edits a file somebody has open goes through `@designo/sync`, so the
editor shows the change live.

## Libraries

| Library                     | Used for                                                          |
| --------------------------- | ----------------------------------------------------------------- |
| `@modelcontextprotocol/sdk` | The server, tool registration and transports                      |
| `@resvg/resvg-js`           | Rasterising the SVG for `get_screenshot`                          |
| `zod`                       | Tool inputs                                                       |
| `tsx`                       | Running the TypeScript entry (`src/main.ts`)                      |
| workspace packages          | core, storage, exporter, text, fonts, ats, pdf-import, sync, auth |

## Use it on its own

```sh
DESIGNO_DATA_DIR=~/designs pnpm mcp
```

or in an agent's configuration:

```json
{ "mcpServers": { "designo": { "command": "pnpm", "args": ["--dir", "/path/to/designo", "mcp"] } } }
```

From code, `createDesignoServer(context)` returns the server for any MCP transport. A new tool
needs a test in `packages/mcp/src/tools.test.ts`, a line in the guide and registration in
`server.ts`.

```sh
pnpm vitest run packages/mcp
```

## Where it is used

By agents directly (stdio) and by `packages/editor/server/mcpEndpoint.ts` for agents connected
through OAuth.

## Known limits

- A screenshot is the SVG render, so it can differ from the editor's WebGL by the tolerances in
  [render parity](../guides/render-parity.md).
- Tools work on one data directory per server process.
