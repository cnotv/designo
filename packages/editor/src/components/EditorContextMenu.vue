<script setup lang="ts">
import { computed } from 'vue'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { copySelectionAs } from '../composables/useCopyAs.ts'
import { getMenuBlockers } from '../editing/menuBlockers.ts'
import { useEditorStore } from '../stores/editor.ts'
import type { EditorStore } from '../stores/types.ts'

const props = defineProps<{ canRename?: boolean }>()
const emit = defineEmits<{ rename: [] }>()
const editor = useEditorStore()

interface MenuEntry {
  label: string
  shortcut: string
  run: (editor: EditorStore) => void
  destructive?: boolean
  /** Why the entry cannot be used right now, shown where its shortcut would be. */
  reason?: (editor: EditorStore) => string | undefined
}

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const commandKey = isMac ? '⌘' : 'Ctrl+'
const shiftKey = isMac ? '⇧' : 'Shift+'
const altKey = isMac ? '⌥' : 'Alt+'

const MENU_SECTIONS: readonly (readonly MenuEntry[])[] = [
  [
    {
      label: 'Duplicate',
      shortcut: `${commandKey}D`,
      run: (target) => target.duplicateSelection()
    },
    { label: 'Copy', shortcut: `${commandKey}C`, run: (target) => target.copySelection() },
    { label: 'Cut', shortcut: `${commandKey}X`, run: (target) => target.cutSelection() },
    {
      label: 'Paste',
      shortcut: `${commandKey}V`,
      run: (target) => target.paste(),
      reason: (target) => (target.canPaste ? undefined : 'Nothing copied')
    },
    {
      label: 'Copy style',
      shortcut: `${commandKey}${altKey}C`,
      run: (target) => target.copyStyle()
    },
    {
      label: 'Paste style',
      shortcut: `${commandKey}${altKey}V`,
      run: (target) => target.pasteStyle(),
      reason: (target) => (target.canPasteStyle ? undefined : 'No style copied')
    }
  ],
  [
    { label: 'Copy as CSS', shortcut: '', run: (target) => void copySelectionAs(target, 'css') },
    { label: 'Copy as Vue', shortcut: '', run: (target) => void copySelectionAs(target, 'vue') },
    { label: 'Copy as SVG', shortcut: '', run: (target) => void copySelectionAs(target, 'svg') }
  ],
  [
    {
      label: 'Flip horizontal',
      shortcut: `${shiftKey}H`,
      run: (target) => target.flipSelection('horizontal')
    },
    {
      label: 'Flip vertical',
      shortcut: `${shiftKey}V`,
      run: (target) => target.flipSelection('vertical')
    }
  ],
  [
    {
      label: 'Select next layer',
      shortcut: 'Tab',
      run: (target) => target.selectSteppedLayer('next')
    },
    {
      label: 'Select previous layer',
      shortcut: `${shiftKey}Tab`,
      run: (target) => target.selectSteppedLayer('previous')
    },
    {
      label: 'Select parent',
      shortcut: '',
      run: (target) => target.selectParentLayer(),
      reason: (target) => (target.canSelectParentLayer() ? undefined : 'On the page')
    }
  ],
  [
    { label: 'Isolate', shortcut: '', run: (target) => target.isolateSelection() },
    { label: 'Copy link to layer', shortcut: '', run: (target) => void target.copyLayerLink() }
  ],
  [
    {
      label: 'Add auto layout',
      shortcut: `${shiftKey}A`,
      run: (target) => target.addAutoLayout()
    }
  ],
  [
    { label: 'Group', shortcut: `${commandKey}G`, run: (target) => target.groupSelection() },
    {
      label: 'Ungroup',
      shortcut: `${shiftKey}${commandKey}G`,
      run: (target) => target.ungroupSelection()
    }
  ],
  [
    { label: 'Use as mask', shortcut: '', run: (target) => target.useSelectionAsMask() },
    { label: 'Release mask', shortcut: '', run: (target) => target.releaseMask() }
  ],
  [
    { label: 'Union', shortcut: '', run: (target) => target.combineSelection('union') },
    { label: 'Subtract', shortcut: '', run: (target) => target.combineSelection('subtract') },
    { label: 'Intersect', shortcut: '', run: (target) => target.combineSelection('intersect') },
    { label: 'Exclude', shortcut: '', run: (target) => target.combineSelection('exclude') }
  ],
  [
    {
      label: 'Create component',
      shortcut: '',
      run: (target) => target.makeComponent(),
      reason: (target) => target.componentBlocker
    },
    {
      label: 'Remove component',
      shortcut: '',
      run: (target) => target.removeComponent(),
      reason: (target) => (target.canRemoveComponent ? undefined : 'Not a component')
    },
    {
      label: 'Repeat',
      shortcut: '',
      run: (target) => target.repeatSelection(),
      reason: (target) => target.repeatBlocker
    },
    { label: 'New instance', shortcut: '', run: (target) => target.createInstance() },
    { label: 'Go to component', shortcut: '', run: (target) => target.goToComponent() },
    { label: 'Reset overrides', shortcut: '', run: (target) => target.resetOverrides() },
    { label: 'Detach instance', shortcut: '', run: (target) => target.detachInstance() }
  ],
  [
    {
      label: 'Bring forward',
      shortcut: `${commandKey}]`,
      run: (target) => target.reorderSelection('forward')
    },
    {
      label: 'Send backward',
      shortcut: `${commandKey}[`,
      run: (target) => target.reorderSelection('backward')
    },
    {
      label: 'Bring to front',
      shortcut: `${shiftKey}${commandKey}]`,
      run: (target) => target.reorderSelection('front')
    },
    {
      label: 'Send to back',
      shortcut: `${shiftKey}${commandKey}[`,
      run: (target) => target.reorderSelection('back')
    }
  ],
  [
    {
      label: 'Delete',
      shortcut: '⌫',
      run: (target) => target.deleteSelection(),
      destructive: true
    }
  ]
]

