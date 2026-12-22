# Stories that drive a real editor

The editor had many unit tests and was still hard to use: almost none mounted a component or sent a
real event. Stories with play functions do, and the first run over every part found faults no unit
test had: undo not restoring what automatic layout moved, controls hidden on touch screens, names a
screen reader could not match to the screen, and grey text too faint to read.

What made the stories less obvious to write:

- A synthetic pointer cannot be captured, so `setPointerCapture` is stubbed, and a viewer that asks
  `hasPointerCapture` needs it answered in the story.
- `userEvent.type` does not treat `contenteditable="plaintext-only"` as editable. The text box
  stories insert with `execCommand`.
- The stores can only be disposed once the components have unmounted. `app.onUnmount` runs too
  early, while the editor is still letting go of its own.
- Undoing a group leaves a sibling's order number one higher with the same stacking, so documents
  are compared by rank among siblings.
- A CI runner is slow enough for a dialog to take over a second to close, so stories wait up to
  five seconds.
