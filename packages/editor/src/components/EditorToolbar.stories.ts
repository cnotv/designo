// The bar above the canvas: tools by job, history, zoom, sharing, settings, the panels and the account.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt, drag, moveTo, wheelAt } from '../testing/canvasGestures.ts'
import { drawRectangle, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Toolbar',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

const button = (name: string | RegExp): HTMLElement => screen().getByRole('button', { name })

const gone = (role: 'dialog' | 'menu'): Promise<void> =>
  waitFor(() => expect(screen().queryByRole(role)).toBeNull())

// Move and Hand act on the canvas; Frame and the rest add to it, so they sit in another group.
export const ToolsAreGroupedByJob: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const pointer = within(screen().getByRole('group', { name: 'Tools' }))
    await expect(
      pointer.getAllByRole('button').map((item) => item.getAttribute('aria-label'))
    ).toEqual(['Move', 'Hand'])
    const create = within(screen().getByRole('group', { name: 'Frame tool' }))
    await expect(create.getByRole('button', { name: 'Frame' })).toBeVisible()
    await expect(button('Shapes')).toBeVisible()
  }
}

// The theme and the source link are rarely needed, so they share the Settings menu.
export const SettingsHoldsThemeAndSource: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(screen().queryByRole('button', { name: 'Theme' })).toBeNull()
    await userEvent.click(button('Settings'))
    const dark = await screen().findByRole('menuitemradio', { name: 'Dark' })
    await waitFor(() => expect(dark).toBeVisible())
    const source = screen().getByRole('menuitem', { name: 'Designo on GitHub' })
    await waitFor(() => expect(source).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await gone('menu')
  }
}

export const UndoAndRedo: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(button('Undo')).toBeDisabled()
    await expect(button('Redo')).toBeDisabled()
    const drawn = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await userEvent.click(button('Undo'))
    await expect(nodeOf(drawn)).toBeUndefined()
    await expect(button('Undo')).toBeDisabled()
    await userEvent.click(button('Redo'))
    await expect(nodeOf(drawn)).toBeTruthy()
    await expect(button('Redo')).toBeDisabled()
  }
}

const zoomFrom = async (item: string): Promise<void> => {
  await userEvent.click(button(/^Zoom/))
  await userEvent.click(await screen().findByRole('menuitem', { name: new RegExp(`^${item}`) }))
  await gone('menu')
}

export const ZoomToFit: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const zoom = button(/^Zoom/)
    const fitted = zoom.textContent
    await wheelAt({ x: 100, y: 100 }, { x: 0, y: -200 }, { ctrlKey: true })
    await waitFor(() => expect(zoom.textContent).not.toBe(fitted))
    await zoomFrom('Zoom to fit')
    await expect(zoom.textContent).toBe(fitted)
    await expect(zoom).toHaveTextContent(`${Math.round(editor.viewport.scale * 100)}%`)
  }
}

export const ZoomInAndOut: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const fitted = editor.viewport.scale
    await zoomFrom('Zoom in')
    await expect(editor.viewport.scale).toBeCloseTo(fitted * 1.25)
    await zoomFrom('Zoom out')
    await expect(editor.viewport.scale).toBeCloseTo(fitted)
  }
}

export const ZoomToActualSize: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    editor.zoomTo(0.25)
    await zoomFrom('Zoom to 100%')
    await expect(editor.viewport.scale).toBeCloseTo(1)
    await expect(button(/^Zoom/)).toHaveTextContent('100%')
  }
}

// Painted pixels on the overlay canvas: with nothing selected, only the grid can have drawn any.
const overlayInk = (): number => {
  const canvas = screen().getByTestId<HTMLCanvasElement>('design-canvas')
  const context = canvas.getContext('2d')
  const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data ?? []
  return pixels.filter((value, index) => index % 4 === 3 && value > 0).length
}

