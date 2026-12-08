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
import { useEditorStore } from '../stores/editor.ts'
import type { EditorStore } from '../stores/types.ts'

const editor = useEditorStore()

interface MenuEntry {
  label: string
  shortcut: string
  run: (editor: EditorStore) => void
  destructive?: boolean
  /** Why the entry cannot be used right now, shown where its shortcut would be. */
  reason?: (editor: EditorStore) => string | undefined
  unavailable?: (editor: EditorStore) => boolean
}

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const commandKey = isMac ? '⌘' : 'Ctrl+'
const shiftKey = isMac ? '⇧' : 'Shift+'

const MENU_SECTIONS: readonly (readonly MenuEntry[])[] = [
  [
    {
      label: 'Duplicate',
      shortcut: `${commandKey}D`,
      run: (target) => target.duplicateSelection()
    },
    { label: 'Copy', shortcut: `${commandKey}C`, run: (target) => target.copySelection() },
    { label: 'Cut', shortcut: `${commandKey}X`, run: (target) => target.cutSelection() },
    { label: 'Paste', shortcut: `${commandKey}V`, run: (target) => target.paste() }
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
      unavailable: (target) => !target.canRemoveComponent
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

const isDisabled = (entry: MenuEntry): boolean =>
  (!hasSelection.value && entry.label !== 'Paste') ||
  entry.reason?.(editor) !== undefined ||
  entry.unavailable?.(editor) === true
</script>

<template>
  <ContextMenu>
    <ContextMenuTrigger as-child>
      <slot />
    </ContextMenuTrigger>
    <ContextMenuContent class="w-64">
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
          <ContextMenuShortcut>{{ entry.reason?.(editor) ?? entry.shortcut }}</ContextMenuShortcut>
        </ContextMenuItem>
      </template>
    </ContextMenuContent>
  </ContextMenu>
</template>
