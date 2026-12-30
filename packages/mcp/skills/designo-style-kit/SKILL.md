---
name: designo-style-kit
description: >-
  Use after research and before drawing any app screen, site, brand sheet or slide set: turns a
  direction into the file's colour variables with dark values, spacing and radius numbers, and text
  styles, so every node binds to them instead of repeating a value. Also for restyling a design
  by changing the kit, a dark mode, or checking a palette's contrast.
---

# Designo Style Kit

A style kit is the set of named values a design is built from. Build it first, in the file, and bind
every node to it. A design drawn from copied hex codes cannot be restyled, and cannot go dark.

## Keep what is stored

Add the kit to the file that holds the design with `setVariable` and `setTextStyle`. Never make a new
file for it. Change a value in place; do not delete a variable that nodes use unless the owner asks.

## 1. Start from the direction

Read the Reference page made by `designo-research`. If there is none, write the choice in three lines
(accent, type direction, shape language) and ask the owner to confirm before building.

## 2. Colours: variables with dark values

Name colours by job, never by hue, so a restyle does not leave a lying name.

| Variable      | Job                                    |
| ------------- | -------------------------------------- |
| `page`        | The background behind everything       |
| `surface`     | Cards, sheets, inputs                  |
| `ink`         | Body text and icons                    |
| `muted`       | Secondary text, captions               |
| `line`        | Borders and dividers                   |
| `accent`      | The one action colour                  |
| `accent-soft` | A tint of the accent for selected rows |
| `danger`      | Errors and destructive actions         |
| `success`     | Done and saved                         |

- Give every colour variable a `darkValue` at creation. Never copy a page to make a dark version
  (`designo-rules`); render with `theme: "dark"` instead.
- One accent. A second accent needs a reason written on the kit page.
- Dark values are not inverted light values: lower the surface contrast, lift the accent a step, and
  keep text at least 4.5 to 1 on its surface (3 to 1 for text over 24 px). Check each pair from the
  numbers, then look at a dark screenshot.
- Never rely on colour alone to mean something. Pair an error colour with text or an icon.

## 3. Numbers: spacing, radius, size

Use `setVariable` with `kind: "number"` for the values nodes bind to: `radius-sm`, `radius-md`,
`radius-lg`, `gap-sm`, `gap-md`, `gap-lg`, `pad-card`. Pick a base unit, 4 or 8 pt, and make every
value a multiple of it. Write the base unit on the kit page. Bindable properties are `cornerRadius`,
`layoutGap`, `layoutPadding`, `strokeWidth`, `opacity`, `blur` and the type sizes.

## 4. Type: text styles

- One family for interface and, at most, one more for display. Check it exists with `list_fonts`, and
  measure with `measure_text` before sizing a box.
- A scale with a ratio between 1.2 and 1.33, from caption to display, rounded to whole points:
  `caption`, `body`, `body-strong`, `label`, `title`, `heading`, `display`.
- Create each with `setTextStyle` (family, size, weight, style, line height, letter spacing). Line
  height 1.4 to 1.6 for body, 1.1 to 1.25 for display. Tighten tracking a little on display sizes
  only.
- Never type sizes on a text node. Set `textStyleId`.

## 5. The kit page

`createPage` named `Style kit` holding one frame that shows what was made: the colour swatches in
light and, through a dark render, in dark; the number scale as bars; every text style set in its own
words. Draw it from the kit itself (bindings and `textStyleId`), so it proves the kit works. A
swatch is a frame with an auto layout, not a hand-placed rectangle and label.

## 6. Check before done

1. Every colour variable has a `darkValue`; no value is repeated under two names.
2. Every text pair passes the contrast numbers above, in light and in dark.
3. Every number is a multiple of the base unit.
4. `get_screenshot` of the kit page with `theme: "light"` and `theme: "dark"` at scale 1.
5. `get_document_tree` of the kit page: every node uses a binding or a style, none a raw hex or size.
6. Tell the owner the names of the variables and styles, so the screens use them.
