---
sidebar_position: 3
---

# Docs site and public demo

Everything public about Designo is on GitHub Pages, and none of it holds your files:

| Address                                        | What it is                                        |
| ---------------------------------------------- | ------------------------------------------------- |
| `https://cnotv.github.io/designo/`             | A start page that leads to the three below        |
| `https://cnotv.github.io/designo/introduction` | These docs                                        |
| `https://cnotv.github.io/designo/demo/`        | The editor with a bundled sample                  |
| `https://cnotv.github.io/designo/storybook/`   | [Storybook](./storybook.md), each part on its own |

`.github/workflows/github-pages.yml` builds all of it and publishes on every change to `main` that
touches the docs or a package. Pull requests build it without publishing, so a broken link fails
the pull request.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

To work on the start page and the docs locally, where the demo and Storybook are missing:

```sh
pnpm --dir documentation install --ignore-workspace
pnpm docs        # http://localhost:3000/designo/
```

## The demo

With no Designo server behind it, the editor notices the files API is missing and shows a bundled
sample, with a note pointing here. It is a look at the editor, not somewhere to keep work.

GitHub Pages answers only the demo's first page. Any other address in it, such as a copied link to a
file, gets the "not found" page, which sends the visitor back into the demo on that file. A link to a
folder opens the files list.

Sentry is off unless the repository has the secret `DESIGNO_SENTRY_DSN`: the build then adds
Sentry's loader script to the page
([Error reporting with Sentry](./self-hosting.md#error-reporting-with-sentry)).
