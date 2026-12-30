---
name: designo-research
description: >-
  Use before designing an app screen, website, landing page, dashboard, brand or any design that
  should look current, and whenever someone asks to study apps, competitors, modern styles or
  trends, make a moodboard or find references. Gives the method: a brief, six to eight references
  with a link and a date, an extraction table, a synthesis, and a Reference page in the Designo
  file. Run it before designo-style-kit.
---

# Designo Research

Look at real products before drawing, and keep what you found in the file, so the choices can be
read, argued with and reused. This skill covers the looking. `designo-style-kit` turns the result
into variables, and `designo-ui-screen` draws the screens.

## Keep what is stored

Edit the file the design is in. Add the Reference page to it; never make a new file, and delete only
what the owner asks you to delete. `designo-rules` holds the rest.

## What the tools can and cannot do

- Designo has no web access. Research with your own tools: web search and fetch for pages, store
  listings, case studies and style guides, and a browser tool, when you have one, for screenshots of
  public pages.
- Put a screenshot in the file with `add_image` or `create_image_upload`. Trim its transparent
  margin first, as `designo-rules` says.
- A gallery behind a sign-in, or a host the session cannot reach, is not available. Say so and ask
  for screenshots instead of describing from memory.
- Search results go stale. Every reference carries its link and the date you saw it.

## 1. Write the brief

Four lines, written on the Reference page before any search:

1. What is being made, and for whom.
2. Three words for the mood.
3. What it must not look like.
4. Where it will be seen: phone, desktop, print.

If the owner has not given these, ask one question that covers all four. Do not guess a mood.

## 2. Collect six to eight references

- Two or three direct competitors or close neighbours.
- Two or three from outside the category that solve the same kind of problem well (a checkout, an
  empty state, a dashboard, a hero).
- One or two from the platform itself: the current Apple Human Interface Guidelines, Material 3 or
  Fluent, whichever the product ships on.
- Prefer current material. Note the date seen, and drop a reference whose design is years old
  unless it is there on purpose.

Where to look: app store listings and their screenshots, a product's own site and changelog, flow
libraries such as Mobbin, Page Flows and Refero, site galleries such as Awwwards, Godly, Land-book
and Siteinspire, and Dribbble and Behance for style direction only. Style words worth searching:
bento grid, glass, neo-brutalism, soft gradients, grain, editorial type, dark first, kinetic type.

## 3. Extract the same things from each

Fill one fixed set of fields per reference so they can be compared:

| Field      | Write                                                      |
| ---------- | ---------------------------------------------------------- |
| Link, date | The address and the day you saw it                         |
| Palette    | Five hex colours: ink, accent, a tint, a surface, the page |
| Type       | Family (or the nearest Google family), weights, size steps |
| Shape      | Corner radius, border or shadow, how dense the spacing is  |
| Imagery    | Photo, illustration, 3D, icons only, none                  |
| One thing  | The single choice it does best, in a sentence              |

Read hex values off a screenshot, or from the page's own CSS when you can fetch it. Say when a value
is an estimate.

## 4. Synthesise

Write two short lists: what repeats across the references, and our choice. The choice names one
accent, one type direction, one shape language and one thing that sets the design apart. If two
references disagree, say which one wins and why.

## 5. Build the Reference page

`createPage` named `Reference`, with one frame:

1. Title and brief at the top.
2. A row of reference cards in an auto layout frame: screenshot (or a plain placeholder if there is
   none), name, link and date, the five palette swatches, type, shape. Make the card a component
   and place each reference as an instance, as `designo-components` asks.
3. Below it, the two lists (what repeats, our choice).
4. A last line that says what comes next: the style kit.

Give the page frame no `pdfPage` unless the owner wants it printed.

## 6. Check before done

1. Every reference has a working link, a date and all five palette values.
2. The brief is complete, and the choice answers it.
3. No reference is a copy target: nothing in the plan reproduces a layout, a logo or an illustration
   of another product. Take the pattern, not the artwork.
4. `get_screenshot` of the Reference page at scale 2: no cut text, no empty card.
5. Report what you could not reach, so the owner can supply it.
