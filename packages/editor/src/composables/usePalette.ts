import { computed, ref } from 'vue'
import { shortcutGroups } from '../editing/shortcutGroups.ts'
import type { PaletteEntry, Tool } from '../editing/types.ts'
import type { EditorStore } from '../stores/types.ts'
import { useGrid } from './useGrid.ts'
import { useMeasureGaps } from './useMeasureGaps.ts'
import { useOutlineView } from './useOutlineView.ts'
import { usePresent } from './usePresent.ts'
import { useRulerGuides } from './useRulerGuides.ts'

// Module level so the toolbar button, the shortcut and the dialog share it.
const isOpen = ref(false)

const TOOLS: readonly { label: string; tool: Tool }[] = [
  { label: 'Move', tool: 'select' },
  { label: 'Hand', tool: 'hand' },
  { label: 'Frame', tool: 'frame' },
  { label: 'Rectangle', tool: 'rectangle' },
  { label: 'Ellipse', tool: 'ellipse' },
  { label: 'Line', tool: 'line' },
  { label: 'Text', tool: 'text' }
]

const keysOf = (label: string): string | undefined =>
  shortcutGroups(/Mac|iPhone|iPad/.test(navigator.platform))
    .flatMap((group) => group.entries)
    .find((shortcut) => shortcut.label === label)?.keys

const action = (label: string, run: () => void): PaletteEntry => ({
  id: `action:${label}`,
  label,
  group: 'Actions',
  shortcut: keysOf(label),
  run
})

/**
 * What the search palette can do for the open file: actions with the shortcut that does them, the
 * pages to show and the layers to select.
 * @param editor - The editor state.
 * @returns Whether the palette is open, how to open and close it, and its entries.
 */
export const usePalette = (editor: EditorStore) => {
  const grid = useGrid()
  const outlineView = useOutlineView()
  const { alwaysMeasuring } = useMeasureGaps()
  const { startPresenting } = usePresent()
  const { rulersVisible } = useRulerGuides(editor)

  const actions = (): PaletteEntry[] => [
    action('Undo', editor.undo),
    action('Redo', editor.redo),
    action('Duplicate', editor.duplicateSelection),
    action('Select all', editor.selectAll),
    action('Delete', editor.deleteSelection),
    action('Copy style', editor.copyStyle),
    action('Paste style', editor.pasteStyle),
    action('Flip horizontal', () => editor.flipSelection('horizontal')),
    action('Flip vertical', () => editor.flipSelection('vertical')),
    action('Isolate', editor.isolateSelection),
    action('Use as mask', editor.useSelectionAsMask),
    action('Release mask', editor.releaseMask),
    action('Group', editor.groupSelection),
    action('Ungroup', editor.ungroupSelection),
    action('Add auto layout', editor.addAutoLayout),
    action('Zoom to fit', editor.zoomToFit),
    action('Zoom to 100%', () => editor.zoomTo(1)),
    action('Zoom to selection', editor.zoomToSelection),
    action('Present', startPresenting),
    action('Add page', editor.addPage),
    action('Show or hide the grid', () => {
      grid.value = { ...grid.value, visible: !grid.value.visible }
    }),
    action('Show or hide the outline view', () => {
      outlineView.value = !outlineView.value
    }),
    action('Show or hide the rulers', () => {
      rulersVisible.value = !rulersVisible.value
    }),
    action('Measure gaps between two selected layers', () => {
      alwaysMeasuring.value = !alwaysMeasuring.value
    }),
    ...TOOLS.map(({ label, tool }) => action(label, () => editor.setTool(tool)))
  ]

  const entries = computed<PaletteEntry[]>(() => [
    ...actions(),
    ...editor.pages.map((page) => ({
      id: `page:${page.id}`,
      label: `Page: ${page.name}`,
      group: 'Pages' as const,
      run: () => editor.showPage(page.id)
    })),
    ...Object.values(editor.document?.nodes ?? {})
      .filter((node) => node.type !== 'page' && node.id !== editor.document?.rootId)
      .map((node) => ({
        id: `layer:${node.id}`,
        label: `Layer: ${node.name}`,
        group: 'Layers' as const,
        run: () => editor.select([node.id])
      }))
  ])

  return {
    isOpen,
    entries,
    open: (): void => {
      isOpen.value = true
    },
    close: (): void => {
      isOpen.value = false
    }
  }
}
