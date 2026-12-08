<script setup lang="ts">
import { Bold, Italic } from 'lucide-vue-next'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { getSpanFace, type TextSpan } from '@designo/core'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Toggle } from '@/components/ui/toggle'
import { useEditorStore } from '../stores/editor.ts'
import { getTextOverlayLayout } from '../editing/textEditing.ts'
import {
  applySpanStyle,
  getStyleAt,
  remapSpansForEdit,
  splitIntoStyledRuns
} from '../editing/textSpanEditing.ts'
import type { SpanStylePatch } from '../editing/types.ts'
import { createBrowserFontStack } from '../rendering/text/fontFamilyList.ts'
import { getSharedTextRuntime } from '../rendering/text/sharedTextEngine.ts'
import FontPicker from './FontPicker.vue'

const editor = useEditorStore()

const draft = ref('')
const draftSpans = ref<readonly TextSpan[]>([])
const selection = ref({ start: 0, end: 0 })
const textareaWrapper = useTemplateRef<InstanceType<typeof Textarea>>('textarea')
const toolbar = useTemplateRef<HTMLElement>('toolbar')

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
}) => createBrowserFontStack(face.fontFamily, getSharedTextRuntime().library.getRegistry(face))

// The browser's copies of the shaped fonts, so the box looks like the canvas text it stands for.
const fontFamily = computed(() => (node.value ? browserFontStack(node.value) : undefined))

// A textarea draws one style, so a text with spans is drawn by this copy beneath it instead.
const hasSpans = computed(() => draftSpans.value.length > 0)
const previewRuns = computed(() => {
  const current = node.value
  const scale = editor.viewport.scale
  if (!current) return []
  return splitIntoStyledRuns(draft.value, draftSpans.value).map((run) => {
    const face = run.span ? getSpanFace(current, run.span) : current
    const fontSize = (run.span?.fontSize ?? current.fontSize) * scale
    return {
      text: run.text,
      style: {
        fontFamily: browserFontStack(face),
        fontWeight: face.fontWeight,
        fontStyle: face.fontStyle,
        fontSize: `${fontSize}px`,
        lineHeight: `${fontSize * current.lineHeight}px`,
        color: run.span?.fill ?? current.fill ?? '#000000'
      }
    }
  })
})

const field = (): HTMLTextAreaElement | undefined =>
  textareaWrapper.value?.$el as HTMLTextAreaElement | undefined

// A new node starts empty, as it holds only a placeholder; an existing one starts with its text.
watch(
  () => editor.editingText,
  async (session) => {
    if (!session) return
    draft.value = session.isNew ? '' : (node.value?.text ?? '')
    draftSpans.value = session.isNew ? [] : (node.value?.spans ?? [])
    await nextTick()
    field()?.focus()
    field()?.select()
    syncSelection()
  }
)

// Spans follow their characters as the words are typed over.
watch(draft, (next, previous) => {
  draftSpans.value = remapSpansForEdit(draftSpans.value, previous, next)
})

const syncSelection = (): void => {
  const area = field()
  if (area) selection.value = { start: area.selectionStart, end: area.selectionEnd }
}

const hasSelection = computed(() => selection.value.end > selection.value.start)
const currentStyle = computed(() =>
  node.value ? getStyleAt(node.value, draftSpans.value, selection.value.start) : undefined
)

const applyStyle = async (patch: SpanStylePatch): Promise<void> => {
  const { start, end } = selection.value
  if (end <= start) return
  draftSpans.value = applySpanStyle(draftSpans.value, start, end, patch)
  await nextTick()
  field()?.focus()
  field()?.setSelectionRange(start, end)
}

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
  if (target === field() || isInsideControls(target)) return
  commit()
}

// Clicking a button must not take the selection away from the text.
const keepSelection = (event: MouseEvent): void => {
  if (!(event.target instanceof Element && event.target.closest('input'))) event.preventDefault()
}

const readNumber = (event: Event): number => Number((event.target as HTMLInputElement).value)
const readText = (event: Event): string => (event.target as HTMLInputElement).value

const onKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
    event.preventDefault()
    commit()
  }
}

// The toolbar sits just above the text, or at the top of the canvas when there is no room.
const TOOLBAR_HEIGHT = 44
const toolbarTop = computed(() =>
  layout.value ? Math.max(layout.value.top - TOOLBAR_HEIGHT, 4) : 0
)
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
    v-if="node && layout && hasSpans"
    data-testid="text-edit-preview"
    class="pointer-events-none absolute m-0 overflow-hidden p-0"
    :class="layout.isWrapping ? 'break-words whitespace-pre-wrap' : 'whitespace-pre'"
    :style="{
      left: `${layout.left}px`,
      top: `${layout.top}px`,
      width: `${layout.width}px`,
      height: `${layout.height}px`,
      lineHeight: 0,
      letterSpacing: `${layout.letterSpacing}px`,
      textAlign: layout.textAlign,
      opacity: node.opacity,
      transform: `rotate(${layout.rotation}deg)`,
      transformOrigin: `${layout.rotationOriginX}px ${layout.rotationOriginY}px`
    }"
  >
    <span v-for="(run, index) in previewRuns" :key="index" :style="run.style">{{ run.text }}</span>
  </div>
  <Textarea
    v-if="node && layout"
    ref="textarea"
    v-model="draft"
    data-testid="text-edit-overlay"
    spellcheck="false"
    :wrap="layout.isWrapping ? 'soft' : 'off'"
    class="absolute m-0 min-h-0 resize-none overflow-hidden rounded-none border-0 p-0 shadow-none ring-0 focus-visible:ring-0 md:text-base dark:bg-transparent"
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
      lineHeight: `${layout.lineHeight}px`,
      textAlign: layout.textAlign,
      fontFamily,
      color: hasSpans ? 'transparent' : (node.fill ?? '#000000'),
      caretColor: node.fill ?? '#000000',
      opacity: node.opacity,
      transform: `rotate(${layout.rotation}deg)`,
      transformOrigin: `${layout.rotationOriginX}px ${layout.rotationOriginY}px`,
      fieldSizing: 'fixed'
    }"
    @keydown="onKeyDown"
    @keyup="syncSelection"
    @mouseup="syncSelection"
    @select="syncSelection"
    @input="syncSelection"
    @blur="onBlur"
  />
</template>
