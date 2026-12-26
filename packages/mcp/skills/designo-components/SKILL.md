---
name: designo-components
description: >-
  Use before building any Designo design (a poster, cheat sheet, flyer, slide, sheet, page,
  template or grid of similar items), and whenever a design holds the same part more than once,
  such as a tag, label, button, card, header, badge, list row or sheet of identical tiles. Says
  how a design fills the editor's Pages and Components sections. Also for designing reusable components, a component library
  in a file, changing every copy of a part at once, reusing a component of another file, and
  keeping colours and text styles as variables instead of repeated values.
---

# Designo Components

Design a part once on a component page, place instances of it on design pages, and change the
original to change them all.

## Keep what is stored

What a Designo server holds belongs to its users. To change a design, edit the existing file with
operations. Never delete a file, or make a new one in its place: its id, links and comments go with
it. Edit the nodes that are there rather than removing and redrawing them. Delete only what the
owner asks you to delete.

## Pages, artboards and components

The editor shows a file in three sections, and a design fills each of them:

| Section    | What goes there                                                  | Made with                                          |
| ---------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| Pages      | One design page per printed page, poster, sheet, screen or slide | `createPage`, named for what it holds              |
| Layers     | On each design page, one artboard holding that page's content    | `create` a `frame` on the page, sized and printed  |
| Components | Every part that appears twice, on a component page               | `createPage` with `isComponentPage`, `isComponent` |

An artboard is a frame that is a page: it has a `pdfPage`, a bleed, facing, guides, `isMaster` or
a `masterId`. Two posters are two design pages with one artboard each, never two artboards side by
side on one page, and never one inside the other: the server refuses an artboard inside an
artboard, at any depth, and refuses a second artboard beside another on one design page (a master
is not counted). Inside an artboard, a frame only lays out its children (a row or column
with `layoutMode`, a card, a repeat); a set of shapes that moves together is a `group`.

Before you report done, `get_document_tree` from each page: the design pages match the printed
pages, each holds one artboard, and a design with any repeat has a component page.

## The rule: define once, place many

Never draw the same thing twice. A part that appears a second time is a component with instances.
A colour or text style used twice is a variable or a text style. The same logic as a web design
system applies: one source of truth, many uses. Before the first `create`, list what repeats
(the tiles on a sheet, the cards in a row, the footer on every page) and build each as one thing.

A sheet of 18 gift tags that differ only by name is one `Tag` component, 18 `createInstance`
operations at computed `x`, `y`, and one text override each. It is never 18 frames with 4 children
each.

| Web or app concept           | In Designo                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| Design token (colour)        | `setVariable`, then `bindings` on nodes, so one change reaches all                           |
| Type scale, text style       | `setTextStyle`, then `textStyleId` on texts                                                  |
| Outlined or shadowed text    | `stroke`, `strokeWidth` and `shadow` in the same `setTextStyle`, never repeated on each text |
| Spacing and size scale       | Pick a base unit (4 or 8 pt) and use only its multiples; write it on the style page          |
| Component                    | A frame with `isComponent` on a component page                                               |
| Instance with props          | `createInstance`, content in overrides (`<instance id>:<node id>`)                           |
| Many of the same part        | A layout frame with `repeatOf` and `repeatCount`: one layer, not N `createInstance` calls    |
| Variant                      | A sibling component named `Tag / Birthday`, `Tag / Plain`; never a copied instance detached  |
| Atoms, molecules, organisms  | Components hold no components, so compose on the page: a layout frame filled with instances  |
| Flex row or column, gap      | A frame with `layoutMode`, gap and `fill` sizing instead of hand placed `x`, `y`             |
| Grid                         | Rows of layout frames, or computed `x`, `y` from column and row index with one fixed gutter  |
| Layout template              | A master page (`isMaster`, `masterId`) for footer, folio and anything on every page          |
| Content apart from structure | Names and text live in overrides or a list you loop over, never in a redrawn layout          |
| Shared library               | `import_component` from another file; `setSharedLibrary` to publish (only when asked)        |
| Style guide page             | One page naming the variables, text styles and components, so the next agent finds them      |

## Repetition check

Run it before a build, and again before you report done.

1. Same name, same size and same child layers more than once, not as instances: it is a component.
2. Same hex, font size or font in three or more places, not bound: it is a variable or a text style.
3. Same footer, header, page number or rule on several pages: a master page.
4. Same offset between neighbours typed by hand: a layout frame, or one computed gutter.
5. A part that differs in one thing: an override. Differs in structure: a variant component.
6. A detached instance is a repeat in disguise. Use `detachInstance` only for a true one off.

In a file that already holds copies, do not delete them to tidy up: that breaks the rule below.
Report each repeat to the owner, offer the component, and replace the copies only on their yes.

## 1. Look first

`get_document_tree` shows the pages. A page with `isComponentPage` holds components, and a node with
`isComponent` is one, wherever it sits. Also read the variables and text styles. Reuse a component,
variable or style that fits before making another, then `list_libraries` for other files.

## 2. Design

One `apply_ops` batch, with your own ids:

1. `createPage` with `properties: { "name": "Buttons", "isComponentPage": true }`
2. `create` a `frame` on that page for each component, then its children inside the frame
3. `update` each frame with `patch: { "isComponent": true }`

Name the component and its layers for what they are (`Primary button`, `Label`): overrides are found
by those names. A component cannot hold another component or an instance.

## 3. Use

`createInstance` with `componentId`, a design page or a frame on it as `parentId`, and `x`, `y`. Do
not copy the nodes by hand.

## 4. Adjust one instance

`update` the node `<instance id>:<component node id>`, such as `order-button:button-label`. The
changed property is an override. `resetOverrides` drops it. Layers cannot be added, removed or moved
inside an instance.

## 5. Change them all

`update` the original. Every instance follows, except overridden properties. For a one-off that
should stop following, `detachInstance`.

## 6. Reuse across files

`list_libraries` shows the components of other files. `import_component` (`fileId`, `sourceFileId`,
`componentId`, and `accountId` for another account's file) copies one in, read only, and returns the
id to pass to `createInstance`. Do not redraw a part another file already has.

Nothing changes on its own. `get_library_updates` says which copies trail their source;
`update_component` accepts one, only when the person asks. A `missing` source leaves the copy
working. `unlinkLibraryComponent` in `apply_ops` turns a copy into an ordinary component to edit.

To share a file's components with other accounts on the server: `setSharedLibrary` with
`shared: true`, again only when asked.

## 7. Check

`get_screenshot` of a design page. Component pages are left out of `export_pdf`.
