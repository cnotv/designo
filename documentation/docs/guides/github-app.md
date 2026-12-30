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

## From the editor

**Create app on GitHub** in the Export section opens a dialog for the framework, the repository
name and Private or Public; the first time it also takes the GitHub token. The editor calls the
routes below, and works the same on a server with sign-in, where the token belongs to the account,
and on a local one with no sign-in, where it belongs to the one person (or comes from
`DESIGNO_GITHUB_TOKEN`).

## Self-hosted

On a server with sign-in, each account keeps its own GitHub token, so repositories land under
the account that asked. The token is saved with `PUT /api/github-token` (`{ "token": "..." }`),
checked with `GET` (which only says whether there is one) and forgotten with `DELETE`; it is
stored in `github-tokens.json` in the data folder, readable only by the server's user, and is
never sent back. Then either way works:

- An agent signed in over `/mcp` calls `create_github_app` with the `github` destination. It has
  no `folder` destination there, because a folder path would name the server's disk.
- `POST /api/files/<file id>/app` with `{ "framework", "repositoryName", "isPrivate" }` does the
  same for the editor. It answers 409 when the account has no token and 502 with GitHub's reason
  when GitHub refuses (a name already taken, a token without the right to create repositories).

## Limits

- Pictures are not copied; image elements point at `assets/<asset id>`. The result warns.
- A folder is only for the local stdio MCP server; the editor always pushes to GitHub.
