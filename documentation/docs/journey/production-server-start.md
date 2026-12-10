# Why the production server stopped starting

Findings from #240. Every deploy after the rules skill landed answered 502: the container restarted
in a loop, while every check on the pull request had passed.

## Two ways the same code runs

The editor's code runs in two places, and only one of them goes through a bundler.

| Where                 | Loaded by                             | Understands `?raw` and other Vite imports |
| --------------------- | ------------------------------------- | ----------------------------------------- |
| The browser           | Vite                                  | Yes                                       |
| Unit tests            | Vitest, which is Vite                 | Yes                                       |
| The production server | Plain Node, on the TypeScript sources | No                                        |

The server imports a few editor modules to share their logic, here the chat history route, which
builds a transcript with a function from the chat module. When the chat module began importing the
rules skill as `SKILL.md?raw`, the server inherited that import, and Node refused it on start. Every
test still passed, because every test ran through Vitest.

```mermaid
flowchart LR
  A[productionServer] --> B[chatHistoryRoute]
  B --> C[aiChatHistory]
  C --> D[aiChat]
  D -->|was| E["SKILL.md?raw"]
  F[useAiChat, browser only] --> G[aiChatRequest]
  G --> E
```

## The model

- **A module the server imports stays plain TypeScript.** No `?raw`, `?url`, CSS, `import.meta.glob`
  or any other import that only a bundler resolves, anywhere in what it imports.
- **Bundler-only imports live in a module only the browser loads.** The rules skill is read in
  `aiChatRequest.ts`, which builds the request to the model and is imported by the chat composable,
  never by the server.
- **One test starts the server the way the container does.** It imports `createProductionServer.ts`
  in a plain Node child process, so a bundler-only import anywhere under it fails the checks with
  the same error the container would print, instead of failing the deploy.