export const GridDrawsLinesOverTheCanvasAndRemembersItsSize: Story = {
  play: async () => {
    localStorage.removeItem('designo.grid')
    await waitForCanvas(SAMPLES.scratch)
    await expect(overlayInk()).toBe(0)
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Grid' }))
    await gone('menu')
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(0))
    const coarse = overlayInk()
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Grid size' }))
    await userEvent.click(await screen().findByRole('menuitemradio', { name: '8 px' }))
    await gone('menu')
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(coarse))
    await expect(JSON.parse(localStorage.getItem('designo.grid') ?? '{}')).toEqual({
      visible: true,
      size: 8
    })
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Grid' }))
    await gone('menu')
    await waitFor(() => expect(overlayInk()).toBe(0))
    localStorage.removeItem('designo.grid')
  }
}

export const OutlineDrawsEveryShapeAsALineAndGoesBack: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Outline' }))
    await gone('menu')
    await expect(await screen().findByText('Outline: on')).toBeVisible()
    await expect(openDocument()).toEqual(before)
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Outline' }))
    await gone('menu')
    await waitFor(() => expect(screen().queryByText('Outline: on')).toBeNull())
  }
}

export const ZoomToSelection: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    await userEvent.click(button(/^Zoom/))
    await expect(
      await screen().findByRole('menuitem', { name: /^Zoom to selection/ })
    ).toHaveAttribute('data-disabled')
    await userEvent.keyboard('{Escape}')
    await gone('menu')
    const drawn = await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    const fitted = editor.viewport.scale
    await zoomFrom('Zoom to selection')
    await expect(editor.viewport.scale).toBeGreaterThan(fitted)
    const node = nodeOf(drawn)
    const centre = {
      x: (node?.x ?? 0) + (node?.width ?? 0) / 2,
      y: (node?.y ?? 0) + (node?.height ?? 0) / 2
    }
    await expect(centre.x * editor.viewport.scale + editor.viewport.offsetX).toBeCloseTo(
      editor.canvasSize.width / 2
    )
    await expect(centre.y * editor.viewport.scale + editor.viewport.offsetY).toBeCloseTo(
      editor.canvasSize.height / 2
    )
  }
}

// The mover's left edge ends 3 short of the neighbour's, which is close enough to be pulled in.
const dragMoverBesideNeighbour = async (): Promise<string> => {
  await drawRectangle({ x: 300, y: 450 }, { x: 380, y: 500 })
  const mover = await drawRectangle({ x: 40, y: 420 }, { x: 100, y: 470 })
  await drag({ x: 70, y: 445 }, { x: 327, y: 445 })
  return mover
}

const toggleSnapping = async (): Promise<void> => {
  await userEvent.click(button(/^Zoom/))
  await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Snap to layers' }))
  await gone('menu')
}

export const SnapToLayersCanBeTurnedOffFromTheZoomMenu: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    await userEvent.click(button(/^Zoom/))
    await expect(
      await screen().findByRole('menuitemcheckbox', { name: 'Snap to layers' })
    ).toBeChecked()
    await userEvent.keyboard('{Escape}')
    await gone('menu')
    await toggleSnapping()
    await expect(editor.snapEnabled).toBe(false)
    const mover = await dragMoverBesideNeighbour()
    await expect(nodeOf(mover)?.x).toBeCloseTo(297)
    await toggleSnapping()
    await expect(editor.snapEnabled).toBe(true)
    await drag({ x: 327, y: 445 }, { x: 70, y: 445 })
    await drag({ x: 70, y: 445 }, { x: 327, y: 445 })
    await expect(nodeOf(mover)?.x).toBe(300)
  }
}

const theme = (label: string, isDark: boolean): Story => ({
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.click(button('Settings'))
    await userEvent.click(await screen().findByRole('menuitemradio', { name: label }))
    await gone('menu')
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(isDark))
  }
})

export const DarkTheme = theme('Dark', true)
export const LightTheme = theme('Light', false)

export const ShareTheDemo: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(screen().getByText('Demo: edits stay in this tab')).toBeVisible()
    const copy = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await userEvent.click(button('Share'))
    const dialog = within(await screen().findByRole('dialog'))
    const link = dialog.getByRole<HTMLInputElement>('textbox', { name: 'View link' })
    await expect(link.value).toContain('share=')
    await userEvent.click(dialog.getByRole('button', { name: 'Copy' }))
    await expect(copy).toHaveBeenCalledWith(link.value)
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await gone('dialog')
    copy.mockRestore()
  }
}

