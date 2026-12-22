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
   browser the session has (the built-in pane or Chrome) and theatre mode.
2. Write down the method as the video states it: the levels or steps, what each adds, and what it
   forbids. Use its words for the headings.
3. Find one clear frame per level where the finished study is shown. Seek with the controls hidden
   (move the pointer away), reject the cookie banner, and re-seek when an ad interrupts. Crop the
   frame to the study with the browser's zoom action.
4. Note the credit: author, title, and that the sheet is for personal study.
5. Read the video description for the author's support link (see the intro page, section 3).

### Capturing frames: seek by keyboard

The progress bar snaps to chapters, so mouse seeking lands a few seconds off. Use the keys instead,
chained in one `browser_batch` call:

1. Click the video once to focus it and pause, then press `0` to go to the start.
2. Press `Right` with `repeat`: each press is 5 seconds, at most 100 per key action.
3. After each step wait 1 second, then `zoom` on the video area only.
4. Wait out ads, and wait or move the pointer away until the controls and the pause icon fade, or
   they end up in the crop.
5. If a frame shows the presenter instead of the drawing, or the drawing is half done, step back or
   forward by 5 seconds and capture again.

## 2. Isolate every study

The learner draws each study on its own, so a whole frame is not a reference.

1. Segment each level image into its separate drawings: threshold against the median background,
   dilate about 9 px, take connected components and drop the small ones (OpenCV).
2. Where the drawings touch or an outline joins them, define the boxes by hand.
3. Number the crops in reading order, level by level, and keep a list of level, number, file, width
   and height.
4. Check them on a contact sheet. Say which crops still carry a sliver of a neighbour.

## 3. Lay out the sheet in Designo

- One design page (`createPage`) per five studies, each holding one A4 (595 x 842) artboard frame
  with `pdfPage`; never several sheets on one design page, nor one inside another.
- A `row` component: a narrow number column, a reference slot, then three attempt boxes. Three is
  the default: copy it, then redraw it from memory or at a new angle. Offer four or five.
- A `header` component with the column titles, a repeating frame (`repeatOf`, `repeatCount` 5,
  `repeatColumns` 1) for the rows, and a master page with a running header and the credit in the
  footer with `{page}`.
- Absolute coordinates on the page, also for text inside a component.
- A first page intro, before the practice, as its own `pdfPage` 1 with the master applied. It
  holds, top to bottom:
  1. **Goal**: a very brief explanation of what the method trains, two or three lines.
  2. **Example**: one row of steps showing the method from start to finish. Use the number of steps
     the video defines (four levels means four). When the video defines none, use 5, taken from
     five progressive stages of one finished study. A small `step` component repeated across the
     row (`repeatOf`, `repeatCount`, `repeatColumns`) keeps the boxes equal; make the repeat frame a
     few points wider than the boxes so the last border is not clipped.
  3. **Source**: the video title, author and a clickable link to the video (a text node with `link`).
  4. **Support the author**, one line and one link, chosen in this order: the author's store or
     merchandise page, then a donation or membership page (Patreon, Ko-fi, Buy Me a Coffee,
     PayPal). A store or merchandise page wins over a donation page whenever both exist. When the
     description lists neither, write that no store or donation page is listed and link nothing; do
     not guess an address. If the link is rebuilt from shortened text in the description, say in
     the hand off that it is unconfirmed.
     Practice pages then start at `pdfPage` 2.

## 4. Pictures

When `create_image_upload` is listed, use it for every picture on your side: call it, run the `curl`
command it returns with the path of the crop, and pass the `assetId` it prints to `add_image`. Each
picture needs its own command. The pictures are then part of the design and nothing below is needed.

Without that tool, or when the command cannot reach the server from your sandbox, a server on another
machine cannot read files from the agent's sandbox or the user's disk: `add_image` with `path`
fails with ENOENT. The `data` option (base64) works, but a long string cannot be copied reliably
by hand: strings over about 8,000 characters come back truncated or wrong, giving corrupt or blank
images. Do not retry a large image that way.

In that case, export the layout with `export_pdf` and put the crops, numbers and labels on the exported
pages in code (reportlab to draw an overlay, pypdf to merge it), using the same coordinates as the
rows. Fit each crop inside its slot, centred. Say plainly in the hand off that the reference
pictures live in the overlay, so re-exporting from Designo alone gives empty reference slots.
Small images (a few kilobytes) can still go in with `data`.

## 5. Check and hand off

Render the pages (`pdftoppm`) and look at the first, a middle and the last. Check the intro page
has its goal, example row and both links, the numbering is continuous, nothing overlaps the footer,
and each crop sits inside its slot. Deliver the PDF and a
short summary: pages, studies, attempts per study, the example step count and why, which support
link was used, and the known limits.
