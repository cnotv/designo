# Why an auto width text started at the wrong size

Findings from #106.

- **A box was measured only when someone edited the text.** The editor's measurer runs inside
  `createPropertyOperations`, so a text made by an operation batch (the palette sample, an agent
  edit) or loaded from a file kept the box it was created with. That box came from a character
  count estimate, or from a layout made before its fonts were available.
- **Fonts arrive after the first frame.** The shaped layout does not exist until the font loads,
  so the first measure of any text can only be an estimate. Nothing asked again when the font
  arrived, so the estimate stayed.
- **The fix measures again, and never writes an estimate.** `useTextBoxFitting` runs
  `findStaleTextBoxes` when a file loads, when the document changes and on every text engine
  notification. A text whose layout is still `undefined` is skipped, so the saved box only ever
  holds a shaped size. The correction is applied without a history step, because undoing it
  would bring the wrong box back.
- **The MCP server had the same gap.** Its refit list omitted `fontWeight`, `fontStyle` and
  `letterSpacing`, so changing one of them left the old width.
- **Inter at 14px is narrower than it looks.** `#2d6a4f` shapes to 57 by 17. At low zoom the
  eight selection handles cover most of a box that small, which can read as a box that does not
  fit when it does.

## The refit that never ended

Findings from #232. Opening the artboards sample froze the tab on every view, with no error in the
console, because two rules that are each correct fought over the same box.

```mermaid
flowchart LR
  A[Instance text with its own words] --> B[Editor measures it and writes its width]
  B --> C[Instance sync mirrors the component's width back]
  C --> D[The document changed, so the editor measures again]
  D --> B
```

- **A text box never counts as an override.** The box of an auto width text follows its words, so
  a width or height written to an instance's text is not recorded as one of its own properties.
- **Sync mirrors every property that is not an override.** So the component's box came back on the
  next operation, and the refit runs on every change of the document. The two never agree when
  the instance's words differ from the component's, as with a card whose title reads "Build"
  where the component says "Card title".
- **Nothing caught it before.** No bundled sample had an auto width text with overridden words
  inside an instance. Tests in Node do not run the editor's refit, so every test passed, and the
  freeze showed only in a browser.
- **The model:** an auto width text inside an instance that keeps any override of its own also
  keeps its own box, and the editor's measure is what sets it. One without overrides still takes
  the component's box, which is its size anyway.
- **To reproduce such a loop without a browser,** run the refit and apply its operations
  repeatedly on the document. A loop that is settled returns no operations within a pass or two.
