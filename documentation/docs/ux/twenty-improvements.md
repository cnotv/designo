# The twenty improvements

Twenty small changes, each a single pull request. Each was drawn in Designo first, then built
with a story and checked on a phone.

## Orientation

| Change                                     | Why                                                                                                              | Pull request                                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| File name in the top bar, renamed in place | A person could not see which file was open.                                                                      | [288](https://github.com/cnotv/designo/pull/288)                                                   |
| Keyboard shortcuts sheet                   | Shortcuts were only in the docs; the sheet lists them in the editor.                                             | [292](https://github.com/cnotv/designo/pull/292)                                                   |
| Tool hint line                             | Choosing a tool said nothing about what it does or how to leave it, which is hardest on a phone with no Esc key. | [385](https://github.com/cnotv/designo/pull/385)                                                   |
| Empty Components tab explained             | An empty tab looked broken; it now says what a component is and offers the first step.                           | [319](https://github.com/cnotv/designo/pull/319)                                                   |
| Reason on a greyed align button            | A disabled button gave no clue. Pointing at it, tabbing to it or tapping it says what to select.                 | [300](https://github.com/cnotv/designo/pull/300), [303](https://github.com/cnotv/designo/pull/303) |

## Layers and pages

| Change                                   | Why                                                                                      | Pull request                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Rename a layer from its row              | Renaming meant finding the Layer section of Properties.                                  | [290](https://github.com/cnotv/designo/pull/290) |
| Search the layers list                   | A long list could only be scrolled.                                                      | [305](https://github.com/cnotv/designo/pull/305) |
| Lock a layer                             | A background could not be kept out of the way of clicks and marquees.                    | [311](https://github.com/cnotv/designo/pull/311) |
| Fold or open every layer with one button | A long list was folded one frame at a time.                                              | [374](https://github.com/cnotv/designo/pull/374) |
| Duplicate a page                         | Copying a page meant copying its layers by hand.                                         | [294](https://github.com/cnotv/designo/pull/294) |
| Duplicate a file                         | The files list had no copy.                                                              | [325](https://github.com/cnotv/designo/pull/325) |
| Selection path in Properties             | Reaching the frame around a small shape meant hunting for it. Each parent is now a link. | [405](https://github.com/cnotv/designo/pull/405) |

## Editing

| Change                            | Why                                                                                                                                   | Pull request                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Edit several layers at once       | With several layers selected the panel only counted them. It now shows shared fill, stroke and opacity, with Mixed where they differ. | [361](https://github.com/cnotv/designo/pull/361) |
| Eyedropper beside fill and stroke | Matching a colour from the screen needed another tool. Available where the browser supports it.                                       | [317](https://github.com/cnotv/designo/pull/317) |
| Recent and file colours           | Reusing a colour meant retyping its hex value.                                                                                        | [339](https://github.com/cnotv/designo/pull/339) |
| Frame size presets                | Phone, tablet and desktop sizes had to be typed.                                                                                      | [348](https://github.com/cnotv/designo/pull/348) |
| Export in the top bar             | Exporting meant scrolling Properties to its last section.                                                                             | [352](https://github.com/cnotv/designo/pull/352) |

## Safety and the phone

| Change                       | Why                                                                                                                                    | Pull request                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Restore toast after a delete | Deleting a layer was silent. The toast offers **Restore** for a few seconds. It is not called Undo, to keep one meaning for that word. | [296](https://github.com/cnotv/designo/pull/296) |
| History list beside Undo     | Reaching an earlier state meant pressing Undo and counting. The list names the latest steps and goes back to before the chosen one.    | [368](https://github.com/cnotv/designo/pull/368) |
| Zoom buttons on a phone      | Zoom was in the settings menu or a two finger pinch. A plus and a minus sit on the canvas.                                             | [396](https://github.com/cnotv/designo/pull/396) |

## Where the built version differs from the drawing

The drawings were sketches, so a few things changed on the way to the real editor:

- The delete toast button says **Restore**, because **Undo** already names the top bar button.
- The empty Components tab button says **Add a component page**, so it differs from the header icon.
- A locked layer lets clicks through to what is behind it, rather than swallowing them.
- The eyedropper uses the browser's own picker, so it appears only where that exists.
- A greyed button's reason opens by tap on a phone as well as by hover on a desktop.
