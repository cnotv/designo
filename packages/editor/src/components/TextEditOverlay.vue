<script setup lang="ts">
import { Bold, Italic } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { getSpanFace, type TextSpan } from '@designo/core'
import { Input } from '@/components/ui/input'
import { Toggle } from '@/components/ui/toggle'
import { useEditorStore } from '../stores/editor.ts'
import { getTextOverlayLayout } from '../editing/textEditing.ts'
import {
  applySpanStyle,
  getStyleAt,
  remapSpansForEdit,
  splitIntoStyledRuns
} from '../editing/textSpanEditing.ts'
import {
  placeSelection,
  readSelection,
  type SelectionOffsets
} from '../editing/editableSelection.ts'
import { insertPastedText, readPastedText } from '../editing/pastedText.ts'
import type { PastedNode, SpanStylePatch } from '../editing/types.ts'
import { createBrowserFontStack } from '../rendering/text/fontFamilyList.ts'
import { getSharedTextRuntime } from '../rendering/text/sharedTextEngine.ts'
import FontPicker from './FontPicker.vue'

const editor = useEditorStore()

const draft = ref('')
const draftSpans = ref<readonly TextSpan[]>([])
const selection = ref<SelectionOffsets>({ start: 0, end: 0 })
const editable = useTemplateRef<HTMLElement>('editable')
const toolbar = useTemplateRef<HTMLElement>('toolbar')
const isComposing = ref(false)

const node = computed(() => {
  const session = editor.editingText
  return session ? editor.document?.nodes[session.nodeId] : undefined
})

const layout = computed(() =>
  node.value
    ? getTextOverlayLayout(
        node.value,
        editor.viewport,
        draft.value,
        draftSpans.value,
        editor.measureTextBox
      )
    : undefined
)

const browserFontStack = (face: {
  fontFamily: string
  fontWeight: number
  fontStyle: 'normal' | 'italic'
}): string =>
  createBrowserFontStack(face.fontFamily, getSharedTextRuntime().library.getRegistry(face))

// The text is drawn by the editable element itself, run by run, so the caret and the clicks follow
// the same glyphs the eye sees. Each run carries its own size and line height as the canvas lays
// them out.
const paint = (): void => {
  const element = editable.value
  const current = node.value
  if (!element || !current) return
  const scale = editor.viewport.scale
  const runs = splitIntoStyledRuns(draft.value, draftSpans.value).map((run) => {
    const face = run.span ? getSpanFace(current, run.span) : current
    const fontSize = (run.span?.fontSize ?? current.fontSize) * scale
    const span = document.createElement('span')
    span.textContent = run.text
    Object.assign(span.style, {
      fontFamily: browserFontStack(face),
      fontWeight: String(face.fontWeight),
      fontStyle: face.fontStyle,
      fontSize: `${fontSize}px`,
      lineHeight: `${fontSize * current.lineHeight}px`,
      color: run.span?.fill ?? current.fill ?? '#000000'
    })
    return span
  })
  // A last line break shows as a line only when something follows it.
  const trailer = draft.value.endsWith('\n') ? [document.createElement('br')] : []
  element.replaceChildren(...runs, ...trailer)
}

const repaintKeepingSelection = (): void => {
  const element = editable.value
  if (!element) return
  const kept = readSelection(element) ?? selection.value
  paint()
  placeSelection(element, kept)
}

// A new node starts empty, as it holds only a placeholder; an existing one starts with its text.
watch(
  () => editor.editingText,
  async (session) => {
    if (!session) return
    draft.value = session.isNew ? '' : (node.value?.text ?? '')
    draftSpans.value = session.isNew ? [] : (node.value?.spans ?? [])
    await nextTick()
    paint()
    const element = editable.value
    if (!element) return
    element.focus()
    placeSelection(element, { start: 0, end: draft.value.length })
    syncSelection()
  },
  { immediate: true, flush: 'post' }
)

const onInput = (): void => {
  const element = editable.value
  if (!element || isComposing.value) return
  const next = element.textContent ?? ''
  // Spans follow their characters as the words are typed over.
  draftSpans.value = remapSpansForEdit(draftSpans.value, draft.value, next)
  draft.value = next
  repaintKeepingSelection()
  syncSelection()
}

