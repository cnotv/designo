// The left panel's tabs: Pages, Layers and Comments each get the panel's full height.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { LEFT_PANEL_TAB_STORAGE_KEY } from '../lib/sidebarTabs.ts'
import { showLeftTab } from '../testing/leftTabs.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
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
    await expect(screen().queryByRole('region', { name: 'Comments' })).toBeNull()
  }
}

export const ChooseATab: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await showLeftTab('Pages')
    await expect(screen().getByRole('region', { name: 'Pages' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Layers' })).toBeNull()
    await showLeftTab('Comments')
    await expect(screen().getByRole('textbox', { name: 'New comment' })).toBeVisible()
    await expect(screen().queryByRole('region', { name: 'Pages' })).toBeNull()
  }
}

export const ComponentsStayBelowTheTabs: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const components = screen().getByRole('region', { name: 'Components' })
    await showLeftTab('Comments')
    await expect(components).toBeVisible()
    const tabsBottom = tab('Comments').getBoundingClientRect().bottom
    await expect(components.getBoundingClientRect().top).toBeGreaterThan(tabsBottom)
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
    await waitFor(() => expect(tab('Comments')).toHaveAttribute('aria-selected', 'true'))
  }
}

export const TargetsAreTouchSized: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    ;['Pages', 'Layers', 'Comments'].forEach((name) => {
      expect(tab(name).getBoundingClientRect().height).toBeGreaterThanOrEqual(MINIMUM_TOUCH_TARGET)
    })
  }
}
