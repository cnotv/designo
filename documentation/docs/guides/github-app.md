---
sidebar_position: 5
---

# Generating an app

A design becomes a real project: a component for each frame, an app that switches between them,
a test that renders each screen, lint, a build, and the GitHub Actions that check and deploy it.
How the pieces fit is in [Architecture](../architecture.md#generating-an-app-from-a-design).

## What you get

Pick Vue 3, React or plain JavaScript. All three use Vite and are built, linted, type-checked
(not plain JavaScript) and tested when generated.

| File                           | Holds                                                            |
| ------------------------------ | ---------------------------------------------------------------- |
| `src/components/`              | One component for each frame on a design page                    |
| `src/App.*` or `src/main.js`   | Shows the screens, with buttons to switch when there are several |
| `src/screens.test.*`           | Renders every screen                                             |
| `.github/workflows/test.yml`   | Lint, type check, tests and build on every push and pull request |
| `.github/workflows/deploy.yml` | Builds and deploys to GitHub Pages on a push to `main`           |

Turn Pages on in the new repository (Settings, Pages, source: GitHub Actions) once.

## Run it on your own machine, with no hosting

The local MCP server needs no account, no server and no GitHub. Ask an agent to call
`create_github_app` with a folder:

```json
{
  "fileId": "...",
  "framework": "react",
  "destination": { "kind": "folder", "folderPath": "/Users/me/projects/my-app" }
}
```

The folder must be empty or not exist. Then `pnpm install && pnpm dev` runs it. The same call
with `"destination": { "kind": "github", "repositoryName": "my-app" }` creates the repository and
pushes the project in one commit. That needs a token that may create repositories, set before the
server starts:

```sh
DESIGNO_GITHUB_TOKEN=github_pat_... pnpm mcp
```

Use a fine-grained token with read and write access to repository contents and administration.
The token is read once, is not an argument of any tool and never appears in a result or an error.
A folder is refused on a shared server, where it would name the server's disk.

## Limits

- Pictures are not copied; image elements point at `assets/<asset id>`. The result warns.
- The editor button and a token setting are not built yet; today the workflow is the MCP tool.