const toPastedNode = (domNode: Node): PastedNode =>
  domNode instanceof HTMLElement
    ? {
        kind: 'element',
        tag: domNode.tagName.toLowerCase(),
        style: Object.fromEntries(
          [...domNode.style].map((property) => [property, domNode.style.getPropertyValue(property)])
        ),
        children: [...domNode.childNodes].map(toPastedNode)
      }
    : { kind: 'text', text: domNode.textContent ?? '' }

// The box takes plain text only, so formatted text is read from the clipboard's HTML and its
// words keep their weight, style, colour, size and family as spans.
const onPaste = async (event: ClipboardEvent): Promise<void> => {
  const html = event.clipboardData?.getData('text/html')
  const current = node.value
  if (!html || !current) return
  event.preventDefault()
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  const pasted = readPastedText([...parsed.body.childNodes].map(toPastedNode), current)
  const range = { ...readLiveSelection() }
  const result = insertPastedText(draft.value, draftSpans.value, range, pasted)
  draft.value = result.text
  draftSpans.value = result.spans
  await nextTick()
  paint()
  if (editable.value) placeSelection(editable.value, { start: result.caret, end: result.caret })
  syncSelection()
}

const onCompositionEnd = (): void => {
  isComposing.value = false
  onInput()
}

const syncSelection = (): void => {
  const element = editable.value
  const read = element ? readSelection(element) : undefined
  if (read) selection.value = read
}

onMounted(() => document.addEventListener('selectionchange', syncSelection))
onBeforeUnmount(() => document.removeEventListener('selectionchange', syncSelection))

const hasSelection = computed(() => selection.value.end > selection.value.start)
const currentStyle = computed(() =>
  node.value ? getStyleAt(node.value, draftSpans.value, selection.value.start) : undefined
)

// The cached selection follows the browser's selectionchange event, which can arrive after a
// shortcut's keydown, so an action reads the selection from the element itself.
const readLiveSelection = (): SelectionOffsets => {
  const element = editable.value
  return (element ? readSelection(element) : undefined) ?? selection.value
}

const applyStyle = async (patch: SpanStylePatch): Promise<void> => {
  const kept = { ...readLiveSelection() }
  if (kept.end <= kept.start) return
  draftSpans.value = applySpanStyle(draftSpans.value, kept.start, kept.end, patch)
  await nextTick()
  paint()
  editable.value?.focus()
  if (editable.value) placeSelection(editable.value, kept)
}

const getLiveStyle = () =>
  node.value ? getStyleAt(node.value, draftSpans.value, readLiveSelection().start) : undefined

const toggleBold = (): Promise<void> =>
  applyStyle({ fontWeight: (getLiveStyle()?.fontWeight ?? 400) >= 600 ? 400 : 700 })

const toggleItalic = (): Promise<void> =>
  applyStyle({ fontStyle: getLiveStyle()?.fontStyle === 'italic' ? 'normal' : 'italic' })

const commit = (): void => editor.commitTextEdit(draft.value, draftSpans.value)

// Focus moving to the toolbar, or to a menu it opens, keeps the edit going.
const isInsideControls = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  (toolbar.value?.contains(target) === true ||
    target.closest('[data-reka-popper-content-wrapper], [role="listbox"]') !== null)

const onBlur = (event: FocusEvent): void => {
  if (!isInsideControls(event.relatedTarget)) commit()
}

const onToolbarFocusOut = (event: FocusEvent): void => {
  const target = event.relatedTarget
  if (target === editable.value || isInsideControls(target)) return
  commit()
}

// Clicking a button must not take the selection away from the text.
const keepSelection = (event: MouseEvent): void => {
  if (!(event.target instanceof Element && event.target.closest('input'))) event.preventDefault()
}

const readNumber = (event: Event): number => Number((event.target as HTMLInputElement).value)
const readText = (event: Event): string => (event.target as HTMLInputElement).value

// The usual shortcuts of a text editor act on the selection.
const FORMAT_SHORTCUTS: Record<string, () => Promise<void>> = {
  b: toggleBold,
  i: toggleItalic
}

const onKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
    event.preventDefault()
    commit()
    return
  }
  const shortcut =
    event.metaKey || event.ctrlKey ? FORMAT_SHORTCUTS[event.key.toLowerCase()] : undefined
  if (!shortcut) return
  event.preventDefault()
  void shortcut()
}

// The toolbar sits just above the text, or at the top of the canvas when there is no room.
const TOOLBAR_HEIGHT = 44
const toolbarTop = computed(() =>
  layout.value ? Math.max(layout.value.top - TOOLBAR_HEIGHT, 4) : 0
)
const hasSpans = computed(() => draftSpans.value.length > 0)
</script>

<template>
  <div
    v-if="node && layout && currentStyle"
    ref="toolbar"
    data-testid="text-span-toolbar"
    class="bg-popover text-popover-foreground absolute z-10 flex items-center gap-1 rounded-md border p-1 shadow-md"
    :style="{ left: `${layout.left}px`, top: `${toolbarTop}px` }"
    @mousedown="keepSelection"
    @focusout="onToolbarFocusOut"
  >
    <FontPicker
      id="span-font-family"
      class="w-36"
      :font-family="currentStyle.fontFamily"
      @pick="applyStyle({ fontFamily: $event })"
    />
    <Input
      type="number"
      min="1"
      aria-label="Font size of the selection"
      title="Select some text, then change its size alone"
      :disabled="!hasSelection"
      :model-value="currentStyle.fontSize"
      class="h-7 w-16 text-xs tabular-nums"
      @change="readNumber($event) > 0 && applyStyle({ fontSize: readNumber($event) })"
    />
    <Toggle
      size="sm"
      aria-label="Bold selection"
      title="Bold"
      :disabled="!hasSelection"
      :model-value="currentStyle.fontWeight >= 600"
      @update:model-value="applyStyle({ fontWeight: $event ? 700 : 400 })"
    >
      <Bold />
    </Toggle>
    <Toggle
      size="sm"
      aria-label="Italic selection"
      title="Italic"
      :disabled="!hasSelection"
      :model-value="currentStyle.fontStyle === 'italic'"
      @update:model-value="applyStyle({ fontStyle: $event ? 'italic' : 'normal' })"
    >
      <Italic />
    </Toggle>
    <Input
      type="color"
      aria-label="Colour of the selection"
      title="Select some text, then change its colour alone"
      :disabled="!hasSelection"
      :model-value="currentStyle.fill.slice(0, 7)"
      class="h-7 w-9 shrink-0 p-0.5"
      @change="applyStyle({ fill: readText($event) })"
    />
  </div>
  <div
    v-if="node && layout"
    ref="editable"
    data-testid="text-edit-overlay"
    contenteditable="plaintext-only"
    spellcheck="false"
    role="textbox"
    aria-multiline="true"
    aria-label="Text"
    class="absolute m-0 p-0 outline-none"
    :class="layout.isWrapping ? 'break-words whitespace-pre-wrap' : 'whitespace-pre'"
    :style="{
      left: `${layout.left}px`,
      top: `${layout.top}px`,
      width: `${layout.width}px`,
      height: `${layout.height}px`,
      fontSize: `${layout.fontSize}px`,
      fontWeight: layout.fontWeight,
      fontStyle: layout.fontStyle,
      letterSpacing: `${layout.letterSpacing}px`,
      // Runs carry their own line height once the text has spans.
      lineHeight: hasSpans ? 0 : `${layout.lineHeight}px`,
      textAlign: layout.textAlign,
      fontFamily: browserFontStack(node),
      color: node.fill ?? '#000000',
      caretColor: node.fill ?? '#000000',
      opacity: node.opacity,
      transform: `rotate(${layout.rotation}deg)`,
      transformOrigin: `${layout.rotationOriginX}px ${layout.rotationOriginY}px`
    }"
    @keydown="onKeyDown"
    @input="onInput"
    @paste="onPaste"
    @compositionstart="isComposing = true"
    @compositionend="onCompositionEnd"
    @blur="onBlur"
  />
</template>
