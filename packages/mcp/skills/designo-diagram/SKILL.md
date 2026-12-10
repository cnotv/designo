---
name: designo-diagram
description: >-
  Use when building, changing or reviewing a flowchart, process or decision diagram, workflow
  chart, cheat sheet, infographic, legend or any poster made of boxes, arrows and labels in
  Designo. Covers connectors, decision shapes, labels, symbols, containers, sizing to the page and
  the review that catches what a screenshot at a glance misses.
---

# Designo Diagram

A diagram is read by following lines. Every line must start at one shape, end at another, and
carry its label next to it. Most diagram mistakes are geometry that looks fine at a glance and
breaks at full size, so this skill ends with a check done on numbers, not only on a screenshot.

## Keep what is stored

What a Designo server holds belongs to its users. To change a design, edit the existing file with
operations. Never delete a file, or make a new one in its place: its id, links and comments go with
it. Edit the nodes that are there rather than removing and redrawing them. Delete only what the
owner asks you to delete.

## Repeat nothing

A diagram is mostly repeats: the step card, the decision, the index row, the lane label, the
connector colour. Load `designo-components` with `get_skill` and run its repetition check before
the first `create`. One `Step card` component with overrides for the eyebrow, title, text and link;
one `Decision` component; colours as variables; eyebrow, title, body and label as text styles.
Nine cards drawn by hand are nine places to fix every later change.

## 1. Size and page first

- Ask, or take from the file, the output: a print size (A4 is 595 x 842 pt, A3 842 x 1191 pt) or a
  screen size. A page that says A4 is an A4 frame, or a frame with the same ratio when the file
  already works at another scale. Match the size of the other pages in the file.
- A new page of a multi page piece is its own design page (`createPage`) holding one artboard frame
  with its own `pdfPage`. Never put it beside or inside another page's artboard; the server refuses
  an artboard inside an artboard. `designo-components` says how pages and components fit.
- Fit the content to the page. When it does not fit, cut or split it; never stretch the frame past
  the print size and leave the label claiming A4.

## 2. Nest, do not stack

A frame is a container only when the nodes are its children. Create the frame, then every node
inside it with `parentId` set to that frame. A header frame with the title drawn on top as a
sibling looks right and falls apart the first time someone moves it. Nest the header content in
the header, the flow in the diagram area, each card's texts in the card.

## 3. Cards and panels hug their content

Cards, index rows, legends and text panels are layout frames: `layoutMode` `vertical`, a gap and
padding from the spacing scale, `heightSizing` `hug`. A fixed height guessed in advance leaves half
the card empty or cuts the text. A column of cards is a vertical layout frame of instances, not
hand typed `y` values. Free placement is for the flow itself, where shapes sit on a grid.

## 4. Lay the flow on a grid

- Pick a column for the main flow and put every shape's centre on it: `x = column - width / 2`.
  Side branches get their own columns at a fixed distance.
- One vertical gap between rows, sized for an arrow and its label (at least 32 pt).
- Leave a clear corridor for loop back lines, at least 16 pt from every shape they pass. A line
  touching a box reads as part of the box.

## 5. Connectors are paths

Draw every arrow as one `path` node, stroked, with `fill: null`. Path data is relative to the node's
`x`, `y`, so place the node at the arrow's start, draw from `0,0`, and give it the `width` and `height`
of the drawing so selection and layout see its real box.

- Straight arrow down, 40 long, open head 6 wide:
  `M6,0 L6,40 M0,33 L6,40 L12,33`, node at `x = column - 6`.
- Elbow (right, up, left into a box): one path, `M0,0 L40,0 L40,-120 L0,-120` plus the head.
- Same `strokeWidth` on every connector of one kind, round numbers (2 or 3).

Never build an arrow from a thin rectangle and a text glyph such as `▼` or `◀` for the head. A
glyph's box is not its ink: the head lands off the line, leaves a gap, and moves when the font
changes.

The arrow starts on the edge of one shape and its head touches the edge of the next: compute both
ends from the shapes' boxes. Every branch ends at a shape. A line that stops in empty space, or a
node that no line reaches, is a broken diagram, not a style.

## 6. Decision shapes

Draw a diamond as a `path`, `M60,0 L120,60 L60,120 L0,60 Z`, with its label as a sibling text
centred on it. Do not rotate a square 45 degrees: the rotated corners reach past the node's box by
about a fifth of its side, so they cover the arrows coming in and going out, and every distance
measured from the box is wrong. The same holds for any rotated shape: measure the rotated extent,
not `width` and `height`.

## 7. Labels

- A branch label (YES, NO, a condition) sits beside its own line, within 8 pt of it, just after the
  shape it leaves. A label far from the line could belong to any line.
- Text centred in a pill, a button or a shape is a text as wide as the shape with
  `textAlign: center`, or a layout frame with `layoutAlign` and `layoutCrossAlign` `center`.
  Never a left aligned text nudged by eye.
- Tracking is `letterSpacing`, never spaces typed between letters. A line break is a narrower text
  box or a deliberate `\n` in a heading; check it in the screenshot.
- Keep text off decoration. A glow, blob or pattern never sits under or over a label.

## 8. Symbols

`designo-rules` lists the characters that export and those that do not; follow it. On top of that,
a diagram draws its graphics: a line style in a legend is a short stroked path, an arrow is a path,
a loop marker is a path with a head. Box drawing characters (`━`, `┅`, `│`) and `▶` `◀` `▼` are not
in the exporting set and are never a connector or a legend sample. Look at every symbol you keep in
a screenshot at scale 2 before reporting done.

## 9. Build order

1. Tokens: variables for colours, text styles, the spacing scale.
2. Components on a component page: step card, decision, index row, legend item.
3. The page frame at its print size, then the containers nested inside it.
4. The flow shapes on the grid, then the connectors computed from their boxes, then labels.
5. Panels and legends as layout frames of instances.

## 10. Check before done

Run it on the numbers from `get_document_tree`, then on a screenshot.

1. Every connector's start and end touch a shape's edge, and its head sits on its own line.
2. No rotated shape: diamonds and markers are paths.
3. Every branch ends at a shape; every shape except start is reached by a line.
4. Every branch label is within 8 pt of its line.
5. No two nodes overlap unless one is the other's background; no text over decoration.
6. Every container's content is its children; moving the container moves it all.
7. No card or panel with a fixed height and empty space at the bottom.
8. The page size matches what the page says it is and the file's other pages.
9. `get_screenshot` of the page at scale 1, and of each decision and the legend at scale 2. Look
   for wrong glyphs, offset heads and cut text.
10. The repetition check of `designo-components`.

When reviewing someone else's diagram, report each failed point with the node ids and the numbers
that show it, and change nothing unless the owner asks.
