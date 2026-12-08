---
sidebar_position: 9
---

# Sync (`@designo/sync`)

`@designo/sync` makes live editing possible. It keeps each open file as a Yjs document so several
people and agents can edit at once, repairs what a merge can break, shows who is where, and saves
the result to the file. The model, repair and presence are pure; the hub in `@designo/sync/server`
is the one part that opens sockets.

## What it does

- **Live document** (`liveDocument.ts`): each node is a Yjs map of its properties.
  `seedLiveDocument` makes one from a `DesignDocument`; `readLiveDocument` reads it back;
  `applyOperationsToLiveDocument(yDocument, operations, origin)` applies the same
  `DesignOperation`s as every other edit and writes only the properties that changed.
- **Repair** (`repairDocument`): after a merge, fixes what concurrent edits can leave wrong, such as
  a node whose parent was deleted.
- **Presence**: `publishPresence` and `readPresence` carry each user's cursor and selection, with a
  colour from `presenceColor`.
- **Protocol** (`protocol.ts`): the messages a client and the hub exchange over a WebSocket.
- **Hub** (`createSyncHub`): one room per open file, kept in memory while someone is on it, saved
  to the file after every change, and following changes other processes make to the file. The route
  is `SYNC_ROUTE`.

## How it works

```
editor / agent ─ operations ─▶ applyOperationsToLiveDocument ─▶ Yjs update ─▶ other clients
                                          │
                  hub room ─ debounce ─▶ repairDocument ─▶ writeDocument (storage)
file changed on disk by another process ─▶ room reads it and merges
```

## Libraries

| Library                             | Used for                                                |
| ----------------------------------- | ------------------------------------------------------- |
| `yjs`                               | The shared document (CRDT)                              |
| `lib0`, `y-protocols`               | Encoding messages and the awareness (presence) protocol |
| `ws`                                | The WebSocket server in the hub                         |
| `zod`                               | Validating presence                                     |
| `@designo/core`, `@designo/storage` | Operations, and reading and writing files               |

## Use it on its own

```ts
import * as Y from 'yjs'
import { applyOperationsToLiveDocument, readLiveDocument, seedLiveDocument } from '@designo/sync'

const yDocument = new Y.Doc()
seedLiveDocument(yDocument, document)
const result = applyOperationsToLiveDocument(yDocument, operations, 'agent')
if (!result.ok) console.error(result.error)
console.log(readLiveDocument(yDocument)?.name)
```

To run a hub, `createSyncHub()` from `@designo/sync/server` and hand it the HTTP server's upgrade
requests; `packages/editor/server/syncRoute.ts` does exactly that.

```sh
pnpm vitest run packages/sync
```

## Where it is used

The production server's `/sync` route, the editor (through `y-websocket`) and the MCP tools that
edit a file somebody has open.

## Known limits

- A room lives in memory on one server; there is no clustering.
- Undo is per client history of operations, not Yjs's undo manager.
