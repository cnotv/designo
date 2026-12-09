---
name: designo-practice-sheet
description: >-
  Use when someone wants a printable practice sheet made from a tutorial video: drawing, lettering,
  handwriting, anatomy or any skill learned by repeating a study. Watches the video, captures the
  reference studies, and builds a PDF in Designo with one row per study and blank attempt boxes.
---

# Designo Practice Sheet

Turns a tutorial video into a worksheet the learner prints and draws on. The sheet teaches the
video's own method with the video's own examples. It does not invent a method of its own.

## Keep what is stored

Edit an existing Designo file with operations. Never delete a file or make a new one in its place.
Load `designo-components` with `get_skill` before building: the row, the header and the footer are
components and a master page, and colours are variables.

## 1. Watch the video first

Never design from the title or from memory. A generic method (for example sphere and circle
construction) is usually not what the video teaches, and the learner notices at once.

1. Identify the video, then actually watch it. A page fetch of a video site is often refused; use a
   browser the session has (the built-in pane or Chrome), theatre mode, and seek on the progress bar.
2. Write down the method as the video states it: the levels or steps, what each adds, and what it
   forbids. Use its words for the headings.
3. Find one clear frame per level where the finished study is shown. Seek with the controls hidden
   (move the pointer away), reject the cookie banner, and re-seek when an ad interrupts. Crop the
   frame to the study with the browser's zoom action.
4. Note the credit: author, title, and that the sheet is for personal study.

## 2. Isolate every study

The learner draws each study on its own, so a whole frame is not a reference.

1. Segment each level image into its separate drawings: threshold against the median background,
   dilate about 9 px, take connected components and drop the small ones (OpenCV).
2. Where the drawings touch or an outline joins them, define the boxes by hand.
3. Number the crops in reading order, level by level, and keep a list of level, number, file, width
   and height.
4. Check them on a contact sheet. Say which crops still carry a sliver of a neighbour.

## 3. Lay out the sheet in Designo

- One page per five studies, A4 (595 x 842), a frame with `pdfPage` per page.
- A `row` component: a narrow number column, a reference slot, then three attempt boxes. Three is
  the default: copy it, then redraw it from memory or at a new angle. Offer four or five.
- A `header` component with the column titles, a repeating frame (`repeatOf`, `repeatCount` 5,
  `repeatColumns` 1) for the rows, and a master page with a running header and the credit in the
  footer with `{page}`.
- Absolute coordinates on the page, also for text inside a component.
- A first page intro: what the method is, in two or three lines, and how to use the rows.

## 4. Pictures: what the server cannot do

The server cannot read files from the agent's sandbox or the user's disk: `add_image` with `path`
fails with ENOENT. The `data` option (base64) works, but a long string cannot be copied reliably
by hand: strings over about 8,000 characters come back truncated or wrong, giving corrupt or blank
images. Do not retry a large image that way.

Instead, export the layout with `export_pdf` and put the crops, numbers and labels on the exported
pages in code (reportlab to draw an overlay, pypdf to merge it), using the same coordinates as the
rows. Fit each crop inside its slot, centred. Say plainly in the hand off that the reference
pictures live in the overlay, so re-exporting from Designo alone gives empty reference slots.
Small images (a few kilobytes) can still go in with `data`.

## 5. Check and hand off

Render the pages (`pdftoppm`) and look at the first, a middle and the last. Check the numbering is
continuous, nothing overlaps the footer, and each crop sits inside its slot. Deliver the PDF and a
two line summary: pages, studies, attempts per study, and the known limits.
