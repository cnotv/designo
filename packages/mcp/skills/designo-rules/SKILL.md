---
name: designo-rules
description: >-
  Read before building or changing any Designo design, and again before correcting one: what an
  agent must never do in a design, because it breaks the PDF export or loses what is stored.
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

## Keep what is stored

- **Never delete a file, or make a new one in its place.** Its id, links and comments go with it.
- **Never answer a correction with a new file.** Edit the file the design is in, with operations on
  the nodes that are there.
- **Never delete a node the owner did not ask you to remove.** Change it instead of redrawing it.
