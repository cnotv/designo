import type { ShortcutGroup } from './types.ts'

/**
 * The keyboard shortcuts the editor answers to, for the shortcuts sheet. They mirror the handlers
 * in `useEditorShortcuts`, so a new shortcut is listed here too.
 * @param isMac - Whether to write the command and shift keys as Mac symbols.
 * @returns The groups, in the order the sheet shows them.
 */
export const shortcutGroups = (isMac: boolean): readonly ShortcutGroup[] => {
  const command = isMac ? '⌘' : 'Ctrl+'
  const shift = isMac ? '⇧' : 'Shift+'
  return [
    {
      title: 'Tools',
      entries: [
        { label: 'Move', keys: 'V' },
        { label: 'Hand', keys: 'H' },
        { label: 'Frame', keys: 'F' },
        { label: 'Rectangle', keys: 'R' },
        { label: 'Ellipse', keys: 'O' },
        { label: 'Line', keys: 'L' },
        { label: 'Pen', keys: 'P' },
        { label: 'Polygon', keys: 'Y' },
        { label: 'Text', keys: 'T' }
      ]
    },
    {
      title: 'Edit',
      entries: [
        { label: 'Undo', keys: `${command}Z` },
        { label: 'Redo', keys: `${shift}${command}Z` },
        { label: 'Copy', keys: `${command}C` },
        { label: 'Cut', keys: `${command}X` },
        { label: 'Paste', keys: `${command}V` },
        { label: 'Copy style', keys: `${command}Alt+C` },
        { label: 'Paste style', keys: `${command}Alt+V` },
        { label: 'Flip horizontal', keys: `${shift}H` },
        { label: 'Flip vertical', keys: `${shift}V` },
        { label: 'Duplicate', keys: `${command}D` },
        { label: 'Select all', keys: `${command}A` },
        { label: 'Select next layer', keys: 'Tab' },
        { label: 'Select previous layer', keys: `${shift}Tab` },
        { label: 'Delete', keys: '⌫' },
        { label: 'Opacity 10% to 90%', keys: '1 to 9' },
        { label: 'Opacity 100%', keys: '0' }
      ]
    },
    {
      title: 'Arrange',
      entries: [
        { label: 'Add auto layout', keys: `${shift}A` },
        { label: 'Group', keys: `${command}G` },
        { label: 'Ungroup', keys: `${shift}${command}G` },
        { label: 'Bring forward', keys: `${command}]` },
        { label: 'Send backward', keys: `${command}[` },
        { label: 'Nudge by 1', keys: 'Arrow keys' },
        { label: 'Nudge by 10', keys: `${shift}Arrow keys` }
      ]
    },
    {
      title: 'View',
      entries: [
        { label: 'Zoom to fit', keys: `${shift}1` },
        { label: 'Zoom to 100%', keys: `${shift}0` },
        { label: 'Zoom to selection', keys: `${shift}2` },
        { label: 'Pan while held', keys: 'Space' },
        { label: 'Export selection', keys: `${shift}${command}E` },
        { label: 'Show this list', keys: '?' }
      ]
    }
  ]
}