const hasSelection = computed(() => editor.selection.length > 0)

// With nothing selected only Paste can run, and the rest keep their shortcuts in view.
const needsSelection = (entry: MenuEntry): boolean => !hasSelection.value && entry.label !== 'Paste'

const blockers = computed(() =>
  editor.document && hasSelection.value ? getMenuBlockers(editor.document, editor.selection) : {}
)

const blockerOf = (entry: MenuEntry): string | undefined =>
  needsSelection(entry) ? undefined : (entry.reason?.(editor) ?? blockers.value[entry.label])

const isDisabled = (entry: MenuEntry): boolean =>
  needsSelection(entry) || blockerOf(entry) !== undefined
</script>

<template>
  <ContextMenu>
    <ContextMenuTrigger as-child>
      <slot />
    </ContextMenuTrigger>
    <ContextMenuContent class="w-72" @close-auto-focus.prevent>
      <template v-if="props.canRename">
        <ContextMenuItem :disabled="editor.selection.length !== 1" @select="emit('rename')">
          Rename
          <ContextMenuShortcut class="tracking-normal whitespace-nowrap">{{
            editor.selection.length === 1 ? 'Double-click' : 'Pick one layer'
          }}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
      </template>
      <template v-for="(section, index) in MENU_SECTIONS" :key="index">
        <ContextMenuSeparator v-if="index > 0" />
        <ContextMenuItem
          v-for="entry in section"
          :key="entry.label"
          :variant="entry.destructive ? 'destructive' : 'default'"
          :disabled="isDisabled(entry)"
          @select="entry.run(editor)"
        >
          {{ entry.label }}
          <!-- A reason is words, not keys, so it keeps their spacing and stays on one line. -->
          <ContextMenuShortcut :class="blockerOf(entry) && 'tracking-normal whitespace-nowrap'">{{
            blockerOf(entry) ?? entry.shortcut
          }}</ContextMenuShortcut>
        </ContextMenuItem>
      </template>
    </ContextMenuContent>
  </ContextMenu>
</template>
