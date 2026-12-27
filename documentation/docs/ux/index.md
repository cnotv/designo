# UX improvements

Every change here made the editor easier to understand or quicker to use, and each shipped as its
own pull request. This section is the record: what changed, why, and where to read more.

## How each change was made

1. **An analysis of the editor** found what a new person trips over: tools in no order, lists
   fighting for height, controls that go quiet without saying why.
2. **A design in Designo itself.** The "Designo UX analysis" file holds one page per idea, with the
   current screen beside the proposal, so a change is seen before it is built.
3. **One issue, one branch, one pull request.** Each carries a story that acts out the change, a
   screenshot and a GIF, a phone check at 390 px in light and dark, and an update to the
   [editor guide](../guides/editor.md).

## The rules the changes follow

- **Nothing appears only on hover.** A touch screen never hovers, so a reason, a menu or an action
  sits behind a visible button or a tap.
- **Explanations go in a tooltip,** behind an icon or the control itself, not as paragraphs.
- **Every control is at least 32 px on a touch screen.**
- **A destructive step is undoable in place:** a toast with Restore, and a History list.
- **Existing components only.** Every control comes from the shadcn-vue library already in use.

## Pages

- [First round](./first-round.md): six changes that reorganised the editor.
- [The twenty improvements](./twenty-improvements.md): small changes, each with its reason.
