---
sidebar_position: 2
---

# Connecting an agent to Designo

The MCP server runs over stdio. It reads and writes files in `DESIGNO_DATA_DIR`
(default `~/.designo-data`), the same folder the editor shows.

When the server uses Google sign-in (`DESIGNO_AUTH=google`), set `DESIGNO_ACCOUNT` to the email of an approved account: the MCP server then works on that account's designs and refuses to start if the account is missing, pending or blocked. A Designo that is reachable over the network also has a remote endpoint, which agents sign in to with their own browser: see [Remote login](#remote-login).

## Get it running

Needs Node 24 and pnpm. Clone the repository and install once:

```sh
git clone https://github.com/cnotv/designo && cd designo
pnpm install
```

Then pick how you want to use it. Both ways read and write the same plain `.designo.json` files.

### Headless

Just the MCP server: no editor, no browser and no port. Your agent's client starts it as a
process, as in the sections below, and the agent builds a design by calling the tools. It can
check its own work without a browser: `get_screenshot` returns a PNG, `export_svg` the SVG and `export_pdf` a PDF.
`export_code` turns a design into code; see [Exporting code](code-export.md). `create_github_app` turns it into a whole app with pipelines; see [Generating an app](github-app.md).

To try the server by hand, `pnpm mcp` waits for MCP messages on stdin. Keep the designs in a
folder of your own with `DESIGNO_DATA_DIR`, as an absolute path:

```sh
DESIGNO_DATA_DIR="$HOME/designs" pnpm mcp
```

A relative path would not mean the folder you are in: pnpm runs the server from `packages/mcp`.

The files are ordinary JSON, so they can be committed, backed up by copying the folder, or
opened in the editor later.

### Locally, with the editor

Run the editor on the same folder to watch an agent work, or to edit alongside it:

```sh
pnpm build && pnpm start      # http://127.0.0.1:3000, change the port with PORT
pnpm dev --port 5320          # or hot reload for working on Designo itself
```

An agent's edits show up in the editor within a second, and yours reach the agent. Both
processes must use the same `DESIGNO_DATA_DIR`: set it for the editor's server and in your
agent's MCP configuration, or leave it unset in both for `~/.designo-data`.

The editor's server listens on this machine only, because the files API has no login of its own.
Put a reverse proxy with a login in front of it before exposing it, or see
[self-hosting](./self-hosting.md) to run it in Docker.

## Claude Code

Inside this repository nothing is needed: `.mcp.json` registers the server. Elsewhere:

```sh
claude mcp add designo -- npx tsx /absolute/path/to/designo/packages/mcp/src/main.ts
```

## opencode

Run this once in the Designo clone. It installs the dependencies first:

```sh
pnpm opencode:install
```

It adds a `designo` entry to your global opencode config
(`~/.config/opencode/opencode.json`, or under `$XDG_CONFIG_HOME`), so the tools are there in every
project. Other settings and servers in that file are kept. The entry runs node and tsx by absolute
path, so opencode needs neither `pnpm` nor your shell's `PATH`. Restart opencode and check with
`opencode mcp list`.

If the file has comments, the installer leaves it untouched and prints the entry to paste.
Run it again after moving the clone or switching node versions. Skipping `pnpm install` is what
causes `sh: tsx: command not found`, and "MCP server process exited" in opencode.

Inside the clone itself nothing is needed: the committed `opencode.json` registers the server.

### How the install is tested

The `opencode install` workflow (`.github/workflows/opencode-install.yml`) runs on every pull
request that touches the MCP package, and by hand from the Actions tab. It does not use a
microVM of its own: a GitHub-hosted `ubuntu-latest` runner is already a fresh virtual machine
for each job and is thrown away afterwards, so a previous run cannot make it pass. On it, the job
installs opencode from npm, runs `pnpm opencode:install`, checks the config holds the `designo`
entry, starts the written command and waits for the MCP handshake, then runs `opencode mcp list`
and fails if `designo` is missing or reported as failed.

A microVM such as Firecracker would only be worth adding on a self-hosted runner, to keep
untrusted code off the host. This job runs code from the pull request, which is why the workflow
has read-only `contents` permission and no secrets.

## Claude Desktop and other clients

```json
{
  "mcpServers": {
    "designo": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/designo/packages/mcp/src/main.ts"],
      "env": { "DESIGNO_DATA_DIR": "/absolute/path/to/your/designs" }
    }
  }
}
```

