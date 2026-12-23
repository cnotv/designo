---
name: designo-rules
description: >-
  Read before building or changing any Designo design, and again before correcting one: what an
  agent must never do in a design, because it breaks the PDF export or loses what is stored, and why
  each printed page is a design page of its own.
---

# Designo Rules

Every rule below holds for a new design and for every later change to it, a correction the owner
asks for in the same conversation included.

## Only characters a font has

- **Never write a character no font has.** The canvas borrows a system font for it, so it looks
  right, but the PDF export draws only with the fonts Designo can fetch and stops at that text.
  These have none: `↻` `↺` `⟲` `⟳` and most emoji (`🚀` `✅` `🔥` `🎉` and the like).
- These export, so use them instead: `→` `←` `↑` `↓` `↗` `↘` `✓` `✔` `✗` `★` `☆` `■` `□` `●` `○`
  `•` `·` `—` `–` `“` `”` `…` `⏎`. Draw a loop as `→ back to` or as a path with an arrowhead, and
  an icon as a path or a shape, never as an emoji.
- With the MCP server, `measure_text` fails for a text a font cannot draw: run it on any other
  unusual character before writing it.

## One design page for each printed page

- **Never put two posters, sheets or screens on one design page**, beside or below each other. The
  PDF export prints them as one long strip. Each is its own design page, made with `createPage` and
  named for what it holds, with one frame that has a `pdfPage`: 1, 2 and so on.
- This holds for any frame that is a whole page, with or without a `pdfPage`. The server refuses a
  second artboard on a page, but it cannot tell that a plain frame was meant as one.
- Read the tree of the file before changing a design. When one page holds several posters, tell the
  owner and offer to split it before restyling anything.
- To split a page, use one batch: `createPage`, then `move` each extra frame to its new page, then
  `update` each frame with its `pdfPage`. Every node keeps its id, links and comments.

## One design for light and dark

- **Never copy a page to make its dark version.** Bind the colours to variables, give each a
  `darkValue`, then pass `theme: "dark"` to a render or an export, or set `theme: "dark"` on the page.

## Keep what is stored

- **Never delete a file, or make a new one in its place.** Its id, links and comments go with it.
- **Never answer a correction with a new file.** Edit the file the design is in, with operations on
  the nodes that are there.
- **Never delete a node the owner did not ask you to remove.** Change it instead of redrawing it.
