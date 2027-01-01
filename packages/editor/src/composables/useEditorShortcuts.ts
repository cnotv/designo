import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import type { LayerOrderMode, Tool } from '../editing/types.ts'
import { opacityForKey } from '../editing/opacityKeys.ts'
import type { EditorStore } from '../stores/types.ts'
import { getPageSteps } from '../editing/pageStep.ts'
import { usePresent } from './usePresent.ts'
import { usePastedPicture } from './usePastedPicture.ts'

const PERCENT = 100
const NUDGE_DISTANCE = 1
const LARGE_NUDGE_DISTANCE = 10

const TOOL_BY_KEY: Record<string, Tool> = {
  v: 'select',
  h: 'hand',
  f: 'frame',
  r: 'rectangle',
  o: 'ellipse',
  l: 'line',
  p: 'pen',
  y: 'polygon',
  t: 'text'
}

const ARROW_DIRECTIONS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

// Typing in a panel field must not move or delete layers.
const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

// A dialog or menu owns its keys: the editor handling Escape first would stop it closing,
// and a letter typed there must not switch tools.
const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [role="menu"]'

const isInsideOverlay = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(OVERLAY_SELECTOR) !== null

const LAYER_ORDER_BY_CODE: Record<string, [LayerOrderMode, LayerOrderMode]> = {
  BracketRight: ['forward', 'front'],
  BracketLeft: ['backward', 'back']
}

const handleArrangeKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const modes = LAYER_ORDER_BY_CODE[event.code]
  if (modes) {
    editor.reorderSelection(modes[event.shiftKey ? 1 : 0])
    return true
  }
  if (event.key.toLowerCase() !== 'g') return false
  if (event.shiftKey) editor.ungroupSelection()
  else editor.groupSelection()
  return true
}

const COMMAND_ACTIONS: Record<string, (editor: EditorStore) => void> = {
  d: (editor) => editor.duplicateSelection(),
  c: (editor) => editor.copySelection(),
  x: (editor) => editor.cutSelection()
}

// Alt turns Copy and Paste into Copy style and Paste style.
const handleStyleKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const key = event.key.toLowerCase()
  if (!event.altKey || (key !== 'c' && key !== 'v')) return false
  if (key === 'c') editor.copyStyle()
  else editor.pasteStyle()
  return true
}

// Escape leaves a panel field, so the next shortcut reaches the canvas.
const leaveFieldOnEscape = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' && event.target instanceof HTMLElement) event.target.blur()
}

const isPasteKey = (event: KeyboardEvent): boolean =>
  (event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  !event.shiftKey &&
  event.key.toLowerCase() === 'v'

const handleCommandKey = (
  editor: EditorStore,
  event: KeyboardEvent,
  exportSelection: () => void
): boolean => {
  const key = event.key.toLowerCase()
  if (key === 'e' && event.shiftKey) {
    exportSelection()
    return true
  }
  const action = COMMAND_ACTIONS[key]
  if (action && !event.shiftKey) {
    action(editor)
    return true
  }
  if (handleArrangeKey(editor, event)) return true
  if (key === 'z') {
    if (event.shiftKey) editor.redo()
    else editor.undo()
    return true
  }
  if (key === 'y') {
    editor.redo()
    return true
  }
  if (key === 'a') {
    editor.selectAll()
    return true
  }
  return false
}

const handleArrowKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const direction = ARROW_DIRECTIONS[event.key]
  if (!direction) return false
  const distance = event.shiftKey ? LARGE_NUDGE_DISTANCE : NUDGE_DISTANCE
  editor.nudgeSelection(direction[0] * distance, direction[1] * distance)
  return true
}

// A path in progress takes Enter to finish and Escape to leave, keeping what is drawn.
const handlePathKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  if (!editor.pathDraft) return false
  if (event.key === 'Enter') editor.finishPathDraft()
  else if (event.key === 'Escape') editor.finishPathDraft(false)
  else return false
  return true
}

// In path edit mode Delete removes the picked anchor and Escape leaves the edit, keeping the path
// selected.
const handlePathEditKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  if (!editor.pathEdit) return false
  if (event.key === 'Delete' || event.key === 'Backspace') editor.removePathAnchor()
  else if (event.key === 'Escape' || event.key === 'Enter') editor.stopPathEdit()
  else return false
  return true
}

// Enter edits what is selected: the words of a text, or the anchors of a path.
const handleEnterKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const [selectedId] = editor.selection
  const selected = selectedId ? editor.document?.nodes[selectedId] : undefined
  if (event.key !== 'Enter' || editor.selection.length !== 1) return false
  if (selected?.type === 'text') editor.startTextEdit(selected.id, false)
  else if (selected?.type === 'path') editor.startPathEdit(selected.id)
  else return false
  return true
}

const handleEditKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  if (handleEnterKey(editor, event)) return true
  if (event.key === 'Delete' || event.key === 'Backspace') {
    editor.deleteSelection()
    return true
  }
  if (event.key !== 'Escape') return false
  if (editor.isolatedId !== undefined) {
    editor.exitIsolation()
    return true
  }
  editor.select([])
  editor.setTool('select')
  return true
}

const handleZoomKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  if (!event.shiftKey) return false
  if (event.code === 'Digit1') editor.zoomToFit()
  else if (event.code === 'Digit0') editor.zoomTo(1)
  else if (event.code === 'Digit2') editor.zoomToSelection()
  else return false
  return true
}

// Shift H and Shift V mirror the selection; Shift keeps them apart from the Hand tool's H.
const handleFlipKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const key = event.key.toLowerCase()
  if (!event.shiftKey || event.altKey || (key !== 'h' && key !== 'v')) return false
  editor.flipSelection(key === 'h' ? 'horizontal' : 'vertical')
  return true
}

// Shift A wraps the selection in an auto layout frame; Shift keeps it apart from the other keys.
const handleAutoLayoutKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  if (!event.shiftKey || event.altKey || event.key.toLowerCase() !== 'a') return false
  editor.addAutoLayout()
  return true
}

const handleToolKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const tool = TOOL_BY_KEY[event.key.toLowerCase()]
  if (!tool || event.shiftKey) return false
  editor.setTool(tool)
  return true
}

// A number key sets the opacity of the selection; with nothing selected it does nothing.
const handleOpacityKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const opacity = opacityForKey(event.key)
  if (opacity === undefined || event.shiftKey || event.altKey || editor.selection.length === 0)
    return false
  editor.setSelectionOpacity(opacity * PERCENT)
  return true
}

// Tab steps through the layers only from the canvas or the page itself, so it still moves focus
// between buttons and fields for someone using the keyboard to reach them.
const handleTabKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const target = event.target
  const onCanvas =
    target === document.body ||
    (target instanceof Element && target.closest('[data-testid="design-canvas"]') !== null)
  if (event.key !== 'Tab' || event.altKey || !onCanvas) return false
  editor.selectSteppedLayer(event.shiftKey ? 'previous' : 'next')
  return true
}

// Page Up and Page Down step through the pages, as the pager's arrows do; a presentation has its own.
const handlePageKey = (editor: EditorStore, event: KeyboardEvent): boolean => {
  const isUp = event.key === 'PageUp'
  if ((!isUp && event.key !== 'PageDown') || usePresent().isPresenting.value) return false
  const pageIds = editor.pages.filter((page) => !page.isComponentPage).map((page) => page.id)
  const steps = getPageSteps(pageIds, editor.activePageId, editor.isAllPages)
  const target = isUp ? steps.previousId : steps.nextId
  if (target) editor.showPage(target)
  return true
}

const PLAIN_KEY_HANDLERS = [
  handlePageKey,
  handleTabKey,
  handlePathKey,
  handlePathEditKey,
  handleArrowKey,
  handleEditKey,
  handleZoomKey,
  handleFlipKey,
  handleAutoLayoutKey,
  handleToolKey,
  handleOpacityKey
]

const handlePlainKey = (editor: EditorStore, event: KeyboardEvent): boolean =>
  PLAIN_KEY_HANDLERS.some((handler) => handler(editor, event))

/**
 * Wires the editor's keyboard shortcuts to the window: tools, undo and redo, delete, nudge,
 * select all, zoom, export, and space to pan.
 * @param editor - The editor state.
 * @param spaceHeld - Set while the space bar is down, which turns a drag into a pan.
 * @param exportSelection - Exports with the last-used settings.
 */
export const useEditorShortcuts = (
  editor: EditorStore,
  spaceHeld: Ref<boolean>,
  exportSelection: () => void
): void => {
  const { pasteKeyPressed } = usePastedPicture(editor, (target) => isInsideOverlay(target))
  const onKeyDown = (event: KeyboardEvent): void => {
    if (isTypingTarget(event.target)) {
      leaveFieldOnEscape(event)
      return
    }
    if (isInsideOverlay(event.target)) return
    if (event.code === 'Space') {
      spaceHeld.value = true
      event.preventDefault()
      return
    }
    const commandHeld = event.metaKey || event.ctrlKey
    // Paste is left to the browser, whose paste event says whether the clipboard holds a picture.
    if (isPasteKey(event)) {
      pasteKeyPressed()
      return
    }
    const handled = commandHeld
      ? handleStyleKey(editor, event) || handleCommandKey(editor, event, exportSelection)
      : handlePlainKey(editor, event)
    if (handled) event.preventDefault()
  }

  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'Space') spaceHeld.value = false
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
  })
}
