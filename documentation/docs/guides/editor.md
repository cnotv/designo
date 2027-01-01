---
sidebar_position: 0
---

# Using the editor

![Drawing a frame and a rectangle, moving, resizing and filling it, an agent editing the file live, then undo](/img/editor.gif)

The editor saves every change as you make it: there is no save button. An agent working on the
same file through the MCP server shows up within a second, and your edits reach the agent the
same way.

## Signing in and accounts

On a server with [Sign in with Google](./self-hosting.md#sign-in-with-google) turned on, the editor
opens on a sign-in page; only a [view link](#sharing-for-viewing) opens without it. A new account waits on a "Waiting for approval" screen until an admin
approves it, and a blocked account sees "Access refused". Once approved, your name sits at the
right of the toolbar: its menu shows who you are and has **Sign out**, which also ends the
account's other sessions. Without sign-in, nothing of this appears.

**Connected agents** in the same menu lists the agents you let in through the server's
[remote MCP login](./mcp.md#remote-login), with the day each connected and a **Disconnect**
button. Disconnecting ends the agent at once. The dialog also shows the address to give your
agent's client.

Admins also get **Accounts** in that menu. It lists everyone who has signed in, with the accounts
waiting for a decision first, and each row has **Approve**, **Block** or **Unblock**. A change
applies on that person's next request. Admins themselves have no Block button: their addresses
come from the server's settings.

## AI chat

The **AI chat** button (the sparkle in the editor toolbar and in the files page navbar) opens the chat page at `/chat`. Moving between the chat, the files and the editor stays in the page, so a chat that is working goes on working while you look at its design; only **Stop** ends it. It is a
page of its own, made for a phone first: it loads none of the editor, so it starts fast on a slow
connection. The arrow at the top goes back to the editor.

The chat runs on [OpenRouter](https://openrouter.ai). Paste your own OpenRouter API key once: it is
kept in this browser's local storage and goes only to OpenRouter, never to the Designo server.
**Remove key** forgets it.

The chat designs the way an agent on the MCP server does. It reads the Designo skill that fits the
request first (a template, a component set, a practice sheet), and it builds every part a library
of yours has a component for, such as a button or a card, from an instance of that component,
drawing only what no component covers. Its steps say so: **Read the skill designo-template**,
**List the libraries**, **Place the component …**. On the static demo the libraries are the demo's
own files, such as the brand sample.

**History** keeps each conversation from its first message, saved again after every step, listed beside the chat (behind the **History** button on a
phone) under its first question; tap one to read it again and carry on, **New chat** starts
another, and the bin deletes one. A chat that is working keeps working while you read or start
another (a spinner marks it in the list); you can write in another once it is done. The list is stored only in this browser. A signed-in account can
tick **Save to my account** to keep it on the server too, in `chat-history.json` in the account's
folder, so it follows the account to other devices; the browser's list and the account's are
joined when it is ticked. A chat goes to the account once it finishes. A saved chat keeps the
newest preview of each file it made, in whichever form is lightest.

**Model** above the message box picks the model: the list comes from OpenRouter, newest first, with
only the models that can build a design (those that call tools); search it by name or id, and the
free ones carry a **free** badge. If the chosen model cannot answer, because the key has too little
credit, the model is busy or it is gone, the chat moves on its own to the next free model, DeepSeek
first, then Sonnet, then Flash, then any other, says so, and keeps that model chosen. When no model
is left, it says why in words you can act on: the key's credit or today's free requests have run out
(a key out of free requests for the day stops at once, since every free model shares that limit),
the conversation is too long for the models to read, or the last model's own reason, with the
provider's words in place of OpenRouter's generic `Provider returned error`. While it works, **Stop** (in place of Send) ends the reply and the steps after it. A model that does not answer within two minutes counts as failed and gives way to the next free model, and the chat stops by itself when every change of three rounds in a row was refused, saying so. Each reply is
capped at 8,192 tokens, so a key with little credit is not refused for the model's whole output
limit.

Describe a design and the assistant creates a new file in your account and builds it with the same
operations an agent uses through the MCP server. The page shows each step as it happens (a spinner
while it runs, a tick when it is done), a **Thinking** section with what the model said while it
worked, and after each change a preview of the file as it stands. **Open in Designo**, on the newest step of each file, opens that file in the editor; a tap on a preview shows it full size, with **Open in Designo** under it. The way back is as short: a file the AI made carries the sparkles mark in the files list, and the
editor's **AI chat** button reads **Its AI chat** on it; both open the chat it came from, until that
chat is deleted. Asked for a change later in the same conversation, the assistant edits the file it
made rather than making another. Every request carries the MCP server's `designo-rules` skill, so
the assistant writes no character the PDF export has no font for, such as `↻` or an emoji, and
gives each poster or sheet its own design page. The address names the chat shown, as `/chat?chat=<id>`, so a chat can be linked to.

On the static demo, with no Designo server behind it, the chat still works: it keeps its designs in
this browser (the newest twenty, in its local storage), says so on the page, and the demo editor
lists them beside the samples, so **Open in Designo** opens them there too. Edits made in the demo
editor stay in that tab, and the demo editor takes each newer copy the chat makes of its files.

### Install it as an app

The site is a web app you can install. On Android, Chrome offers **Install app** (or **Add to Home
screen**) in its menu; on an iPhone, Safari's Share menu has **Add to Home Screen**; on a desktop,
Chrome and Edge show an install icon in the address bar. The installed app opens straight on the
chat page, full screen, and signing in from it brings you back to the chat.

## Panels and files

The two buttons at the ends of the top bar hide and show the left panel (files, then the Pages, Layers and Components tabs)
and the right panel (properties). The canvas takes the room they leave. Each panel is toggled on
its own, and both come back as they were.

Designo opens on the files list, at `/files`: a grid of every file with a picture of its first
page as last saved, the time it was last edited, a search field, a sort by last edited or by name,
and pages of 24 files. Click a picture to open that file in the editor, at `/files/<id>`. The
**Files** row at the top of the editor's left panel names the open file; click it to go back to
the list, as the browser's back button does. While the list shows, no file is loaded: the editor
lets go of the open file, its history and its selection. Pictures are drawn on the server and drawn
again only after a file changes; in the demo without a server, the browser draws them.

The open file's name also sits in the top bar as a field, on a phone too. Type a new name and press
Enter, or tap away, to keep it; Escape puts the old name back, and a blank name is refused.

The list has its own top bar, without the drawing tools:

- **New file** creates an empty file with one page and opens it. It starts as `Untitled`, or
  `Untitled 2`, `Untitled 3` and so on when that name is taken.
- **Import PDF** makes a new file named after a PDF from disk, opens it and imports the PDF into
  it, as [Import a PDF file](#export) does in the editor.
- **Scan PDF** checks a PDF from disk for ATS and shows the report, with no file opened.

On a phone the three show only their icons.

Rename a file in the files list with **Rename** in the **…** menu on its card, or by double-clicking its name. **Enter**
or clicking away saves the name, **Escape** keeps the old one, and a blank name is ignored. The rename
is a `renameDocument` operation, the same one agents send through `apply_ops`. In the demo without a
server, new files and names live in this tab only.

Group files under a folder with **Move to folder** in the **...** menu of a card: pick a folder or
type a new name, and a blank name takes the file out. Tick several cards and use **Move to folder** in
the bar above the list to move them together. The list shows the folders first, as folder-shaped cards in a grid of their own with small previews of their files, then the files in no folder under **Files**. A folder is a property of the file, set by a `setDocumentFolder` operation,
so it is undoable and agents set it through `apply_ops`. Pressing a folder card opens the folder at its own address, `/folders/<name>`, which lists only that folder's files under its name, with a **Files** button back to the list; `/folders/-` lists the files in no folder, and a folder named only with dashes takes one more dash (`/folders/--` for `-`). The Files page lists the files in no folder under the cards, and a search looks through every file. The **...** on a folder card offers **Rename folder**, which moves every file in it to the new name and merges with a folder of that name, and **Delete folder**, which keeps the files and takes them out of the folder. The files API has the same address: `GET /api/folders/<folder>/files` answers a page of that folder's files, paged like `GET /api/files`, and `-` stands for no folder. On a phone the dialog's buttons stack full width, with the folders as chips above the name field.

## On a phone

On a screen narrower than 768 px the canvas takes the whole width, with the drawing tools in a bar
along the bottom, within reach of a thumb. The buttons at the two ends of that bar open the left
panel (**Pages and layers**) and the right panel (**Properties**) as sheets over the lower half of
the screen. One sheet shows at a time. The canvas above a sheet still answers: tap a layer to select
it and the properties sheet shows it. Close a sheet with its close button, by swiping it down, or
with the button that opened it.

- **Top bar:** **Undo** and **Redo**, **History** (a list of the latest twelve steps, newest first,
  such as Moved 2 layers or Deleted a layer; choosing one goes back to before it, and Redo brings the
  steps back), the AI chat and the settings button.
- **Settings:** the zoom items (**Zoom in**, **Zoom out**, **Zoom to fit**, **Zoom to 100%** and
  **Zoom to selection**), **Share**, the theme choice and the link to Designo on GitHub sit under
  the settings button. The account button shows only its icon; your name and email are inside its menu.
- **Select, move, draw:** one finger, as the mouse does. With **Hand**, one finger pans.
- **Zoom buttons:** a plus and a minus at the bottom right of the canvas zoom in and out by the
  same step as the settings items, so zooming needs neither the menu nor a pinch.
- **Pan and zoom:** two fingers. Drag them to pan, spread or pinch them to zoom. A view link
  zooms the same way.
- **Resize and rotate:** the handles take a larger touch than a mouse click.
- **Context menu:** press and hold.

Keyboard shortcuts have no touch replacement.

## Light and dark

The settings button in the top bar offers **Light**, **Dark** and **System**, under **Theme**. System is the default and
follows your operating system. The choice is remembered in this browser. Only the editor changes:
designs and exports keep their own colours.

## Linking to a file

The address bar names the open file, as in `/files/file-8b41d07a`, and the browser's back and
forward buttons move between the list and the files you opened. An older link, `/?file=<id>`, still
opens its file and is rewritten to the new address. Choose **Copy link** in the **…** menu on a file's card
to copy its address. Whoever opens it lands on that file.

A file address gives no access of its own. On a server with sign-in, only an approved account can
open it; someone signed out comes back to the file after signing in. To show a design to someone
without an account, create a [view link](#sharing-for-viewing) instead. A link to a deleted file says so and
shows the files list. In the demo without a server, only the bundled samples have links that work
elsewhere, since files made there live in one tab.

The demo's files list holds one sample file per theme: colours and fills, shapes and strokes,
text, components, layout and alignment, selecting and editing, print and export, files and pages,
and sharing and comments. Each feature has its own pages in one of them. Open the theme of the
feature you want to try or test; a variation is a design page, and a page with several layouts has
one frame for each.

## Sharing for viewing

A **view link** shows one design to anyone who has it, with no account and no sign-in. It needs a
server with [Sign in with Google](./self-hosting.md#sign-in-with-google) turned on. Sharing is off
for every file until its owner switches it on.

The two kinds of link are different:

| Link         | Looks like        | Who can open it               | What they can do |
| ------------ | ----------------- | ----------------------------- | ---------------- |
| File address | `/files/<id>`     | Only the account that owns it | Edit             |
| View link    | `/?share=<token>` | Anyone who has the link       | Look             |

### Creating and ending a link

![The Share dialog with a view link, a Copy button, Open the viewer and Stop sharing](/img/share-dialog.png)

1. Open the file and press **Share** in the toolbar.
2. Press **Create view link**.
3. Press **Copy** and send the link, or press **Open the viewer** to see what the other person sees.

Opening the dialog again shows the same link: a file has at most one. **Stop sharing** ends it for
good, and anyone who has it open loses the design within a few seconds. Creating a link again makes
a new address, so the old one stays dead.

A link also stops working when its file is deleted, and while its owner's account is blocked or
waiting for approval. Approving the account again brings its links back.

### The preview in a chat

Paste the link into a chat or a post and it shows the file's name and a picture of its first page,
the same one as in the files view. Apps keep the preview they fetched first, so one already sent
does not follow later changes, and it stays in the conversation after **Stop sharing**. The preview
is always the first page, even when the address names another.

### What a visitor sees

![The viewer: the file name, the page list and the design](/img/share-viewer.png)

| The visitor can                 | The visitor cannot                       |
| ------------------------------- | ---------------------------------------- |
| Pan by dragging or scrolling    | Select, move or change anything          |
| Zoom with Ctrl or Cmd and wheel | See the layers or properties panels      |
| Fit the design to the window    | Export a picture, a PDF or code          |
| Switch between design pages     | Read or write comments                   |
| Switch between light and dark   | See who else is looking, or their cursor |

The viewer picks up the owner's changes by asking the server every three seconds. On a touch
screen, drag with one finger and pinch with two to zoom. A page list wider than the screen scrolls
sideways. Component pages are not offered in the page switcher.

The address names the page being looked at, as `/?share=<token>&page=<page id>`. Switch page, then
copy the address to send someone to that page; a reload and **Sign in to edit** come back to it too.
A page that is gone opens the first one instead. The demo's `/?share=sample&page=notes` opens the
sample's second page.

**The whole file is sent to the visitor's browser**, including hidden layers and component pages,
and someone who knows how can read them there. Comments and the records of where library components
came from are left out. Share only files that hold nothing private.

### Editing from a view link

Only the account that owns the file can edit it. The top bar of the viewer depends on who is
looking:

- Not signed in: **Sign in to edit**, which comes back to the same link after Google sign-in.
- Signed in as the owner: **Edit**, which opens the file in the editor.
- Signed in as anyone else: neither button. The design stays view only.

Anyone who gets the link can pass it on. Treat it like a key, and press **Stop sharing** when it has
gone further than you meant.

### Without a server

With sign-in off there is no **Share** button, since everyone who reaches the server can already
open and edit every file. The static demo has the button so the viewer can be tried: its link,
`/?share=sample`, shows a bundled sample and shares nothing.

Agents cannot create or end view links: there is no MCP tool for it.

## Duplicating files

Choose **Duplicate** in the **…** menu on a file's card. The copy is named "name copy" and is listed
beside the original; it holds every page, variable, style and library link of the original, and it
is not opened. The demo without a server copies in the same way, in this tab only.

## Versions of a file

Choose **Versions** in the **…** menu on a file's card (with a server; the demo keeps none). The
dialog lists saved points, newest first, with the time and who made them: **You** for the editor,
**Agent edit** for the MCP server or the API. **Restore as a copy** opens that point as a new file
named "name (earlier version)", so nothing is overwritten.

A point is kept on a save when the file has none yet, when the newest is more than ten minutes old,
or when someone else made it; the newest fifty are kept, in `.versions/<file id>/` in the data
directory. An agent's edit made while the file is open in the editor is saved by the editor, so it
is labelled **You**.

## Deleting files

Choose **Delete** in the **…** menu on a file's card. It asks for confirmation, then
deletes the file from the server; this cannot be undone. The demo without a server has its
sample files to switch between and delete; they come back when the page reloads.

## Tools

The editor opens with the Hand, so a drag moves the canvas and changes nothing.

A page with no layers shows a card in the middle of the canvas. **Add a frame** draws a 400 by 300
frame in the middle of the view, selects it and switches to Move. **Ask AI** opens the AI chat. The
card goes as soon as the page has a layer.

| Tool      | Key | Does                                              |
| --------- | --- | ------------------------------------------------- |
| Move      | V   | Select, move and resize                           |
| Hand      | H   | Drag to move the canvas, scroll to zoom           |
| Frame     | F   | Draw a frame; shapes drawn inside it belong to it |
| Rectangle | R   | Draw a rectangle                                  |
| Ellipse   | O   | Draw an ellipse                                   |
| Line      | L   | Drag to draw a line                               |
| Pen       | P   | Click points; drag a point out to curve the path  |
| Polygon   | Y   | Click corner points; click the first to close it  |
| Text      | T   | Click to place text, then type it on the canvas   |
| Image     |     | The **Add image** button opens a file chooser     |

The zoom button on the right of the toolbar shows the current zoom and opens a menu: **Zoom in**,
**Zoom out** (steps of 25%), **Zoom to fit**, **Zoom to 100%** and **Zoom to selection**, which
fills the canvas with the selected layers and is off while nothing is selected. Below them,
**Snap to layers** is ticked by default: a dragged or resized layer is pulled into line with its
neighbours. Untick it to stop that for the session; holding Ctrl or Cmd skips it for one drag.

The toolbar groups its tools by job, with a divider between groups: **Move** and **Hand** change how
the pointer acts on the canvas; **Frame**, the shapes, **Text** and **Add image** add something to
it; then **Undo** and **Redo**. On the right sit AI chat, zoom, **Share** and the settings menu,
which holds the theme and the GitHub link.

The shape tools (Rectangle, Ellipse, Line, Pen and Polygon) share one toolbar button with a menu; the
button shows the shape used last. Drag to draw; a click without a drag draws at a default size. Hold Shift for a square or a
circle. After drawing, the editor returns to Move.

A line at the bottom of the canvas says what the chosen tool does and how to leave it (Esc, or the
Move tool); the Move tool shows none. The Hand never selects or changes anything. On a touch screen it moves the canvas with one finger,
and with any tool two fingers pinch to zoom and move the view.

## Paths and boolean operations

A path is a node drawn from an outline: the Line tool drags out a stroked line, the Pen places
points by click (drag a point out and its curve bends along the handle), and the Polygon tool places
corners. Click the first point of a path with three or more points to close it, or press Enter or
double-click to finish; Escape finishes a pen line open and leaves what is drawn. Switching tool
keeps the path too, and the whole path is one undo step. A closed path has a fill; an open one has
a stroke. Shift on the Line tool snaps the direction to 45 degrees.

**Editing a path.** Double-click a path, or select it and press Enter, to show its anchors as
squares. Click an anchor to show its two bezier handles as circles, then drag an anchor or a handle
to reshape the curve; dragging one handle of a smooth point turns the other along the same line.
Double-click an anchor to switch it between a corner and a smooth point, double-click a handle to
remove that arm, double-click the outline to add an anchor there, and press Delete to remove the picked anchor. Escape, Enter or selecting
something else ends the edit. A turned path has its turn baked into its outline when editing starts.

Select two or more rectangles, ellipses or paths that share a parent and choose **Union**,
**Subtract**, **Intersect** or **Exclude** from the context menu. They are replaced by one path
that keeps its curves and takes the paint of the back-most shape; Subtract cuts every later shape
from it. A path's outline is drawn the same in the canvas, SVG, PNG and PDF exports. Resizing a path
stretches its outline with its box. Paths take a fill and a stroke, but not yet a gradient, blur or
shadow.

## Selecting and editing

- **Select:** click a layer on the canvas or in the layers panel. Shift-click adds or removes.
  Drag on empty canvas for a marquee.
- **Collapse:** the arrow beside a frame or group in the layers panel folds away what is inside
  it. Selecting a folded layer on the canvas opens it again. The browser remembers what is folded. The button beside the **Search layers** field folds
  every layer that holds others at once, and reads **Expand all layers** once everything is folded.
- **Move:** drag the selection, or nudge with the arrow keys (Shift for 10). A frame moves with
  everything in it.
- **Resize:** drag one of the eight handles of a single selection. Dragging past the opposite
  edge flips the shape. Hold Shift to keep the proportions; nothing snaps while you do. A rotated
  node resizes along its own axes, and the edge opposite the
  handle stays put.
- **Rotate:** with a single selection, drag just outside a corner handle; the cursor turns into a
  rotate cursor. The node turns around its centre, and Shift snaps to 15 degree steps. A frame
  takes what it holds along, and so does typing an angle in the properties panel.
  The selection outline and handles turn with the node.
- **Clipping:** a frame clips what it holds to its bounds, corner radius and rotation included.
  What sticks out of a frame is not drawn there, and cannot be picked outside it.
- **Snap:** while you move or resize, the edges and centres of what you drag jump to the edges
  and centres of nearby siblings and of the frame they sit in, within 6 screen pixels at any zoom.
  A red guide line shows what it caught. Hold Ctrl/Cmd while dragging to turn snapping off. A
  rotated layer does not snap while it is resized along its own axes.
- **Several layers at once:** with more than one layer selected, the properties panel shows their
  shared **Fill** and **Stroke** colours and **Opacity** presets. A colour field reads Mixed when the
  layers differ; typing or picking a colour sets it on every layer, keeping a see-through fill
  see-through. Each change is one undo step.
- **Selection path:** for a layer inside a frame or group, the top of the properties panel names
  the layers around it, outermost first. Each is a link: one tap selects it, so reaching the frame
  around a small shape needs no hunting on the canvas.
- **Align and distribute:** the row of buttons at the top of the **Position and size** section of
  the properties panel. With two or
  more layers selected, align moves them to the left, horizontal centre, right, top, vertical
  centre or bottom of the selection's bounds. A single layer inside a frame aligns to that frame.
  With three or more, distribute leaves equal gaps horizontally or vertically, keeping the two
  outermost in place. A frame carries what it holds. Each is one undo step. A button that cannot act
  is greyed out, and pointing at it, tabbing to it or tapping it says why, for example "Select 3 or more layers
  to distribute".
- **Gap between layers:** below the align buttons, **Across** or **Down** and a **Gap** field set the
  space between three or more selected layers, edge to edge, in order along that direction. The first
  layer stays where it is; it is one undo step.
- **Edit text:** double-click a text layer, or press Enter with one text layer selected, to type
  in place; a new text layer opens the same way. Enter adds a line, and the layer grows to fit
  its lines. Escape, Cmd/Ctrl+Enter or a click outside commits it as one undo step, and a new
  text layer left empty is removed. Shortcuts are paused while you type.
- **Properties:** position, size, rotation, opacity, corner radius, fill, stroke, and text with
  its size. A field applies when you press Enter or leave it; Escape leaves the field. Position and
  size come first, with the alignment buttons in two rows of four, then Fill and stroke and Appearance. The
  layer's **Name** and **Link** sit in a **Layer** section at the bottom, which starts closed.
- **Fill opacity:** the percent field beside the Fill colour fades the fill alone. The stroke and the
  rest of the layer stay solid, and the colour is stored with an alpha (`#rrggbbaa`). Choosing
  another colour keeps the opacity. The layer's own **Opacity %** under Appearance fades everything.
- **Eyedropper:** the pipette button beside a Fill or Stroke colour opens the browser's picker, and the
  colour clicked anywhere on screen becomes the fill or stroke. It shows only in browsers that have an
  eyedropper, which today means Chromium ones such as Chrome and Edge.
- **Colour swatches:** under Fill and Stroke, a row of **Recent colours** (the last six applied, kept per
  browser) and a row of **Colours in this file** (the plain colours already used, most used first).
  Click a swatch to apply it; hover for its value.
- **Size presets:** a selected frame has a **Size preset** select under its width and height, with
  Phone (390 x 844), Tablet (768 x 1024) and Desktop (1440 x 900). Picking one sets both numbers in one
  undo step, and the select shows the preset a frame already has the size of.
- **Lock proportions:** the toggle under Position and size makes a typed width set the height in
  proportion, and a typed height set the width, so a layer keeps its shape. It is off by default,
  holds for the layer until the page is reloaded, and does not change the file.
- **Flip:** Flip horizontal (Shift H) and Flip vertical (Shift V) in the layer menu mirror each
  selected layer in place. A group's or frame's children trade sides, a path's outline, a gradient
  and a shadow turn over, and a turned layer turns the other way. Text and pictures are moved but
  not mirrored, so they still read the right way round; a lone text or picture greys both entries
  and says **Text and pictures stay**.
- **Copy link to layer:** the layer menu's Copy link to layer puts a link on the clipboard that opens the
  file on that layer's page with the layer selected, and a toast says it was copied.
- **Tab through layers:** **Tab** selects the next layer and **Shift+Tab** the previous one, in the order
  of the layers panel and into groups and frames, wrapping round at the ends. It works from the canvas
  or the page; on a button or a field Tab still moves focus. The layer menu has **Select next layer**,
  **Select previous layer** and **Select parent** for a touch screen.
- **Alt-drag copy:** hold Alt while dragging layers to leave the originals where they are and move a
  copy instead; the copy is selected and the whole drag is one undo step. A drag that goes nowhere
  makes no copy.
- **Isolate:** Isolate in the layer menu draws every layer outside the chosen one faintly, and a
  banner names it with an **Exit** button; Escape also leaves it. It changes only the view: nothing
  is hidden in the file, it is not an undo step, and it ends when the page is reloaded.
- **Contrast badge:** a text layer's Fill shows the contrast ratio against the nearest fill behind
  it (white when there is none) and whether it passes WCAG AA, 4.5 for normal text and 3 for large
  text (24px, or 18.66px and bold). A failing colour offers the nearest colour that passes, which
  one click applies. Transparency in a colour is ignored.
- **Align to:** the **Frame** and **Selection** switch above the align buttons says what align
  moves layers to: each layer to the frame that holds it, or the selected layers to each other.
  With one layer it starts on Frame and with several on Selection; once you pick, it stays.
  A layer outside any frame has no frame to align to, and one layer has no selection to align to.
- **Clip content:** a frame's checkbox. On, as it always was, what lies beyond the frame's box is cut
  off; off, children show beyond it, on the canvas, in SVG and in PDF. A file without the setting reads as on.
- **Missing font:** when the first family of a text's font is one the font list and your uploaded
  fonts lack, a red **is not available** badge sits under the Font field with a **Use Inter instead**
  button. Generic families such as `sans-serif`, and Arial, Georgia and the like, count as available.
  Nothing shows until the font list has loaded.
- **Each corner:** the corner button beside **Radius** swaps the one field for four, top left, top
  right, bottom right and bottom left. Typing in the single field again, or pressing the button
  again, puts every corner back on one radius. Agents set `cornerRadii` the same way through
  `update_node`.
- **Masks:** pick a rectangle or an ellipse and the layers it should cut, then choose **Use as mask**
  in the layer menu (or the command palette). The topmost picked layer becomes the mask: it is not
  drawn, and the others show only where it covers, so a photo can sit in a circle. The mask keeps a
  **Mask** badge in the layers panel, the layers it cuts sit one step in under it, and you can still
  select, move, resize and turn it. **Release mask** on the mask or on a cut layer brings every
  layer back whole. A mask works in the editor, SVG, PDF and screenshots; **Copy as** code leaves
  the mask out and does not cut. Paths, text and frames cannot be masks, and clicking a cut layer
  picks it only where its box and the mask's box overlap.
- **Constraints:** a layer inside a frame has **Constraints** under its position, with a pin box and
  two lists, **Horizontal** and **Vertical**. When the frame is resized, the layer holds the edge you
  pin: click an edge of the pin box to pin it, click a second to pin both, which stretches the layer
  with the frame, and unpin both to keep it centred. The lists also offer **Scale**, which grows
  the layer with the frame. A layer with nothing set holds the left and top, which keeps its distance
  from the frame's top left corner. A frame with auto layout places its own layers, so the fields do
  not show there. Agents set `constraintHorizontal` and `constraintVertical` through `update_node`.
- **Underline, strikethrough and letter case:** a row above **Font** in a text's properties has
  **Underline** and **Strikethrough** toggles, which draw a line under or through every line of the
  text, and **Aa**, **AA** and **aa** for title, upper and lower case; pressing the case that is on
  turns it off. The case is only how the text is drawn: the stored text, spans and the caret stay as
  typed, and a letter whose other case is longer, such as the German sharp s, stays as it is. A
  decorated text is drawn by the browser's text engine, not the glyph atlas. An SVG export keeps a
  decorated text as text, since outlined glyphs carry no line position. Agents set `underline`,
  `strikethrough` and `textCase` through `update_node`.
- **Stroke position and dash:** under the Stroke colour, **Inside**, **Centre** and **Outside**
  choose where the line sits on the edge of a rectangle, frame, image or ellipse (a path stays
  centred), and **Dashed** with a dash and a gap length turns it into a dashed line. A dashed or
  off-centre stroke is its own outline in the SVG and PDF exports; the CSS export keeps the position
  and a dashed outline, though CSS cannot size the dash. Agents set `strokePosition` and `strokeDash`
  through `update_node`.
- **Grid:** the zoom menu, and the settings menu on a phone, has a **Grid** item that draws a square
  grid over the canvas, on the page origin so it stays with the design as the view pans and zooms,
  and a **Grid size** of 8, 16, 24 or 48 px. It is a view aid: it is remembered in the browser, is
  not in the file, never appears in an export, and is left out when the lines would be closer than
  4 px on screen.
- **Paste a picture:** Ctrl or Cmd V with a picture on the system clipboard, such as a screenshot,
  adds it to the page in the middle of the view, selected, as **Add image** does. With layers on the
  clipboard instead, they paste as before. It needs a server, like every picture.
- **Add auto layout:** **Shift+A**, or **Add auto layout** in the layer menu, wraps the selected layers in
  a frame that hugs them and lays them out in a row, or a column when they lie more up and down,
  in the order they were in. A lone frame without a layout gets one instead. It is one undo step.
- **Select several files:** each file card has a checkbox on its picture, always shown. With files
  ticked a bar shows **N selected** with **Duplicate**, **Delete** (which asks first) and **Clear**.
- **Empty files list:** with no files, the list says **No files yet** and offers **Create your first
  file** and **Import a PDF**. A search that finds nothing still says **No file matches.**
- **Present:** **Present** in the zoom menu, and the settings menu on a phone, shows the frames on the
  page (or on every page in the all pages view) full screen, one at a time and with no panels. The
  arrow keys, the arrow buttons or a swipe go to the next and previous frame; **Exit** or Esc
  leaves. It reads the file and never changes it.
- **Measure gaps:** hold Alt with one layer selected and point at another: lines and numbers show
  the distance between them, on each axis where one is clear of the other, and on all four sides
  when one sits inside the other. Rotation is ignored. **Measure gaps** in the zoom menu (the
  settings menu on a phone) does the same for two selected layers without a key, so a touch screen
  has it too. It is a view aid and changes nothing in the file.
- **Rulers and guides:** **Rulers** in the zoom menu (the settings menu on a phone) shows a ruler
  along the top and left edges of the canvas, marked in the page's own units. Drag from a ruler to
  pull out a guide, a fixed line a number tells the position of while you drag; layers snap to it
  when moved or resized, as they do to each other. Drag a guide to move it, and drop it back on its
  ruler to take it away. Guides are kept in this browser for each page, not in the file, never
  appear in an export, and are not available in the all pages view. A guide only snaps while the
  rulers show and **Snap to layers** is on.
- **Search:** the **Search** button in the top bar, or Ctrl/Cmd K, opens one list of the editor's
  actions (each with its shortcut), the pages and the layers of the open file. Typing narrows it to
  what contains every word you typed, in any order; the arrow keys move through it, Enter or a tap
  runs the entry and Esc closes it. Pages show as **Page: name** and layers as **Layer: name**.
- **Pin files:** **Pin** in a file's menu on the Files list moves it to a **Pinned** row above the
  rest, and **Unpin** returns it to its place. Pins are kept in this browser, not in the file, and a
  search narrows the Pinned row as it does the list.
- **Outline:** the **Outline** item in the zoom menu (the settings menu on a phone) draws every
  shape as a thin coloured line with no fill, shadow, blur or blend mode, so overlaps and edges
  hidden under another layer show; text and pictures stay as they are. An **Outline: on** badge
  shows while it is on. It changes only the view: nothing in the file changes, and it is off again
  on the next visit.
- **Copy as code:** **Copy as CSS**, **Copy as Vue** and **Copy as SVG** in the layer menu put the
  first selected layer on the clipboard as code, and a toast says what was copied. CSS is the layer
  and what it holds as a stylesheet, Vue is a component with its styles, and SVG is the layer
  drawn as an SVG. They are the same code the Export panel writes for the whole layer.
- **Select same fill:** the button under a layer's Fill selects every shown layer on the page with
  the same plain colour, so one edit changes them all. A layer with a gradient or no fill has none.
- **Text layout:** a text layer's properties also hold its **Line height**, a multiple of the font
  size (1.2 by default, from 0.5 to 10), a **Letter spacing** in percent of the font size, a
  weight list (Thin to Black) and an Italic button, four buttons to align its lines left, centre,
  right or justified inside its width, and **Auto width** or **Fixed width**. Justified text
  stretches the spaces of every wrapped line except the last of each paragraph, so it needs a
  fixed width. The weight and style load that file of the family from Fontsource. The weight list
  offers only the weights the family has, and Italic is off for a family with no italic face; a
  family the font list does not know, such as Georgia, offers all nine, and the nearest weight is
  drawn. An auto-width box follows its words and
  never wraps them; a fixed-width box keeps its width and wraps its lines there. Typing a width
  into a text layer makes it fixed-width, and choosing **Auto width** fits the box to the words
  again. Each change is one undo step, and the in-place text editor follows the alignment, line
  height and wrapping of the drawn text. The box of a text layer is the box its text is drawn in:
  a fixed-width layer grows as tall as its lines wrap to as you type, and an auto-width one is as
  wide as its longest line. Files saved before these existed open with the defaults.
- **Lists and rich text:** three buttons in a text layer's properties make its paragraphs a
  bulleted or numbered **list**: every line break starts a paragraph with its marker in the margin
  and the lines hung past it, all in one text layer (the indent is `listIndent`, 1.5 times the font
  size by default). Spans, a stretch of the text with its own
  font family, size, weight, italic or colour, are set in the in-place editor: select some words
  and use the toolbar above the text (font, size, bold, italic, colour), or press Cmd or Ctrl with B for bold and I for italic; only the selection
  changes, and the canvas, SVG, PDF and code export draw each span in its own style. A line is as
  tall as the largest text on it. Typing keeps each span on its characters, and text typed at the
  end of a span joins it. Pasting formatted text (from a web page or a document) keeps its bold, italic, colour, size and family as spans; text with no formatting pastes as plain text. Spans can also be set through the MCP server. The Canvas 2D fallback
  draws a list and its spans with the node's style until the fonts have loaded.
- **Font:** with a text layer selected, the **Font** field in the properties panel opens a search
  of every Google font family (from the [Fontsource](https://fontsource.org) API, loaded the first
  time you open it). Type to filter, pick one, and the layer's font family is set to it, with a
  generic family after it (`Lora, serif`), as an undoable change. The field shows the first family
  of the layer's font list. If the list cannot be loaded the field says so, and opening it again
  retries; an agent can still set any font family through the MCP tools.
- **Your fonts:** **Upload a font** at the foot of the Font field stores a TrueType (`.ttf`) or
  OpenType (`.otf`) file, up to 10 MB, in your account and sets the layer to its family. The
  family, weight and style come from the file itself, so upload each weight or italic of a family
  as its own file. Uploaded families are listed first, under **Your fonts**, for your account only;
  a family you upload is drawn with your file even where Fontsource has one of the same name, in
  the canvas, in screenshots an agent takes and embedded in the PDF. WOFF, WOFF2 and font
  collections are refused. Upload only fonts whose licence allows it: a desktop licence often
  does not cover embedding the font in a PDF you send out or using it on a server, so check the
  licence's embedding and server terms; fonts under the SIL Open Font License allow both. The
  static demo has no server, so it cannot store fonts.
- **Text rendering:** text is shaped with HarfBuzz, so ligatures, kerning, Arabic joining,
  Devanagari conjuncts and mixed left-to-right and right-to-left lines come out right, and it
  stays sharp at any zoom. Fonts come from the [Fontsource](https://fontsource.org) API as a text
  needs them, so a layer's font family can name any of its families: every Google font and more,
  such as Lora, Playfair Display or Caveat. The first family in the list the API has draws the
  text. Fonts that cannot be published, such as Georgia, Arial, Helvetica, Times New Roman,
  Courier New, Calibri and Cambria, draw in an open font with the same letter widths (Gelasio,
  Arimo, Tinos, Cousine, Carlito, Caladea), so lines break where they would; a list that names no
  family the API has uses Inter. Arabic, Hebrew, Devanagari and symbols the family lacks come from
  Noto fonts. Characters none of them cover, such as emoji and Chinese, Japanese and Korean text,
  are drawn by the browser with your system fonts. The editor needs to reach `api.fontsource.org`
  and `cdn.jsdelivr.net`; while it cannot, text is drawn by the browser.
- **Hide and show:** the eye beside a layer in the layers panel.
- **Lock:** the padlock beside the eye. A locked layer, and what is inside it, is skipped by clicks
  and marquees on the canvas, so it is not picked or dragged by accident; the layers list can still
  select it, and the padlock unlocks it. Agents can set `locked` too.
- **Delete:** Delete or Backspace. A toast at the bottom, "Layer deleted" or "N layers deleted", has a
  **Restore** button for a few seconds; Undo from the top bar or Ctrl/Cmd Z works as always. Cut does not
  show it.
- **Duplicate:** Ctrl/Cmd D copies the selection with everything in it, 10 px down and right, and
  selects the copies.
- **Copy, cut, paste:** Ctrl/Cmd C, X and V. A paste goes into the layer's original parent, or the
  page if that is gone, and each further paste sits another 10 px along. The clipboard is kept
  inside the editor; copying also writes the layers as JSON to the system clipboard.
- **Copy and paste style:** Copy style (Ctrl/Cmd Alt C) holds the first selected layer's fill,
  gradient, stroke, corners, opacity, blur, blend mode and shadow. Paste style (Ctrl/Cmd Alt V)
  sets them on every selected layer as one undo step, leaving size, place and text alone.
- **Components:** parts designed once and used anywhere. See [Components](#components).
- **Group:** Ctrl/Cmd G wraps the selected layers, which must share a parent, in a group sized to
  them. Shift Ctrl/Cmd G ungroups, lifting the children out in place.
- **Context menu:** right-click a layer in the layers panel, or the canvas, for Duplicate, Copy,
  Cut, Paste, Copy style, Paste style, Copy as CSS, Vue and SVG, Isolate, Copy link to layer, Flip horizontal, Flip vertical, Group, Ungroup, the four layer-order commands and Delete, each with its shortcut.
  A right-click on a layer selects it unless it is already selected. An entry that would change
  nothing is greyed, and says why in place of its shortcut, such as **No group** for Ungroup. The
  menu is shadcn-vue's ContextMenu.
- **Layer order:** Ctrl/Cmd ] and [ move the selection one step forward or backward among its
  siblings; add Shift to send it to the front or the back.

## Sidebars

The left panel keeps **Files** at the top. Under it, tabs for **Pages**, **Layers** and
**Components** give each list the panel's full height, with its count and its buttons in a header
under the tabs. The open tab is remembered by the browser, and the arrow keys move between the
tabs. **Comments** stays a section folded at the foot of the panel, with its count showing. A
phone's sheet has the same tabs and the same folded row.

Every other section of the sidebars, such as Export or Styles, folds and unfolds
with a click on its title. The browser remembers which ones are folded. Every title shows a count:
files, pages, components, layers (the top level ones of the shown page), styles and comments.
**Files** and **Styles** start folded; the **Files** title also names the open file. A button beside a folded title unfolds its section. Where **Files** has something to
explain (the static demo, or no files yet), point at the icon beside its title.

## Components

A component is a part designed once and used on any page; each use is an instance. The left panel's
**Components** section holds the pages they are designed on and lists every component of the file.

**States.** Name components "Group/State", such as "Button/Default", "Button/Disabled" and
"Button/Selected", and they are the states of one part. An instance of one shows a **State** picker
in Properties; choosing another state makes the instance follow that component, in the same place,
and keeps the words typed into it. One undo step goes back. A component with no "/" in its name, or
no other component in its group, has no picker.

1. **Design.** The page button of the Components section adds a component page, which draws like any
   other page. A frame drawn at its top level is a component. Right-click, Create component makes a
   component of any other frame or group, on a component page or a design page; those drawn on design
   pages are listed under "On design pages". A component page without a component shows an alert mark beside its
   name; point at it for how to make one. Where **Create component** cannot be used, the menu
   says why, such as **Group it first** or **Inside a component**. While the file has no component
   the section says so and offers an **Add a component page** button.
2. **Use.** Open a design page and press the plus beside a component. An instance lands in the middle
   of the canvas. New instance in the right-click menu places one beside the selected component.
3. **Adjust.** A property edited on a node inside an instance, such as a button's label, is kept as
   an override. Layers inside an instance cannot be added, deleted or reordered.
4. **Change all of them.** Right-click an instance, Go to component, and edit the original. Every
   instance follows, except where it overrides.
5. **Step out.** Reset overrides makes the selection follow the component again. Detach instance
   turns it into plain layers, for a one-off.
6. **Undo a component.** Right-click a component, on the canvas, in Layers or in the Components
   section, Remove component. It becomes an ordinary frame or group again, and its instances are
   detached: they keep their look as plain layers. Undo brings both back.

7. **Repeat.** Select anything and right-click, Repeat. The layer is converted in place into a
   repeat of one copy, and the cursor is in **Copies** in its Layout section, so the next number
   typed is the count. Layers that are not a component are grouped and made a component first, and
   the component moves to a component page, so no step comes before it and nothing is left beside
   the repeat. An instance is swapped for a repeat of its component. A component gets its repeat
   beside it. The repeat button beside a component in the Components section places one with three
   copies. Copies runs from 1 to 100; **Columns** is how many sit in a row, so 1 stacks them in one column and 3 makes rows of three, with the Gap of the Layout section. The copies follow the component like any instance.
8. **Make a component of anything.** Create component works on any layer or on several layers of
   one frame: it groups them and makes the group the component.

Components, repeats and instances are folded in **Layers** until opened, so the copies and mirrored
layers inside them do not bury the layers drawn by hand. Opening one is kept per browser. Drag a
layer in **Layers** to reorder it: the top quarter of a row drops in front of that layer, the bottom
quarter behind it, and the middle of a frame or group drops inside it. Double-click a layer's name,
or choose **Rename** in its right-click or tap-and-hold menu, to rename it in place: Enter keeps the
name, Escape leaves it and a blank name is refused. The **Search layers** field above the list
narrows it to the layers whose name contains what you type, at any depth and even inside a folded
frame; Escape or an empty field brings the whole tree back.

Component pages are never printed to PDF or read by the ATS check. A file always keeps one design
page.

### Telling them apart

A component or an instance has its own mark in **Layers** and in the Components section, and the
properties panel names it and says where it comes from: **Component**, **Instance**, **Library
component** (a read only copy of another file's component), **Library instance**, with the name of
that file, or **Repeat**.

### Components from other files

1. **Insert.** The library button of the Components section lists the components of your other
   files, and of files other accounts share. Insert places an instance and keeps a copy of the
   component, with its variables, text styles, pictures and uploaded fonts, on a library page of
   this file. The copy is read only.
2. **Update.** When the original changes, the copy is marked **Update** and nothing else happens.
   Its menu, Accept update, takes the new version: instances follow and keep their overrides, except
   on layers the new version removed. Undo takes it back, those overrides included.
3. **Go to original** opens the source file at the component, for a file of your own.
4. **Unlink** turns the copy into an ordinary component of this file, which you can edit.
5. **Share.** Within one account every file is a library. Tick **Share with other accounts** to let
   every approved account of the server insert this file's components.

A source that is deleted, or no longer shared, marks the copy **Source gone**. The file keeps
working with what it copied.

A paste into another file detaches an instance whose component that file does not have, and drops
links to variables and text styles it does not have; the layers keep their values.

## Gradients, blur, blend modes and shadows

The properties panel has an effects section below Stroke.

![Selecting each effect in the sample file: a gradient, a radial gradient, a blur, a shadow and two multiplied circles](/img/effects.gif)

- **Gradient:** the **Solid** and **Gradient** switch in the Fill row, under the colour, turns the
  fill into a two colour gradient that starts on the current fill, and back. Pick linear or radial,
  and set the angle of a linear one. A gradient can fill a rectangle, an ellipse or a frame.
- **Gradient stops:** a bar shows the gradient with a handle under each stop. Click the bar to add a
  stop in the colour already there, drag a handle to move it (it stays between its neighbours), and
  drag it well away from the bar to remove it. Arrow keys nudge a focused handle by 1%. The list
  below the bar holds each stop's exact position in percent and its colour, with a minus button to
  remove it; **Add stop** adds one in the widest gap. A gradient keeps at least two stops and takes
  at most 16. Agents set the same stops through `update_node`.
- **More fills:** under the Fill row of a rectangle or an ellipse, **More fills** with a plus lays
  another fill over the layer's own, up to eight. Each is listed with the topmost first, has its own
  opacity, and is a colour or, with the **Gradient** switch, a gradient with its own stops. The minus
  on a fill removes it. The stroke stays above every fill, and the shadow and blend mode stay on the
  layer's own fill. The stack shows in the editor, in screenshots and in SVG and PDF; **Copy as** code
  writes only the layer's own fill. Frames, text and paths keep a single fill. Agents set the same
  list as `extraFills` through `update_node`.
- **Blur:** a number, in pixels, for the standard deviation of a gaussian blur. Rectangles and
  ellipses only.
- **Blend:** how a rectangle or ellipse combines with what is behind it: Normal, Multiply, Screen,
  Overlay, Darken or Lighten.
- **Shadow:** the plus adds a drop shadow. Set its colour, its offset X and Y, and its blur.

The editor, `get_screenshot` and `export_svg` draw these the same way. The Canvas 2D fallback
approximates them: it blurs the shadow along with the shape, and browsers without canvas filters do
not blur.

## Auto-layout

Select a frame and choose **Row** or **Column** under Layout in the properties panel. The
frame then places its children itself, so their X and Y no longer stick.

- **Gap** is the space between children and **Padding** the space between the frame's edge and its
  children, in four fields for the top, right, bottom and left. Typing the same number in all four
  makes it one padding again.
- **Wrap** starts a new line when the next child does not fit along the direction, so a row of tags
  or a grid of cards stays inside its frame. **Gap** then also separates the lines. Each line is
  aligned on its own, and a frame set to Hug contents along the direction has no edge to wrap at and
  keeps one line. A child set to Fill container along the wrapped direction keeps its own size.
- The two selects align the children along the direction (Start, Centre, End, Space between) and
  across it (Start, Centre, End).
- **Width** and **Height** sizing, shown for a frame and for any child of a layout frame: Fixed keeps
  the size, Hug contents sizes a layout frame to its children, and Fill container shares the free
  space of a layout parent along its direction, or stretches across it.

It is one change like any other, so undo takes it back in one step. Text keeps the size it has, and
hidden layers are skipped. Components and reordering by drag are not part of it yet.

## Pages

A file can hold several pages, and the **Pages** list above the layers shows them in print order. The
canvas, the layers, selection and export all work on the page you pick; the others stay as they were.

- **Switch:** click a page. The view fits the new page and the selection clears.
- **Step through them:** a quiet pager in the bottom right corner of the canvas (top left on a
  phone, clear of the tool hint and the zoom buttons) has **Previous page**, **Next page** and a count such as `2 / 3`.
  Pressing the count lists the pages, with the current one ticked. Previous is off on the first page
  and Next on the last. In the all pages view the count reads `All`; Next goes to the first page and
  Previous to the last. **Page Up** and **Page Down** do the same from the keyboard, except during
  Present. The pager shows only when the file has two or more design pages.
- **See them all:** the **Show all pages** button lays the design pages out in one column, top to bottom, on the
  canvas. The view is read-only: press a layer to open its page with that layer selected, in the
  same place on screen, or pick a page in the list. On a phone the view opens on the first page at
  the width of the screen, so reading down the column takes a scroll and no pinch; **Zoom to fit** shows them all. A file with more than one
  page, an imported PDF included, opens on this view.
- **Link to a page:** the address follows what shows, `/files/<id>?page=all` for every page or
  `/files/<id>?page=<page id>` for one, so a copied address opens there. A page that no longer
  exists opens on every page.
- **Add:** the **Add page** button puts a new page after the others and shows it.
- **From a template:** the **Add page from a template** button next to it lists stationery
  layouts: a letterhead on A4, a business card, a DL envelope and a postcard. Each adds a page
  holding a white frame at the standard size, in millimetres, with placeholder text and shapes to
  type over. The page is one undo step.
- **Rename:** double-click a page, or choose **Rename** from its menu; Enter keeps the name and
  Escape drops it.
- **Duplicate:** **Duplicate** in the page's menu copies the page with everything on it, adds "copy" to its name, puts it right after the original and shows it.
- **Reorder:** **Move earlier** and **Move later** in the page's menu. The **Show pages as pictures** button above the list turns it into a grid of small pictures, one for each page; drag a picture onto another to put the page in its place, or press and hold it on a phone. The menu stays on every picture, and the choice is kept in the browser.
- **Delete:** **Delete** in the menu removes the page with everything on it. A file keeps at least
  one page, so the last cannot be deleted.

![Switching pages, adding one, renaming it to Cover and moving it earlier](/img/page-switcher.gif)

Each of these is one undoable step, and agents see the same operations (`createPage`,
`reorderPage` and `delete`). A page is not a printed page: frames set up as pages for print live
on a design page, as the next section describes.

## Images

**Add image** in the toolbar opens a file chooser for a PNG, JPEG, WebP or GIF of up to 20 MB.
The picture is sent to the server's picture store and placed in the middle of the view, inside
the frame there if there is one, at its own size or smaller so its longer side is at most 400
units. It is an ordinary layer: move, resize, rotate, fade and reorder it. The picture is
stretched to the layer's box by default; the **Fit** choice in its properties changes that to
**Fit inside** (all of it, in proportion, with the fill showing around it) or **Fill and crop**
(covers the box in proportion and cuts off the overflow). You can also drop a PNG, JPEG, WebP or
GIF on the canvas to place it under the pointer. **Replace image** in its properties swaps the picture. A picture that has not loaded yet shows the layer's fill.

The file is kept once under the hash of its bytes in `assets/` in the data directory, however
many layers use it. The static demo has no store, so it keeps a picture in the tab until the page
is closed. SVG, PNG and PDF export and `get_screenshot` include pictures, from the store or the tab. The PDF embeds a stretched PNG or JPEG as
it is and draws WebP and GIF, and any picture set to fit or fill, as images through the same rasteriser that draws a blurred layer.

## Links

A text, rectangle or frame can open an address when it is clicked in the exported PDF, so an email
address, a phone number, a profile or a button can be a link. Select the node and type the address
in the **Link** field of the properties panel: an `https://` address, `mailto:` or `tel:`. Anything
else, such as `javascript:` or `http://`, is refused, and the field stays as it was. Empty the field
to remove the link.

In the PDF the link covers the node's box; a wrapped text is clickable along each of its lines. A
link has no style of its own, so underline or colour the text as you like. Resting the pointer on a
linked node on the canvas shows its address. A link on part of a text is not possible yet.

## Pages, units and guides

Select a frame and the properties panel gains a **Page** section that makes it a printed page.
A frame that is a printed page or a master is an artboard, and an artboard cannot sit inside another
one: dropping one into another, or giving a page setup to a frame inside one, is refused. Give each
printed page its own page in the **Pages** list.

- **Paper size:** a preset for standard stationery, grouped into ISO paper (A0 to A7 and B0 to
  B7), US paper (Letter, Legal, Tabloid and more), envelopes (DL, C4, C5, C6 and #10) and cards
  (business cards, a postcard and a square card). Picking one sets the unit to `mm` and the
  frame's size; bleed and guides stay as they are. A frame of a size the list has shows it, and
  any other shows **Custom size**.

  ![The Paper size list open, grouped into ISO paper, US paper, envelopes and cards](/img/paper-size.png)

- **Unit:** `mm` or `pt`. It sets how the width, height, bleed, margins and gutter are shown and
  typed. The file stores points (one design unit, as in the PDF), so switching the unit changes no
  size. A4 is 210 by 297 mm, which is 595.28 by 841.89 pt.
- **Bleed:** how far the print extends past the page. The frame's box is the trim, so the bleed
  lies outside it, drawn as a red outline.
- **Facing:** a single page, a left or right page of a facing pair, or a spread, which is two
  facing pages in one frame (twice the page width). Page order is the **PDF page** number, which sits in **Page setup** with the master page.
- **Guides:** margins, columns with a gutter, and a fold down the middle. The inner margin lies
  along the spine, so on a left page it is the right one, and a spread mirrors it across its two
  pages. Guides are kept on the frame, drawn over the frame's fill and under its content, and
  never exported: not to SVG, PNG or PDF, and not in a screenshot. A turned frame draws none.

Agents set the same through the MCP `set_page_setup` tool, in either unit.

## Master pages

Content that repeats on many pages, such as a running footer or a page number, is drawn once on a
master.

- **Make a master:** select a frame and press **Use as a master** under **Master page** in the
  properties panel. Put the shared nodes inside it.
- **Use it:** select a page frame and pick the master in the **Master page** select. The master's
  nodes are drawn behind the page's own nodes, on the canvas, in screenshots and in every export.
  Changing the master changes every page that uses it. The copies are not selectable; edit the
  master.
- **Page number:** a text containing `{page}` shows the number of the page it is drawn on. A page's
  number is its **PDF page**, or, without one, its place among the pages that use a master. The
  master's own text keeps showing `{page}`. A page number is best a fixed-width text, centred, so it
  keeps its place at any digit count; spans in a text with `{page}` are dropped.
  ![A master with a rule and a page number, and two pages that each show their own number](/img/master-pages.png)

![Moving the master's rule moves it on both pages](/img/master-pages.gif)

- **Override:** an agent lists master nodes a page leaves out in `masterHidden` and draws its own
  node in their place. The editor has no control for that yet.

## Variables and text styles

A file can hold named colours and numbers (variables) and named type settings (text styles), which
nodes follow instead of copying their values. The sample file's title uses the `Heading` text style
and its colours use the `Ink` and `Caption` variables. The editor draws the resolved values, so a
bound node looks like any other. Changing a bound property in the properties panel ends its binding
and keeps the new value; changing a size or weight on a text with a text style keeps that one
property as the text's own. Agents create, change and delete variables and styles with the MCP
server (see [Variables and text styles](./mcp.md#variables-and-text-styles)).

![The Styles panel, and the sample title following an edited Ink variable](/img/styles-panel.gif)

The **Styles** section at the bottom of the right panel (the properties sheet on a phone) lists them. Its buttons add a colour variable, a number
variable, or a text style copied from the selected text. Each row renames in place, a colour or
number variable edits its value (every bound node follows at once), and the bin deletes it. To use
one, select a layer: a fill or stroke gets a variable menu under it, and a text gets a **Text
style** menu above the font. Choosing "No variable" or "No text style" detaches it and keeps the
current value. Undo and redo cover every change.

### Light and dark

A colour variable can hold two colours, a light and a dark one. The sun or moon button in the Styles
panel switches the current page between them, and a variable's swatch and value show and edit the
colour of the theme on screen, so content is made once and only its bound colours change. A view link shows the page as its owner left it, has its own button for the other
theme, and takes `?theme=dark` or `?theme=light` in its address. A colour typed straight into a
layer is the same in both.

## Export

![The Export section of the properties panel](/img/export.png)

The Export section sits at the bottom of the properties panel. The **Export** button in the top bar
exports at once with the format and scale chosen there, so a design is one click from a file.

- **What it exports:** each selected layer, one file apiece, or the whole page when nothing is
  selected. A layer is drawn with everything inside it.
- **Preview:** with SVG or PNG chosen, a small picture of the first layer to be exported (or the page) sits above the button, with the size of the file in pixels. Pictures inside the layer are left out of the preview, not of the file.
- **All frames:** with nothing selected and SVG or PNG chosen, **All frames (N) as ZIP** downloads
  one `frames.zip` holding a file for each frame that sits directly on a page, named after the frame
  (a repeated name gets 2, 3 and so on). On a page it takes that page's frames; in the all pages view
  it takes every page's. Code and PDF formats have no such button.
- **SVG:** a vector file named `<layer name>.svg`. Text is plain SVG text, so it may differ from
  the canvas where fonts differ. It follows a text layer's alignment and line height, but never
  wraps: a fixed-width layer is drawn line by line as written.
- **PNG:** pick 1x, 2x or 3x; the file is `<layer name>@<scale>x.png`. The browser draws the SVG
  onto a canvas, so nothing is uploaded. A very large layer is shrunk to fit the browser's canvas
  limit of 8192 pixels on the long side. Tick the other sizes under **Also at** to export several
  at once: the button then reads **Export N files** and one `export.zip` holds each layer at each size.
- **PDF:** the whole document as one file named `<document name>.pdf`, whatever is selected. Give
  a frame a number in the **PDF page** field of the properties panel and it becomes a page of the
  PDF, at the frame's own size, in that order; frames without a number, and anything else on the
  canvas, are left out. With no numbered frame, each page in the document is a PDF page, as large
  as its visible content. One design unit is a point. Shapes, clipping frames, gradients, opacity and blend modes are vector; text is set in
  the fonts the editor lays it out with, embedded and selectable, with every line breaking where
  it does on the canvas. A layer with blur or a shadow becomes an image, because a PDF has no
  blur. Layout guides are never drawn. A page frame with bleed exports a page grown by the bleed on every
  side, with a BleedBox and a TrimBox, and its fill and clipping reach the bleed edge; the **Trim
  marks** checkbox adds crop marks in a slug beyond the bleed. **Colour** set to CMYK writes shapes,
  gradients, text and trim marks as DeviceCMYK, converted from RGB by the device formula with no
  colour profile (the MCP guide states the formula and its limits); images stay RGB.
- **Metadata and tags:** with PDF chosen, **Title**, **Author**, **Subject** and **Language** fields appear in the
  export section; they are written to the PDF's info dictionary and XMP, the language (a tag such as `en` or
  `de-DE`) as its `Lang`, and the title falls back to
  the document name. A text layer has a **PDF tag** select in the properties panel (heading 1 to 6,
  paragraph or list item). When any exported text is tagged, the PDF is a tagged PDF: each tagged
  text becomes a structure element, and consecutive list items share one list. Reading order is the
  order of the layers in the tree, which is their paint order, so move a layer in the layers panel
  to change it. Text without a tag is not part of the structure tree.
- **ATS check:** with PDF chosen, **Check for ATS** exports the PDF and reads it back with pdf.js,
  then lists what a resume parser could and could not read: failures first, then warnings, then
  passes, each with the layer and page it concerns. It checks that every text is real text (a layer
  with blur or a shadow is an image), that words come back with their spaces, that fonts are
  embedded, columns and tables, a name, email and phone number in the first lines, plain Experience,
  Education and Skills headings, text in the header or footer strip or over a picture, the title,
  author and language, and links. It is not a real ATS. Page 1 of the palette sample has one line that passes and one blurred line that fails; the
  **CV** pages of the **Samples** file are a made-up one column CV that passes every rule. An edit clears the report.
  **Check a PDF file** reads a PDF from disk, in the browser and with no upload, and applies the
  same rules to the file itself: whether each page has text at all (a scan fails, and a scan with
  an invisible OCR layer warns), characters with no Unicode value, words with no space between
  them, text drawn out of reading order, fonts, columns and tables, contact details, headings, text
  in the header or footer strip, text over a picture, icons, metadata and links. Only what needs the
  design (which texts were flattened to images) is listed as **not checked**, never as passed. It
  works with no file open.
  **Import a PDF file** reads a PDF from disk, in the browser and with no upload of the PDF, and
  adds it to the file as a design page for each PDF page (the open page takes the first one when it is
  empty), each holding a frame the size of the PDF page, numbered as that page. Text
  becomes text nodes (one for each run of words in one font, size and colour), rectangles and other
  filled or stroked paths become rectangle and path nodes, and pictures are stored and placed as
  images. The whole import is one undo step. What it leaves out (gradients, image masks, clipping,
  rotated text, pictures it could not decode) is listed under the button, never dropped silently.
  Shapes come first, then pictures, then text on top, so the stacking between kinds is not kept; a
  scan comes in as one picture, not as text.
  A big PDF comes in chunks. One import takes as many pages as the browser's memory allows (at most 50) and refuses a file larger than that memory can hold (at most 21 MB). The line under the
  button says which pages came in and how many the file has, and **Import the next pages** brings
  the following chunk from the same file. Pages and frames keep their page number from the PDF.
- **Code:** **HTML and CSS**, **Vue**, **React** and **JavaScript** download each selected layer, or
  the page, as code: `index.html` and `styles.css`, a `.vue` component, a `.jsx` component and its
  CSS, or a `create<Name>.js` function and its CSS. Auto-layout frames become flex boxes. The
  **Code card** below the palette is one to try it on. See [Exporting code](code-export.md).
- **A file to try it on:** `pnpm sample:book` writes `book-sample` to the data directory: twelve
  design pages, each holding one numbered page frame, after an **Art direction** page with a board
  that has no number. Its PDF has twelve pages and no board. It is rewritten each time it runs, so
  edit a copy.
- **Shortcut:** Shift Ctrl/Cmd E exports again with the last-used format and scale.

![Selecting the two page frames of the sample file; the PDF page field shows 1 and 2](/img/pdf-pages.gif)

Characters a file name cannot hold (such as `/` or `:`) in a layer name become `-`. Agents get the
same SVG, and a PNG made in Node, through the MCP `export_svg` and `get_screenshot` tools, and the
same PDF through `export_pdf`, and the same code through `export_code`.

- **Create app on GitHub:** below the Export button, **Create app on GitHub** opens a dialog: pick
  Vue 3, React or Plain JS, name the repository (it starts as the file's name), choose Private or
  Public and press **Create**. The first time, the dialog also asks for a GitHub token, kept on the
  server for your account (or, with no sign-in, for the one person using it; `DESIGNO_GITHUB_TOKEN`
  works too). The result is the new repository, with a component for each frame, tests and the
  pipelines that check and deploy it, and the address its site will have on GitHub Pages. The
  **Samples** file has a **Create app on GitHub** case to try it on. See
  [Generating an app](github-app.md) for what is built, the MCP tool and the local, no-hosting way.

## Shortcuts

Press `?`, or choose **Keyboard shortcuts** in Settings, to see every shortcut in a sheet.

| Keys                     | Does                                                |
| ------------------------ | --------------------------------------------------- |
| Ctrl/Cmd Z               | Undo                                                |
| Shift Ctrl/Cmd Z, Ctrl Y | Redo                                                |
| Ctrl/Cmd A               | Select all                                          |
| Ctrl/Cmd D               | Duplicate                                           |
| Ctrl/Cmd C, X, V         | Copy, cut, paste                                    |
| Ctrl/Cmd G               | Group                                               |
| Shift Ctrl/Cmd G         | Ungroup                                             |
| Ctrl/Cmd ], [            | Forward, backward                                   |
| Shift Ctrl/Cmd ], [      | To front, to back                                   |
| Enter                    | Finish a path, or edit the selected path's anchors  |
| Escape                   | Deselect                                            |
| Scroll                   | Pan                                                 |
| Space-drag, middle-drag  | Pan                                                 |
| Ctrl/Cmd scroll, pinch   | Zoom at the pointer                                 |
| Scroll with the Hand     | Zoom at the pointer                                 |
| Shift 1                  | Zoom to fit                                         |
| Shift 0                  | Zoom to 100%                                        |
| Shift 2                  | Zoom to the selection, up to 400%                   |
| Shift Ctrl/Cmd E         | Export again                                        |
| 1 to 9, 0                | Opacity of the selection: 10 to 90%, and 0 for 100% |

Undo covers your own edits only, never another person's or an agent's. If someone changed a layer
since, a step that no longer applies is skipped rather than half-applied.

## Editing together

Open the same file in two tabs, or on two computers signed in to the same server, and edits show
in the others at once. Each person gets a colour: their pointer moves on your canvas with their
name beside it, and what they have selected is outlined in their colour. Signed-in people show by
name; without sign-in a tab picks a guest name such as "Guest Heron". Agents connected through MCP
see the selections too, with `get_selection`.

Two people changing different properties of the same layer both keep their change. When the
changes clash, such as one person moving a layer into a frame another deletes, the file is
repaired: the layer goes with the frame. If the connection drops, edits are saved over plain
requests until it comes back.

## Comments

The **Comments** panel, folded at the foot of the left panel, lists the open comments, numbered oldest first, and the
coloured dots beside its title are the others on the file. Type in the box and press Enter to add
one: it is pinned to the top right corner of the first selected layer, and follows it, or to the
middle of the view when nothing is selected. Pins show on the canvas with their number; hover a
pin to read it. Resolve a comment with the tick or delete it with the bin. Adding, resolving and
deleting a comment are edits like any other, so Undo takes them back.

The **Open** and **Resolved** switch above the list chooses which comments it shows; a resolved one has a
**Reopen** button. The arrows beside the count step to the previous or next comment, wrapping round: the
row is marked, the layer it is on is selected and the view moves to bring it to the middle.

## Not yet

The canvas draws shapes with WebGL2 and falls back to Canvas 2D where WebGL2 is missing; add
`?renderer=canvas2d` to the address to force the fallback, which draws text with the browser's own
text drawing and still honours alignment, line height and wrapping. Clicks, hover and marquee
selection read the spatial index, so their cost does not grow with the number of layers. A marquee
selects a node where it is drawn, so a rotated node is caught by its turned shape, not its
unturned box.
