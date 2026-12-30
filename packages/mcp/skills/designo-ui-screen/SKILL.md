---
name: designo-ui-screen
description: >-
  Use when designing an app screen, a mobile or desktop web page, a landing page, a dashboard, a
  form, a settings page or a flow of screens in Designo. Covers the artboard sizes, the 8 pt grid,
  auto layout for every row and column, the states a screen must show, touch targets, and the check
  that catches what a glance at a screenshot misses.
---

# Designo UI Screen

A screen is built from rows and columns that resize, not from shapes placed by eye. Build it with
auto layout, from the style kit, and show every state it can be in.

## Keep what is stored

Edit the file the design is in. Add screens as pages; never replace a file or delete a page the owner
did not ask you to delete. `designo-rules` holds the rest.

## Before you start

1. Read `designo-rules` and `designo-components`.
2. Has the file a `Style kit` page? If not, run `designo-research` and `designo-style-kit` first, or
   ask the owner for the colours, the type and the radius. Do not draw a screen with raw hex values.
3. Say which screens and which states you will make, and for which width.

## 1. One design page for each screen

Each screen is its own design page, named for what it shows (`Home`, `Home empty`, `Settings`). A flow
is a row of pages, never several screens on one page.

| Target       | Artboard width | Notes                                              |
| ------------ | -------------- | -------------------------------------------------- |
| Phone        | 390            | Height as the content needs, 844 for a full screen |
| Tablet       | 820            |                                                    |
| Desktop page | 1440           | Content column 1120 at most, centred               |

Make the desktop and phone versions of one page as two design pages with the same component parts.

## 2. Build with auto layout

- The artboard is a vertical layout frame. Every section is a layout frame inside it. Every row of
  controls is a horizontal layout frame. Never place a text by `x` and `y` inside a card.
- Set `widthSizing: fill` for what should stretch, `hug` for what should shrink to its content, and
  `fixed` only for an icon, an avatar or an image.
- Use the 8 pt grid: every padding, gap, height and radius is a multiple of 4, and most of 8. Bind
  them to the kit's number variables.
- Text that wraps is `textWrap: true` in a `fill` width. Measure it with `measure_text` and set the
  height; a layout frame does not re-measure wrapped text after an override.
- Centred content: a layout frame with `layoutAlign` and `layoutCrossAlign` `center`, or a text as
  wide as its container with `textAlign: center`. Never a left-aligned text nudged by eye.

## 3. Reuse parts

A button, input, list row, card, tab bar or badge that appears twice is a component
(`designo-components`). Put the variants a screen needs as separate components (primary, secondary,
disabled), not as ten hand-edited copies.

## 4. Sizes that work on a finger

- A touch target is at least 44 by 44 pt on a phone, 32 on a desktop, even when the icon is smaller.
  Make the frame 44 high and the icon 20 inside it.
- Body text is at least 16 pt on a phone and 14 on a desktop. Nothing under 12.
- Keep 16 pt, at least, between the screen edge and the content on a phone.
- A bottom bar or a primary button sits in the thumb's reach, not the top corner.
- Nothing appears only on hover: a touch screen has no hover.

## 5. Show every state

For each screen, make the states it can be in, each as its own page or its own frame in a states
page: the normal one, empty (no data yet, with a clear next step), loading, error (what happened and
how to fix it), and a long one (the longest name, the largest number). A form also shows a field in
error and a disabled button. Never leave a state to the developer's imagination.

## 6. Hierarchy

- One primary action a screen. Make it the most prominent thing after the title.
- Three levels of text at most on a screen: title, body, caption. Use weight and size, not more
  colours.
- Group with space before lines. A gap of 24 between sections and 8 inside one reads as two groups.
- Align to one left edge. A column of text and controls shares its edge.

## 7. Check before done

1. `get_screenshot` of each page at scale 1, and of one at scale 2, light and dark.
2. `get_document_tree`: every text has `textStyleId`, every colour a binding, every row an auto layout.
3. Touch targets, text sizes and edge margins from section 4.
4. Contrast of text on its surface: 4.5 to 1 for body, in both themes.
5. The states of section 5 exist for every screen that has them.
6. No two nodes overlap unless one is the other's background, and nothing is cut by its parent.
7. The repetition check of `designo-components`.

When reviewing someone else's screen, report each failed point with the node ids and the numbers that
show it, and change nothing unless the owner asks.
