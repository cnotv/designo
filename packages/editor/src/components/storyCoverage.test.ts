import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// A component with no story file of its own names the story file whose plays act on it.
const COVERED_BY: Readonly<Record<string, string>> = {
  AiChatButton: 'EditorToolbar.stories.ts',
  AtsReportList: 'ExportSection.stories.ts',
  ComponentList: 'ComponentsPanel.stories.ts',
  ConstraintFields: 'PropertiesPanel.constraints.stories.ts',
  CornerRadiiFields: 'PropertiesPanel.stories.ts',
  EditorPanel: 'EditorWorkspace.phone.stories.ts',
  GradientStopsEditor: 'GradientFill.stories.ts',
  LibraryDialog: 'ComponentsPanel.stories.ts',
  MissingFontNotice: 'PropertiesPanel.text.stories.ts',
  NodeRoleIcon: 'NodeRoleNotice.stories.ts',
  PageActionsMenu: 'PagesPanel.stories.ts',
  PageList: 'PagesPanel.stories.ts',
  PaddingFields: 'PropertiesPanel.layout.stories.ts',
  PanelToggle: 'EditorToolbar.stories.ts',
  ReconnectingNotice: 'FilesView.stories.ts',
  StrokeStyleFields: 'PropertiesPanel.stories.ts',
  SidebarSection: 'LayersPanel.stories.ts',
  SignedInWorkspace: 'FilesView.stories.ts',
  TextDecorationFields: 'PropertiesPanel.text.stories.ts',
  ThemeChoices: 'EditorToolbar.stories.ts',
  ThemeMenu: 'FilesView.stories.ts',
  ZoomItems: 'EditorToolbar.stories.ts',
  ZoomMenu: 'EditorToolbar.stories.ts',
  ToolMenu: 'DrawingTools.stories.ts'
}

const files = readdirSync(fileURLToPath(new URL('.', import.meta.url)))
const components = files.filter((file) => file.endsWith('.vue')).map((file) => file.slice(0, -4))
const stories = files.filter((file) => file.endsWith('.stories.ts'))

const hasOwnStory = (component: string): boolean =>
  stories.some((story) => story.startsWith(`${component}.`))

describe('story coverage', () => {
  it.each(components)('%s is acted on by a story', (component) => {
    expect(hasOwnStory(component) || stories.includes(COVERED_BY[component] ?? '')).toBe(true)
  })

  it('names no component that is gone or has its own story file', () => {
    const stale = Object.keys(COVERED_BY).filter(
      (component) => !components.includes(component) || hasOwnStory(component)
    )
    expect(stale).toEqual([])
  })
})
