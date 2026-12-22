---
sidebar_position: 7
unlisted: true
---

# Storybook checks

Every part of the editor has a story that works it: a play function presses the visible control,
then checks what the person sees and what changed in the document. Editing stories also undo and
redo their change. Accessibility problems fail a story too. CI runs all of them in the
`storybook` job.

## Hosted

The built Storybook is served beside the docs at `https://cnotv.github.io/designo/storybook/` and
beside the demo at `/storybook/`, every pull request preview included. Nothing links to it, search
engines are told to stay out, and this page is unlisted.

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
- `parameters.sample` opens one of the sample files. `parameters.server` answers requests, keyed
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
| `storyServer.ts`    | a server holding one file                                  |
| `storyFonts.ts`     | the default font, for what needs real glyphs               |

`src/components/storyCoverage.test.ts` fails when a component has no story file. A component that
is only worked through its parent is named there with that parent's story file.

A phone story sets the 390 px viewport with `parameters.viewport` and `globals.viewport`, and sends
`pointerType: 'touch'`.

## Read a failure

The report names the story and the line of the play function. In `pnpm storybook`, open that story:
the Interactions panel steps through the play, the Actions panel lists every call on the editor and
files stores, and the Accessibility panel names the rule that failed. CI uploads the built
Storybook as the `storybook` artifact.

A dialog or menu fades in and out, so wait for what it shows, or for it to be gone, with
`waitFor`. An accessibility rule that a library's own markup breaks is turned off by its id, in
that story only, with the reason in a comment.