const panelToggle = (side: 'left' | 'right', panel: string): Story => ({
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const toggle = button(`Toggle ${side} panel`)
    const { editor } = storyStores()
    const narrow = editor.canvasSize.width
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(editor.canvasSize.width).toBeGreaterThan(narrow))
    await expect(screen().queryByRole('complementary', { name: panel })).toBeNull()
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(editor.canvasSize.width).toBe(narrow))
    await expect(screen().getByRole('complementary', { name: panel })).toBeVisible()
  }
})

export const LeftPanelToggle = panelToggle('left', 'Pages and layers')
export const RightPanelToggle = panelToggle('right', 'Properties')

export const AiChatOpens: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.click(screen().getByRole('link', { name: 'AI chat' }))
    await expect(storyStores().route.isChat).toBe(true)
  }
}

export const SourceLink: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.click(button('Settings'))
    const link = await screen().findByRole('menuitem', { name: 'Designo on GitHub' })
    await expect(link).toHaveAttribute('href', 'https://github.com/cnotv/designo')
    await expect(link).toHaveAttribute('target', '_blank')
    await userEvent.keyboard('{Escape}')
    await gone('menu')
  }
}

const account = { name: 'Ada Lovelace', email: 'ada@example.test', isAdmin: true }

export const AccountMenu: Story = {
  args: { account, onSignOut: fn() },
  play: async ({ args }) => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.click(button(/account menu/))
    const menu = within(await screen().findByRole('menu'))
    await waitFor(() => expect(menu.getByText(account.email)).toBeVisible())
    await expect(menu.getByRole('menuitem', { name: 'Accounts' })).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: 'Connected agents' })).toBeVisible()
    await userEvent.click(menu.getByRole('menuitem', { name: 'Sign out' }))
    await expect(args.onSignOut).toHaveBeenCalledOnce()
    await gone('menu')
  }
}

export const HistoryGoesBackInOrder: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    const second = await drawRectangle({ x: 160, y: 290 }, { x: 260, y: 360 })
    await userEvent.click(button('Undo'))
    await expect(nodeOf(second)).toBeUndefined()
    await expect(nodeOf(first)).toBeTruthy()
    await userEvent.click(button('Redo'))
    await expect(nodeOf(second)).toBeTruthy()
    await userEvent.click(button('Undo'))
    // A new step takes the place of what was undone.
    await drawRectangle({ x: 280, y: 290 }, { x: 380, y: 360 })
    await expect(button('Redo')).toBeDisabled()
    await expect(nodeOf(second)).toBeUndefined()
  }
}

const apart = async (): Promise<{ first: string; second: string }> => {
  await waitForCanvas(SAMPLES.scratch)
  const first = await drawRectangle({ x: 40, y: 290 }, { x: 120, y: 340 })
  const second = await drawRectangle({ x: 300, y: 290 }, { x: 380, y: 340 })
  return { first, second }
}

export const MeasureGapsBetweenTwoSelectedLayers: Story = {
  play: async () => {
    const { first, second } = await apart()
    storyStores().editor.select([first, second])
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(0))
    const outlinesOnly = overlayInk()
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Measure gaps' }))
    await gone('menu')
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(outlinesOnly))
    await userEvent.click(button(/^Zoom/))
    await userEvent.click(await screen().findByRole('menuitemcheckbox', { name: 'Measure gaps' }))
    await gone('menu')
    await waitFor(() => expect(overlayInk()).toBe(outlinesOnly))
  }
}

export const HoldAltToMeasureToTheLayerPointedAt: Story = {
  play: async () => {
    const { first } = await apart()
    await clickAt({ x: 80, y: 315 })
    await expect(storyStores().editor.selection).toEqual([first])
    await moveTo({ x: 340, y: 315 })
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(0))
    const pointingOnly = overlayInk()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }))
    await waitFor(() => expect(overlayInk()).toBeGreaterThan(pointingOnly))
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', altKey: false }))
    await waitFor(() => expect(overlayInk()).toBe(pointingOnly))
  }
}
