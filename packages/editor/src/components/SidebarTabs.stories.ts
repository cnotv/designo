// The left panel's tabs: Pages, Layers and Components each get the panel's full height, and Comments stays folded below them.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { LEFT_PANEL_TAB_STORAGE_KEY } from '../lib/sidebarTabs.ts'
import { showLeftTab } from '../testing/leftTabs.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Tabs',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const MINIMUM_TOUCH_TARGET = 32

const screen = () => within(document.body)
const tab = (name: string) => screen().getByRole('tab', { name })

export const LayersOpenFirst: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(tab('Layers')).toHaveAttribute('aria-selected', 'true')
    await expect(screen().getByRole('region', { name: 'Layers' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Pages' })).toBeNull()
  }
}

export const CommentsStayFoldedBelowTheTabs: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const comments = screen().getByRole('region', { name: 'Comments' })
    await expect(within(comments).getByRole('button', { name: /^Comments/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
    await showLeftTab('Pages')
    await expect(screen().getByRole('region', { name: 'Comments' })).toBeVisible()
  }
}

export const ChooseATab: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await showLeftTab('Pages')
    await expect(screen().getByRole('region', { name: 'Pages' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Layers' })).toBeNull()
    await showLeftTab('Components')
    await expect(screen().getByRole('region', { name: 'Components' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Pages' })).toBeNull()
  }
}

export const ComponentsIsATab: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await showLeftTab('Components')
    await expect(screen().getByRole('region', { name: 'Components' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Layers' })).toBeNull()
  }
}

export const TheOpenTabIsRemembered: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await showLeftTab('Pages')
    await waitFor(() =>
      expect(window.localStorage.getItem(LEFT_PANEL_TAB_STORAGE_KEY)).toContain('pages')
    )
  }
}

export const ArrowKeysMoveBetweenTabs: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    tab('Layers').focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(tab('Components')).toHaveAttribute('aria-selected', 'true'))
  }
}

export const TargetsAreTouchSized: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    ;['Pages', 'Layers', 'Components'].forEach((name) => {
      expect(tab(name).getBoundingClientRect().height).toBeGreaterThanOrEqual(MINIMUM_TOUCH_TARGET)
    })
  }
}

const pageListScroller = (): HTMLElement => {
  const pages = screen().getByRole('region', { name: 'Pages' })
  const scroller = pages.querySelector<HTMLElement>('ul')
  if (!scroller) throw new Error('The page list has no scrolling box')
  return scroller
}

export const PageListFillsThePanelWithoutSideScroll: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    storyStores().editor.addPage()
    storyStores().editor.renamePage(
      storyStores().editor.activePageId,
      'A page name that is far too long to fit in the narrow left panel on one line'
    )
    await showLeftTab('Pages')
    const scroller = pageListScroller()
    const comments = screen().getByRole('region', { name: 'Comments' })
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)
    await expect(
      Math.abs(scroller.getBoundingClientRect().bottom - comments.getBoundingClientRect().top)
    ).toBeLessThan(MINIMUM_TOUCH_TARGET)
  }
}
