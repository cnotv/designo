# Pictures missing from the editor's exports

Issue 228: why the editor exported grey boxes where pictures should be, and why nothing caught it.

## The symptom

A CV exported to PDF from the editor showed a grey rounded box for the photo and a grey square for
each company logo. The canvas drew the pictures, and the same file exported through the MCP server
drew them too.

## Why it was silent

The exporters never load a picture themselves. `@designo/exporter` is pure, so it cannot read the
asset store or fetch a URL. The caller hands it two lookups: `getImageHref` for the SVG writer and
`getImageBytes` for the PDF writer. Both are optional, and an image node whose lookup is missing or
returns nothing draws as its fill. That fallback is right for one picture that failed to load,
because the export should not fail for it. It also makes a caller that passes no lookups at all
look like a working export with placeholder art.

| Caller             | Passed the lookups  | Result           |
| ------------------ | ------------------- | ---------------- |
| MCP `export_svg`   | Yes, from the store | Pictures drawn   |
| MCP `export_pdf`   | Yes, from the store | Pictures drawn   |
| Editor SVG and PNG | No                  | Fill, every time |
| Editor PDF         | No                  | Fill, every time |

The editor guide already said that SVG and PDF exports include pictures. It was true of the
exporter and of the MCP server, so nobody re-checked the editor.

## Where the pictures come from

```mermaid
flowchart LR
  store[("assets/ in the data directory")] --> mcp[MCP server]
  store --> api["/api/files/assets"] --> editor[Editor export]
  tab[Pictures kept in the tab, static demo] --> editor
  mcp --> lookups[toImageLookups]
  editor --> lookups
  lookups --> svg[SVG writer]
  lookups --> pdf[PDF writer]
```

The two callers load pictures from different places, so the loading stays with each caller. Turning
loaded pictures into the two lookups is the same in both, so `toImageLookups` moved into the
exporter and both use it. A caller that forgets it now has an obvious place to look.

## Base64 in the browser

The MCP server built its data URIs with Node's `Buffer`, which a browser does not have. `btoa`
exists in both, but it takes a string of byte characters. Building that string by spreading a whole
picture into `String.fromCharCode` overflows the engine's argument limit for a picture of a few
hundred kilobytes. The encoder works in fixed chunks of 32 KiB, and a test checks a picture larger
than one chunk against Node's own encoding.

## What to check next time

An optional lookup with a quiet fallback is only as good as its callers. When an export draws a
placeholder, first check whether the caller passed the lookup at all, before checking the picture.
