---
sidebar_position: 7
---

# Storybook checks

Every part of the editor has a story that works it: a play function presses the visible control,
then checks what the person sees and what changed in the document. Editing stories also undo and
redo their change. Accessibility problems fail a story too. CI runs all of them in the
`storybook` job.

## Hosted

The built Storybook is served beside the docs at `https://cnotv.github.io/designo/storybook/` and
beside the demo of every pull request preview, at `/storybook/`. The
[start page](https://cnotv.github.io/designo/) links to it, and search engines are told to stay out.

## Start page

Storybook opens on **Welcome**, an MDX page at `packages/editor/src/Welcome.mdx` (shown by
`@storybook/addon-docs`). It points to what is on this page and to the other guides; keep it short
and update it when the way stories run changes.

## Watch a story

A story opened in Storybook plays at a pace a person can follow, with a dot where the pointer is.
**Speed** in the toolbar chooses it, for every story until it is changed:

| Speed          | What happens                                                                            |
| -------------- | --------------------------------------------------------------------------------------- |
| Slow (default) | half a second between clicks and keys, drags over a second, typed text letter by letter |
| Normal         | the same, about two and a half times as fast                                            |
| Instant        | no waiting and no dot                                                                   |

Under Vitest, in CI too, it is always Instant. An address can name it with
`&globals=speed:instant`. Leaving a story while it plays reloads its frame, so none of its steps
reaches the next one.

## Run them

```sh
pnpm --filter @designo/editor exec playwright install chromium   # once
pnpm test:storybook                                              # every story, headless
pnpm test:storybook FilesView                                    # one file
pnpm storybook                                                   # http://localhost:5330
```

If Playwright's Chromium cannot be downloaded, point `STORYBOOK_CHROMIUM` at another Chromium
executable.

## What a story runs in

- A new Pinia per story, and empty browser storage.
- No network. A request under `/api/` gets a 404, which starts the demo with its bundled samples.
  A request to another host fails as if offline.
- `parameters.sample` opens one of the sample files. The stories list one file per feature, so they act on a whole file; `parameters.mergedSample` lists the demo's merged sample files, one per theme, instead. `parameters.server` answers requests, keyed
  by method and path (`GET /api/connections`), or by full address for another host.

## Write one

Put the story file beside the component, as `Name.stories.ts` or `Name.topic.stories.ts`. Helpers
live in `packages/editor/src/testing/`:

| File                | What it gives                                              |
| ------------------- | ---------------------------------------------------------- |
| `storyHarness.ts`   | the sample ids, the running stores, waiting for the canvas |
| `canvasGestures.ts` | click, drag, wheel and pinch at world coordinates          |
| `storyDocument.ts`  | reading the document, undo and redo checks                 |
| `panelFields.ts`    | fields and choices of the properties panel                 |
| `textField.ts`      | typing in the text box on the canvas                       |
| `userEvent.ts`      | Storybook's user events at the chosen speed                |
| `pace.ts`           | the speed of the running story and its pointer dot         |
| `storyServer.ts`    | a server holding one file                                  |
| `storyFonts.ts`     | the default font, for what needs real glyphs               |

Import `userEvent` from `testing/userEvent.ts`, never from `storybook/test`, and never write a delay
in a story: the helpers hold the pace.

`src/components/storyCoverage.test.ts` fails when a component has no story file. A component that
is only worked through its parent is named there with that parent's story file.

A phone story sets the 390 px viewport with `parameters.viewport` and `globals.viewport`, and sends
`pointerType: 'touch'`.

## Story or unit test

What a person can do in the editor and see is checked by a story, once. A unit test is for what no
screen shows: tables of geometry and option values, parsers of files and server answers, refusals
of malformed input, operation shapes, requests sent to a server, how browser history is written,
the server, and every package other than the editor.

## Read a failure

The report names the story and the line of the play function. In `pnpm storybook`, open that story:
the Interactions panel steps through the play, the Actions panel lists every call on the editor and
files stores, and the Accessibility panel names the rule that failed. CI uploads the built
Storybook as the `storybook` artifact.

A dialog or menu fades in and out, so wait for what it shows, or for it to be gone, with
`waitFor`. An accessibility rule that a library's own markup breaks is turned off by its id, in
that story only, with the reason in a comment.