For a Designo running in Docker or on a server, see
[self-hosting](./self-hosting.md#connecting-an-agent): the same server runs inside the
container, reached over `docker exec` or SSH.

## Remote login

A Designo with [Sign in with Google](./self-hosting.md#sign-in-with-google) turned on also serves
its MCP tools over HTTP at `/mcp`, and an agent signs in as you do, in the browser. Nothing is
installed on the server's side of the connection and no key is copied around:

```sh
claude mcp add --transport http designo https://<your-host>/mcp
```

The first time the agent uses the server, its client opens your browser:

1. If you are not signed in to Designo, you sign in with Google first.
2. A page says which program wants to edit your designs and where you are sent back to. **Allow**
   connects it; **Deny** tells it no. A pending or blocked account cannot connect an agent.
3. The browser goes back to the program, which now holds a token for your account.

From then on every tool call works on your designs and nobody else's: the token names one account
and the server opens only that account's folder. The tools are the ones listed [below](#tools).
Tokens last an hour and renew themselves for 30 days at a time, so an agent that stays in use
stays connected. Blocking the account cuts its agents off at once, and unblocking it lets them
carry on.

**Disconnecting an agent.** Open the account menu in the editor and choose **Connected agents**.
Each agent you approved is listed with **Disconnect**, which ends it at once; it has to sign in
again to come back. Signing out of the browser does not disconnect agents.

This is OAuth 2.1 with PKCE, so any MCP client that supports remote servers with OAuth works, not
only Claude Code. Without `DESIGNO_AUTH=google` there is no `/mcp`: use the stdio server instead,
which also still works with sign-in on (set `DESIGNO_ACCOUNT`, as above).

A file starts with one page. A `createPage` operation (`id` optional, `order` to place it between
others, `properties` such as `name`) adds another, and a `create` operation whose `parentId` is
that page's id puts a node on it. `reorderPage` (`id`, `order`) moves a page in the print order, and
`delete` removes a page with its nodes, any but the last.

A `move` operation's `order` puts the node in front of a sibling that holds the same order, and that
sibling and the ones above it shift up by one. So `0` inserts at the front of a parent whose first
child has order 0, and a number past the end puts the node last. Each page is its own coordinate space and its own page of the PDF.

Each printed page, poster or slide goes on a design page of its own, made with `createPage`, as one
artboard: a frame with a `pdfPage`, a bleed, facing, guides or a `masterId`. A batch that would set
a second artboard beside another on one design page is refused, naming the page, and nothing is
saved; a master (`isMaster`) is not counted. A file that already holds several on one page stays
editable, but no artboard can be added to that page. The editor's AI chat follows the same rule.
Two plain frames with none of those properties are not refused, because the server cannot tell that
they are pages: the `designo-rules` skill tells the agent to give each its own page, and how to
split a file that already holds several on one.

`export_pdf` takes a `fileId` and returns the whole file as one PDF, in an embedded resource of
type `application/pdf`. Frames with a `pdfPage` (a whole number from 1) are its pages, in that order,
each as large as its frame and clipped to it, wherever they sit; a frame without one, such as an
art direction board, is left out. A file with
no such frame gets a page for each page in the file, in order, each as large as its visible
content. One design unit is a point. Text is selectable and set in its embedded fonts, broken into
lines where the editor breaks it; a node with blur or a shadow is an image. It fails, naming the
text, when a text's fonts cannot be found, rather than leaving the text out.

`import_pdf` reads a PDF with pdf.js and builds it as an editable design. Give `pdfBase64` and either
a `name` (a new file) or a `fileId` (the pages are added after its pages, or into its first page when that is empty).
Each PDF page becomes a design page of the file, holding a frame the size of the PDF page, numbered
as that page so the file exports in the same order. Words on a
line that share a font, size and colour become one text node, with the family, weight, style and
colour read from the font's name, so a font Designo cannot load is drawn in its fallback. Rectangles
that sit on the axes become rectangle nodes, every other filled or stroked path becomes a path node,
and a rectangle covering the page becomes the frame's fill. Pictures are stored as assets. Shapes are
placed first, then pictures, then text, so the order between kinds is not kept. The answer lists
`notImported`: clipping paths, gradients, image masks, rotated text and pictures that could not be
decoded, each with its page and a count, so a partial import is never mistaken for the whole file.
A big PDF comes in chunks. One call reads as many pages as the server's free memory allows, at
most 50, and refuses a file larger than that memory can hold, at most 21 MB, naming both sizes.
The answer gives `firstPage`, `lastPage`, `totalPages` and, while pages remain, `nextPage`; call
again with the same `pdfBase64` and `fileId` and `firstPage` set to `nextPage` until it is absent.
`firstPage` and `lastPage` pick a range yourself. Pages and frames keep their page number from the PDF.
Scans are not read as text; a page that is only a picture comes in as one image.

`check_ats` takes a `fileId`, exports the same PDF and reads it back with pdf.js, the way a parser
does. Or it takes `pdfBase64`, a PDF made by another program, and checks that on its own; give
exactly one of the two. From a PDF alone the same rules run on the file itself: `text-layer` fails a page with no text
(a scan) and warns about an invisible OCR layer over a picture of the page; `text-extraction` looks
for characters with no Unicode value, words separated by a gap with no space character, and text
drawn out of reading order; `layout-traps` also finds text over a picture, from where the file
draws its pictures. What only the design can tell, which texts were flattened to images
(`selectable-text`), comes back in a `notChecked` list with the reason, never as a pass. It answers JSON: a `parser` line naming the reader and rule set, a `summary` count of passes,
warnings and failures, the `findings`, and `readingOrder`, the text of each page one row at a time.
A finding has a `rule`, a `status`, a `message` and, when it concerns one thing, a `nodeId` or a
`page`. The rules are `selectable-text` (a text blurred or shadowed is an image and fails),
`text-extraction` (the words come back with their spaces and order), `fonts` (embedded, with a
Unicode map), `reading-order` (several columns or a table interleave in a single-column reader),
`contact-details` (a name, an email and a phone number in the first lines), `section-headings`
(experience, education and skills as plain lines), `layout-traps` (text in the header or footer
strip, over a picture, or an icon in place of a word), `metadata` (title, author and language, set with `updateMetadata`) and
`links` (each is an annotation with its text drawn). The checks are heuristics for a resume. The
report says which reader and rules produced it; it is not a real ATS, and it does not score a
resume against a job.

A page frame with a bleed (see `set_page_setup`) makes a PDF page that is the frame plus the bleed
on every side. Its MediaBox and BleedBox are that larger box, its TrimBox is the frame's own box,
and the frame's fill and clip reach the bleed edge so the artwork bleeds. `trimMarks: true` adds a
slug of 18 points beyond the bleed with crop marks at the corners of the trim box.

`colorSpace: "cmyk"` writes fills, strokes, gradients, text and trim marks as DeviceCMYK, for a
print shop that asks for CMYK; `"rgb"`, the default, keeps the colours as designed. The conversion
is the device formula with no colour profile: black is what the brightest channel lacks
(`K = 1 - max(R, G, B)`), each ink makes up what its channel lacks beyond that
(`C = (1 - R - K) / (1 - K)`, and so on), and each value is rounded to a tenth of a percent. Pure
black is black ink alone. The result is not colour managed: saturated blues and greens print duller
than the screen shows, and a rich black needs inks the formula never adds. Images, and layers with
blur or a shadow drawn as images, stay RGB, since no ICC profile is embedded to convert them.

The PDF's title, author and subject come from an `updateMetadata` operation in `apply_ops`
(`patch` with any of `title`, `author` and `subject`; an empty string clears a field), written to
the info dictionary and the XMP. The title falls back to the file name. A text node with a `pdfTag`
(`h1` to `h6`, `p` or `li`, set with `create_node`, `update_node` or `apply_ops`) is written as a
structure element of a tagged PDF; consecutive `li` texts share one list, and reading order is the
order of the frame's children. A PDF with no tagged text is not tagged.

## Tools

| Tool                  | Does                                                                                                                                                                                                                                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_files`          | Lists files with their ids, names and folders; `folder` limits it to one folder, as in `/folders/<folder>`, and `-` is the files in no folder                                                                                                                                                                                      |
| `list_fonts`          | Lists the fonts the account uploaded: each file's `id`, `family`, `fontWeight` and `fontStyle`                                                                                                                                                                                                                                     |
| `create_file`         | Creates an empty file with one page; returns `fileId` and `pageId`                                                                                                                                                                                                                                                                 |
| `get_document_tree`   | Reads the node tree from the page, or from `nodeId`, to `depth` levels (default 3)                                                                                                                                                                                                                                                 |
| `get_node`            | Reads one node with every property                                                                                                                                                                                                                                                                                                 |
| `get_styles`          | Lists the variables and text styles of the file                                                                                                                                                                                                                                                                                    |
| `get_screenshot`      | Renders the page, or `nodeId`, to a PNG image; `scale` 0.1 to 4 (default 1)                                                                                                                                                                                                                                                        |
| `export_svg`          | Exports the page, or `nodeId`, as standalone SVG text; `textAsPaths` draws text as glyph outlines                                                                                                                                                                                                                                  |
| `export_code`         | Exports the page, or `nodeId`, as `html`, `vue`, `react` or `js` code; returns `{ files: [{ path, content }] }`                                                                                                                                                                                                                    |
| `check_ats`           | Reports pass, warn or fail for what an applicant tracking system could read from a file's PDF export, or from a PDF given as `pdfBase64`                                                                                                                                                                                           |
| `import_pdf`          | Turns a PDF given as `pdfBase64` into a new file, or pages added to `fileId`: a design page for each PDF page, with a frame holding its text, shapes, paths and pictures, and a report of what it left out                                                                                                                         |
| `export_pdf`          | Exports the file as one PDF, one page for each frame with a `pdfPage`, else each page, with embedded fonts                                                                                                                                                                                                                         |
| `measure_text`        | Measures a text as the editor lays it out: box size, line count and each line                                                                                                                                                                                                                                                      |
| `create_node`         | Creates one frame, group, rectangle, ellipse, path, text or image node                                                                                                                                                                                                                                                             |
| `combine_nodes`       | Replaces two or more shapes with one path: `union`, `subtract`, `intersect` or `exclude`                                                                                                                                                                                                                                           |
| `add_image`           | Stores a PNG, JPEG, WebP or GIF from base64, a file path, a URL or a stored `assetId`; places it as an image node                                                                                                                                                                                                                  |
| `create_image_upload` | With remote login only: returns a `curl` command that sends one picture from the agent's own machine and prints its `assetId`                                                                                                                                                                                                      |
| `update_node`         | Changes some properties of one node                                                                                                                                                                                                                                                                                                |
| `delete_node`         | Deletes a node and everything inside it                                                                                                                                                                                                                                                                                            |
| `set_page_setup`      | Sets a frame as a printed page: size, bleed, facing and layout guides, in millimetres or points                                                                                                                                                                                                                                    |
| `apply_ops`           | Applies up to 500 create, createPage, reorderPage, update, updateMetadata, renameDocument, setDocumentFolder (folder, empty takes the file out of its folder), variable, text style, comment, delete, move and component operations as one change                                                                                  |
| `list_libraries`      | Lists the components of other files, shared ones of other accounts included                                                                                                                                                                                                                                                        |
| `import_component`    | Copies a component of another file into a file, to place instances of                                                                                                                                                                                                                                                              |
| `list_pages`          | Lists the pages of a file with their ids and node counts; the node tree starts at the first page only                                                                                                                                                                                                                              |
| `copy_pages`          | Copies whole pages (all of them, or the ones named) of another file after the pages of a file, as one undoable change; the source stays as it is                                                                                                                                                                                   |
| `get_library_updates` | Says which copied components have an update or have lost their source                                                                                                                                                                                                                                                              |
| `update_component`    | Accepts the latest version of a copied component                                                                                                                                                                                                                                                                                   |
| `get_selection`       | Tells who has the file open in the editor, what each has selected (ids, names, types) and where their pointer is                                                                                                                                                                                                                   |
| `get_comments`        | Lists the open comments, oldest first; `includeResolved` adds the resolved ones                                                                                                                                                                                                                                                    |
| `add_comment`         | Leaves a comment on the page, or pinned to `nodeId` at `x`, `y` from its top left                                                                                                                                                                                                                                                  |
| `get_skill`           | Lists Designo's own agent skills, or returns one (`name`) or one of its reference files (`file`)                                                                                                                                                                                                                                   |
| `create_github_app`   | Builds an app from the design (`framework` `vue`, `react` or `js`) with tests and GitHub Actions pipelines, into an empty `folderPath` on this machine (stdio server only) or a new GitHub repository (`repositoryName`, token in `DESIGNO_GITHUB_TOKEN`); returns `{ files, folderPath or repositoryUrl and pagesUrl, warnings }` |

### Agent skills

The server instructions and every skill tell the agent to edit a stored design in place and to
delete only what the owner asks for.

The server carries its own skills, so an agent needs no outside skill pack to build with Designo.
`get_skill` with no arguments lists them; with a `name` it returns that skill, and with a `file`
one of the references it lists. The server instructions tell the agent to load the matching skill
before it builds, changes or reviews a design, and to read `designo-rules` before it builds or
changes any design, a correction included. That one lists what must never go in a design: characters no font Designo can fetch has a
glyph for (`↻`, `⟲` and most emoji, which the canvas draws with a system font but which stop the
PDF export), two posters or sheets on one design page (which export as one long strip, and which it
says how to split), and deleting or replacing what is stored. The others are `designo-template`, for artist and stationery templates (a
picture book, zine, card, poster series or letterhead set), `designo-practice-sheet`, for a
printable practice sheet built from a tutorial video, `designo-diagram`, for flowcharts, cheat
sheets, infographics and other posters of boxes, arrows and labels, and `designo-components`, for
designing parts once and reusing them. The components skill's repetition check tells an agent to
build a repeated part as a component, a repeated colour as a variable and a repeated footer as a
master page, as a web design system does, and it maps those web concepts to Designo's operations.
The diagram skill draws connectors and decision shapes as paths, nests every container's content,
and ends with a check on the node geometry, not only a screenshot. The components skill also says
how a design fills the editor's sections: each printed page, poster or screen is its own design page
holding one artboard, and every repeated part is a component on a component page.

Three more skills cover screens and styles. `designo-research` is the method for studying apps, sites and
current styles before designing: a brief, six to eight references with a link and a date, the same
fields taken from each, and a Reference page written into the file. `designo-style-kit` turns that
into colour variables with dark values, number variables and text styles, so every node binds to the
kit. `designo-ui-screen` builds app and web screens with auto layout on an 8 pt grid, shows every
state, and ends with a check on touch targets, text sizes and contrast. The server instructions tell an agent to load
them in that order.

The built-in skill covers a short style brief, so it works alone. For deeper design craft (style
directions, layout, colour, review), add a design skill pack next to it; the
[agent-base](https://github.com/cnotv/agent-base) plugin has `visual-design-craft` and a router
that loads Designo's skill for you. Designo needs neither.

### Working with people live

When a person has the file open, the editor publishes their selection and pointer. `get_selection`
reads it, so "make this bolder" can find what "this" is:

```json
{
  "people": [
    {
      "name": "Ada",
      "kind": "person",
      "color": "#0090ff",
      "selection": [{ "id": "title", "name": "Title", "type": "text" }],
      "cursor": { "x": 412, "y": 96 }
    }
  ]
}
```

It is empty when nobody has the file open. With sign-in on, the remote `/mcp` endpoint applies every
write through the file's live room, so the people on it see the change at once; the stdio server
writes the file, which an open editor picks up within half a second. Comments an agent adds with
`add_comment` are signed `Agent` (remote: the account's name and "(agent)"). Resolve one with
`apply_ops` `setComment` and `resolved: true`, or remove it with `deleteComment`.

`list_fonts` answers the fonts uploaded in the editor (the Font field's **Upload a font**). Name a
listed family in a text's `fontFamily` to use one: it is found before any Fontsource family of the
same name, so `measure_text`, `get_screenshot` and `export_pdf` draw it with the uploaded file and
the PDF embeds it. Each account sees its own fonts only. Fonts are uploaded by a person, who
answers for their licence; see the editor guide.

A `path` node draws SVG path data: give `pathData` (`M`, `L`, `H`, `V`, `C`, `S`, `Q`, `T`, `A` and
`Z`) in the node's own space, where 0,0 is the top left of its box, and set `width` and `height` to the
size of the outline. `combine_nodes` takes `fileId`, an `operation` and `nodeIds` (rectangles,
ellipses or paths that share a parent, at least two) and returns the new `nodeId`; `subtract` cuts
every later shape from the back-most one.

`add_image` takes the picture from exactly one of `data` (base64, at most 20 MB), `path` (a file
the server can read), `url` (`http` or `https`) or `assetId` (a picture already stored, so no bytes
are sent again). A `path` or `url` keeps a long picture out of the model, where one wrong
character would corrupt it. The server reads and fetches as the machine it runs on, so use these
only with an agent you trust; whatever they return is stored only if its first bytes are a picture.
Bytes whose header does not decode as a picture, such as a cut-off file, are refused with an error
instead of stored. Give `width` or
`height` alone to keep the picture's proportions; with neither it takes its own size in pixels.
It returns `assetId`, which an image node's `imageAsset` property holds, so a picture added once
can be placed again with `create_node` or `apply_ops`. The node's `imageFit` property is `stretch` (the default), `fit` (all of the picture, in
proportion, inside the box) or `fill` (covers the box in proportion and crops the overflow); set it
with `update_node`. The server decides the type from the
file's first bytes, never from a name, and refuses anything that is not one of the four.

### A picture on the agent's machine

Over [remote login](#remote-login) the server runs elsewhere, so a `path` on the agent's machine
means nothing to it. `create_image_upload` closes that gap without passing the bytes through the
model:

1. The agent calls `create_image_upload`, with no arguments. It answers with a `command` and
   `expiresInSeconds`.
2. The agent puts the path of the picture in place of `PICTURE_FILE` and runs the command:

   ```sh
   curl -sS -g --fail-with-body -T "photo.jpg" -H "Authorization: Bearer <token>" "https://<your-host>/api/image-uploads"
   ```

   The server prints `{"assetId":"<64 hex>.jpg"}`.

3. The agent calls `add_image` with that `assetId`, or sets it as the `imageAsset` of an image node
   that is already there.

The token works once and for five minutes, and all it allows is storing one PNG, JPEG, WebP or GIF
of at most 20 MB in the account that asked. A refused file spends the token too, so ask for a new
command. The machine that runs the command must be able to reach your Designo: an agent in a
sandbox with an allowlist needs your host on it.

A WebP is stored and the editor shows it, but `get_screenshot` and `export_pdf` leave it blank for
now, because their renderer has no WebP decoder. Convert it to JPEG or PNG first, on a Mac with
`sips -s format jpeg photo.webp --out photo.jpg`.

The tool is not listed over stdio. There the server usually reads the same disk, so `path` works. Over
SSH, copy the file into the container first and give `add_image` the path it has there:

```sh
ssh you@your-server "docker exec -i designo sh -c 'cat > /tmp/photo.webp'" < photo.webp
```

A server without sign-in has no `/mcp`. Its files API takes a picture as it is:
`curl -H "Content-Type: image/webp" --data-binary "@photo.webp" http://127.0.0.1:3000/api/files/assets`.

Prefer `apply_ops` for layouts: give `create` operations your own ids and later operations in
the same batch can nest inside them. If any operation fails, nothing is saved. An artboard, a frame
with a `pdfPage`, bleed, facing, guides, `isMaster` or a `masterId`, cannot sit inside another
artboard at any depth: a `create`, `move` or `update` that would nest one is refused. Frames that
only lay out their children are free to nest.

`get_screenshot` lets an agent check its own work. It draws SVG in Node with resvg, no browser.
Text is shaped by the editor's own layout engine and drawn as the outlines of its glyphs, so it
wraps, aligns and spaces as on the canvas, and a line that needs several fonts, such as Latin with
Hebrew and Arabic, draws each glyph from the font that has it. Its fonts
come from the same place as the editor's: for each `fontFamily` on the page the server asks the
[Fontsource](https://fontsource.org) API for the families, downloads the files the characters need
into a cache folder (`designo-fonts-woff2` in the system's temporary folder) and draws each text with the
file that has most of its characters, on the baseline the editor uses. Any family the API has
works, Georgia and the other fonts it cannot have draw in their open stand-ins (Gelasio for
Georgia), and the first screenshot of a new font takes a second or two longer. When the API cannot
be reached, a text the layout cannot shape is drawn as SVG text with whatever fonts the machine has
(Inter and DejaVu in the Docker image).

`export_svg` keeps text as SVG text, selectable and searchable. Pass `textAsPaths: true` to draw it
as glyph outlines instead, as the screenshot does, so the file looks the same without the fonts.

### Components and instances

`apply_ops` makes and places components. An `update` with `patch: { "isComponent": true }` turns a
frame or group into a component; it cannot hold another component or an instance. `createInstance`
(`componentId`, `parentId`, optional `id`, `x`, `y`) places a copy. Every node inside an instance has
the id `<instance id>:<component node id>`, and an instance follows its component: a changed
property, an added child or a removed child shows up in every instance. The instance keeps its own
`x`, `y` and `name`, and never takes the component's `pdfPage`.

Editing a property of a node inside an instance keeps it as an override, listed in the node's
`overrides`; setting it back to the component's value makes it follow the component again.
`resetOverrides` on a node clears the overrides of it and everything beneath it, and `detachInstance`
turns an instance into plain nodes. Nodes inside an instance cannot be created, deleted or moved;
change the component or detach the instance. Placing an instance inside a component is refused.

A repeat holds many copies of one component as a single layer. Create a frame, then `update` it with `patch: { "repeatOf": "<component id>", "repeatCount": 6 }`: the frame then holds
exactly six instances, `<frame id>:1` to `<frame id>:6`, and its layout places them. Change
`repeatCount` (1 to 100) to add or drop copies, and set `repeatColumns` for the grid: 1 (the default) stacks the
copies in one column, 3 puts three in a row. A repeat ignores `layoutMode`; `layoutGap` and
`layoutPadding` still apply. Prefer it to many `createInstance` calls for a
list, a grid of cards or a row of tags. Layers folds components, repeats and instances by default.

Design components on their own pages: `createPage` with `properties: { "isComponentPage": true }`,
then create a frame on it and set `isComponent` on the frame. `createInstance` with a design page as
`parentId` uses it there. Component pages are left out of PDFs, and a file keeps one design page. The
`designo-components` skill, served by `get_skill`, holds the whole workflow.

### Components from other files

`list_libraries` lists what can be copied. `import_component` puts a read only copy on a library page,
with its variables, text styles, pictures and uploaded fonts, and returns the id for `createInstance`.
The copy records the source file and a hash of what was copied; `get_library_updates` compares them,
and `update_component` accepts the new version. Instances keep their overrides, except on layers the
new version removed. A deleted or unshared source reads as `missing` and the copy keeps working.

Within one account every file can be copied from. Another account's file is readable only after
`apply_ops` with `setSharedLibrary` and `shared: true` on it, by every approved account of the server.
`unlinkLibraryComponent` turns a copy into an ordinary component.

### Master pages

`apply_ops` sets up masters with `update` patches on frames. `isMaster: true` makes a frame a master.
A page frame sets `masterId` to the master's id (null stops using one) and the master's children are
drawn on that page, moved to it and behind its own nodes, in `get_screenshot`, `export_svg` and
`export_pdf`. A text with `{page}` shows the number of the page it is on: the frame's `pdfPage`, or
its place among the frames that use a master. `masterHidden` is a list of ids of direct children of
the master that one page leaves out, so it can draw its own in their place. Editing the master
changes every page that uses it. The drawn copies are not in the file: `get_document_tree` shows the
stored nodes only.

### Render limits and errors

resvg is native code, and some inputs make it abort the whole process, so every screenshot is drawn
in a short-lived child process of its own. A render that crashes, hangs or is too big ends that one
call with a tool error (`isError`) that says what happened, and the server carries on. The limits:

| Limit  | Value                                    | The error says                                                  |
| ------ | ---------------------------------------- | --------------------------------------------------------------- |
| Time   | 20 seconds                               | `Rendering timed out after 20 s and was stopped. ...`           |
| Size   | 64 megapixels (width x height x scale^2) | `Rendering is too large: W x H px is N megapixels and the ...`  |
| Memory | 1024 MB for the renderer process (Linux) | `Rendering used more than 1024 MB of memory and was stopped...` |

A crash reads `Rendering crashed (SIGABRT). ...` and any other failure, such as an SVG the renderer
cannot read, `Rendering failed: <reason>`. The fix for a size error is a lower `scale` or a smaller
`nodeId`: a whole page of a big file can need more than 64 megapixels at scale 1. Drawing costs
about 9 bytes per pixel and 33 ms per megapixel; a page of 57 megapixels measured 520 MB and
1.9 s. Starting the child process adds about 100 ms per call (most of it loading the fonts,
which the old in-process call did on every render too).

The exported SVG leaves out what cannot show: a child that lies wholly outside its frame (a frame
clips its children), or outside the exported bounds. A child far from its frame, for example one
given coordinates relative to the frame when the tools expect absolute ones, is therefore simply
not drawn, and `get_node` still shows it. Coordinates are absolute on the page. `create_node`,
`update_node` and `apply_ops` return a `warnings` list that names each node they created or
changed that lies wholly outside its parent frame, so that mistake is no longer silent. The list
also names a text that could not be sized to its lines because its fonts are not available: it
keeps the box it was given and may clip.

Text keeps its blank lines in `export_svg` and `get_screenshot`: a line break in `text` moves down
one line height (1.2 times `fontSize`), and an empty line leaves a gap of one.

Colours are `#rrggbb` or `#rrggbbaa`. Coordinates are absolute on the page, and `rotation` (in
degrees) turns a node around its centre.

### Links

`create_node`, `update_node` and `apply_ops` take `link` on a text, rectangle or frame node: an
`https:`, `mailto:` or `tel:` address, or `null` (the default) for none. Any other scheme is
refused. `export_pdf` writes it as a clickable link over the node's box, or over each line of a
wrapped text. A link has no style of its own; underline or colour the text yourself.

### Text properties

`create_node`, `update_node` and `apply_ops` take these on a text node, besides `text`,
`fontSize` and `fontFamily`. Each is optional; `get_node` always returns all of them.

| Property        | Values                               | Default  | Does                                                                                                               |
| --------------- | ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `fontWeight`    | a number from 100 to 900             | `400`    | Picks the family's nearest weight; 700 is bold                                                                     |
| `fontStyle`     | `normal`, `italic`                   | `normal` | Picks the italic file when the family has one, else the upright one                                                |
| `letterSpacing` | a number from -0.5 to 2              | `0`      | Extra space after every character, as a multiple of `fontSize`                                                     |
| `textAlign`     | `left`, `center`, `right`, `justify` | `left`   | Puts every line against that edge of the node's `width`; `justify` fills it (needs `textWrap`)                     |
| `lineHeight`    | a number from 0.5 to 10              | `1.2`    | The distance between lines, as a multiple of `fontSize`                                                            |
| `textWrap`      | `true`, `false`                      | `false`  | `true` makes the node a fixed-width box that wraps its lines at `width`                                            |
| `spans`         | a list of `{ start, end, ... }`      | `[]`     | Stretches of `text` drawn with their own `fontFamily`, `fontSize`, `fontWeight`, `fontStyle` or `fill` (see below) |
| `listStyle`     | `none`, `bullet`, `number`           | `none`   | Puts a marker before every paragraph and hangs its lines past it                                                   |
| `listIndent`    | a number from 0 to 10                | `1.5`    | How far a list's lines sit past the marker, as a multiple of `fontSize`                                            |

The server sizes every text a call creates or changes, as the editor does: with `textWrap` off the
box follows the words in width and height, with it on the `width` stays and the height follows the
wrapped lines. Giving a text a `width` and no `textWrap` makes it a fixed-width text. If the fonts
are not available the box keeps the size it was given. With `textWrap` off, `width` is only the box the text sits in, which the editor keeps in step with
the words; lines break where the text has a newline and never anywhere else. Set `textWrap: true`
and a `width` to have long text wrap instead of adding line breaks by hand. `export_svg` and
`get_screenshot` wrap a `textWrap` text at its `width` with the editor's own layout engine, and
honour `textAlign` and `lineHeight`. A text with `textWrap` off draws each line as it is written.
They draw `justify` as left aligned, because SVG has no way to stretch a line's spaces; the editor
justifies it. `justify` stretches the spaces of every wrapped line except the last of each paragraph.

A span is `{ "start": 0, "end": 14, "fontWeight": 700, "fill": "#b00020" }`: `start` (included) and
`end` (excluded) are UTF-16 offsets into `text`, and what a span leaves out follows the node. Spans
are in order, never overlap and stay inside the text, or the operation fails and says which span.
To bold the lead-in of a bullet, give one text node `listStyle: "bullet"` and a span over the words;
that replaces a frame of three nodes. Send the whole `spans` list to change it. Changing `text`
alone cuts the spans to the new length, so send `spans` with it when the words move. A list marks
every paragraph (each line break starts one) with a bullet or `1.`, `2.`, and wrapped lines hang at
the indent. Spans and lists are laid out by the same engine, so wrapping, `measure_text`, the
screenshot, the SVG and the PDF agree; the PDF selects the marker as text. The SVG sets a span's
weight and style by attribute, so its fonts need that weight to show.

`measure_text` answers how big a text will be before you draw it. Give `text` and the font you
will use (`fontFamily`, `fontWeight`, `fontStyle`, `letterSpacing`, `fontSize`, `lineHeight`,
`textAlign`, `spans`, `listStyle`, `listIndent`, each defaulting to a new text node's); add `width` to wrap it like a fixed-width node. It returns `width`, `height`, `lineCount`
and the text of each `lines` entry, so a panel can be sized to its text instead of guessed. It
needs the same fonts as a screenshot, and says so when they are not available.

### Effects

`create_node`, `update_node` and `apply_ops` take these. Each is optional; `get_node` always returns
all four, and `get_screenshot` and `export_svg` draw them.

| Property     | Values                                                         | Default  | Does                                                                      |
| ------------ | -------------------------------------------------------------- | -------- | ------------------------------------------------------------------------- |
| `gradient`   | `{ kind, angle, stops }` or `null`                             | `null`   | Paints the fill instead of `fill`                                         |
| `extraFills` | a list of `{ fill, gradient, opacity }` or `null`              | `null`   | More fills over `fill` or `gradient`, bottom to top                       |
| `blur`       | a number, 0 or more                                            | `0`      | A gaussian blur of the shape, as a standard deviation in pixels           |
| `blendMode`  | `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten` | `normal` | How the shape combines with what is behind it                             |
| `shadow`     | `{ x, y, blur, color }` or `null`                              | `null`   | A drop shadow: offset `x` and `y`, `blur` as a standard deviation, colour |

A gradient's `kind` is `linear` or `radial`. A linear one runs along `angle`, in degrees clockwise
from pointing right (90 runs top to bottom), from one corner of the box to the opposite one; a
radial one runs from the centre to the box's edge and ignores `angle`. `stops` is two to sixteen
`{ offset, color }` entries, `offset` from 0 to 1 and in increasing order, with colours as above.

`extraFills` stacks more fills on a rectangle or an ellipse, bottom to top, over the layer's own
`fill` or `gradient`. Each entry has a `fill` colour or a `gradient` (the gradient wins when both are
set) and an `opacity` from 0 to 1 on top of the layer's own, and a layer takes up to eight. The stroke
is drawn above all of them. The editor, `get_screenshot`, `export_svg` and `export_pdf` draw the
stack; **Copy as** code writes only the layer's own fill. Frames, text and paths ignore `extraFills`.

`blur`, `blendMode` and `shadow` take effect on rectangles and ellipses only; a gradient also fills
a frame's background. Text, groups and frames ignore the other three, because they would need to be
drawn to a layer first. A shadow is cast by the sharp shape, and `blur` softens the shape itself.
Several translucent, blurred, gradient shapes with `blendMode: "multiply"` give watercolour washes
with far fewer nodes than stacked ellipses.

### Masks

`create_node`, `update_node` and `apply_ops` take these. Both are optional.

| Property   | Values              | Default | Does                                                                              |
| ---------- | ------------------- | ------- | --------------------------------------------------------------------------------- |
| `isMask`   | `true` or `false`   | `false` | On a rectangle or an ellipse: the shape is not drawn and cuts the layers it masks |
| `maskedBy` | a node id or `null` | `null`  | The mask that cuts this layer, which then shows only where the mask covers        |

Mark the shape with `isMask: true`, then set `maskedBy` to its id on each layer it should cut, in
the same `apply_ops` call. A layer whose `maskedBy` names a node that is not a mask, or is gone, is
drawn whole. A frame or group can be masked too, which cuts everything in it.

### Constraints

`create_node`, `update_node` and `apply_ops` take these. Both are optional, on any layer inside a
frame.

| Property               | Values                                           | Default | Does                                              |
| ---------------------- | ------------------------------------------------ | ------- | ------------------------------------------------- |
| `constraintHorizontal` | `left`, `right`, `left-right`, `center`, `scale` | `left`  | What the layer does when its frame changes width  |
| `constraintVertical`   | `top`, `bottom`, `top-bottom`, `center`, `scale` | `top`   | What the layer does when its frame changes height |

When an `update` changes a frame's `width` or `height`, every layer in it follows in the same
operation: it holds the edge it names, stretches between both, stays centred or scales with the
frame, and a frame inside is resized the same way in turn. Only a change of size counts: moving a
frame changes nothing, since positions are absolute and its layers are moved with it. A frame with
a `layoutMode` places its own layers and ignores their constraints.

### Auto-layout

`create_node`, `update_node` and `apply_ops` take these. A frame with a `layoutMode` places its
children itself, so set sizes and spacing instead of coordinates; every operation lays out again,
and `get_node` returns the resulting `x`, `y`, `width` and `height`.

| Property           | Values                                      | Default | Does                                                                              |
| ------------------ | ------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `layoutMode`       | `none`, `horizontal`, `vertical`            | `none`  | Frames only: a row or a column; overwrites the children's position                |
| `layoutGap`        | a number, 0 or more                         | `0`     | The space between children                                                        |
| `layoutPadding`    | a number, 0 or more                         | `0`     | The space between the frame's edge and its children, on all sides                 |
| `layoutPaddings`   | `[top, right, bottom, left]` or `null`      | `null`  | Padding per side; replaces `layoutPadding`, and `null` returns to it              |
| `layoutWrap`       | `true` or `false`                           | `false` | Start a new line when a child does not fit; `layoutGap` also separates the lines  |
| `layoutAlign`      | `start`, `center`, `end`, `space-between`   | `start` | Where children sit along the direction                                            |
| `layoutCrossAlign` | `start`, `center`, `end`                    | `start` | Where children sit across the direction                                           |
| `widthSizing`      | `fixed`, `hug`, `fill` (and `heightSizing`) | `fixed` | `hug` sizes a layout frame to its children; `fill` shares a layout parent's space |

A child with `fill` along the direction shares the space the fixed children leave; `fill` across it
stretches to the frame's inner size. A node that fills takes no part in what a hugging parent
measures on that axis. With `layoutWrap`, children keep their own size along the direction (nothing
is shared), each line is as tall as its tallest child and is aligned on its own, and a frame that
hugs along the direction keeps one line. Hidden children are skipped, text keeps the size it has, and rotation is
ignored. Only a frame can have a `layoutMode`.

## Try it

Ask the agent: "Create a Designo file called Palette and lay out five colour swatches in a
row inside a white frame, each with its hex code underneath." With the editor running, open it
to watch; headless, ask the agent for a screenshot.

## Variables and text styles

A palette or a type scale is defined once and referenced by nodes, so changing it is one operation
instead of one `update_node` call for every node. `get_styles` lists what a file has.

`apply_ops` creates and removes them:

- `setVariable` adds or changes a variable: `{ id, name, kind, value }`, where `kind` is `color` (a
  hex `value`) or `number`. A colour may also have a `darkValue`.
- `setTextStyle` adds or changes a text style: `{ id, name, fontFamily, fontSize, fontWeight,
fontStyle, lineHeight, letterSpacing }`.
- `deleteVariable` and `deleteTextStyle` remove one. The nodes that used it keep its last value and
  stop following it.

A node uses them through `create`, `update`, `create_node` and `update_node`:

- `bindings` maps a property to a variable id, for example `{ "fill": "ink", "cornerRadius":
"round" }`. A colour variable drives `fill` and `stroke`; a number variable drives `fontSize`,
  `fontWeight`, `lineHeight`, `letterSpacing`, `opacity`, `cornerRadius`, `strokeWidth`, `blur`,
  `layoutGap` and `layoutPadding`. It replaces all the bindings of the node; `{}` unbinds them.
- `textStyleId` makes a text follow a text style; `null` stops it.

Light and dark are two values of the same colour variables, so a design is never copied to make its
dark version. Give the colours a `darkValue`, then either pass `theme: "dark"` to `get_screenshot`,
`export_svg`, `export_code` or `export_pdf` to draw it without changing the file, or `update` a page
with `{ "theme": "dark" }` to keep it dark. Only bound colours change.

Setting a bound property directly on a node ends its binding, and the value stays. Setting a style
property such as `fontSize` on a text with a text style keeps that property as the node's own: it is
listed in `styleOverrides`, and the text follows the style for the rest. A binding wins over a text
style. A binding to a missing variable, a colour variable on a number property, or a value out of
range for its property is refused, and nothing is saved.

The document stores the resolved value in each node, so `get_node`, screenshots, SVG and PDF show
the final colours and sizes. Undo restores the links as well as the values.

## Copying pages between files

`list_pages` gives the id, name and node count of every page. `copy_pages` takes the file to copy into,
the file to copy from and, optionally, the pages. Every node gets a new id, so the copy never meets what
the file already has, and the variables, text styles and comments the pages use come with them; an
identical variable or style the file already holds is shared. Copy the same pages twice and you get two
copies. A page whose instance, mask or master points at a page that is not copied is refused, and the
answer names it. Check the result by comparing `list_pages` of both files, then `get_screenshot`.
