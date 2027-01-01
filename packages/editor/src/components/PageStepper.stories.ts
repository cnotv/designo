// A quiet pager in the corner of the canvas steps to the previous or next page.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas, waitForPhone } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Page navigation',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch, leftTab: 'pages' }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const pager = () => within(screen().getByRole('navigation', { name: 'Pages' }))
const activeName = (): string | undefined => {
  const { editor } = storyStores()
  return editor.pages.find((page) => page.id === editor.activePageId)?.name
}

// The scratch file has one page; two more make three, and the last added is shown.
const threePages = async (): Promise<string[]> => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  await expect(screen().queryByRole('navigation', { name: 'Pages' })).toBeNull()
  await userEvent.click(screen().getByRole('button', { name: 'Add page' }))
  await userEvent.click(screen().getByRole('button', { name: 'Add page' }))
  return editor.pages.map((page) => page.name)
}

export const ArrowsStepThroughThePages: Story = {
  play: async () => {
    const [first = '', second = '', third = ''] = await threePages()
    await expect(activeName()).toBe(third)
    await expect(pager().getByRole('button', { name: /^Choose a page/ })).toHaveTextContent('3 / 3')
    await expect(pager().getByRole('button', { name: 'Next page' })).toBeDisabled()
    await userEvent.click(pager().getByRole('button', { name: 'Previous page' }))
    await expect(activeName()).toBe(second)
    await userEvent.click(pager().getByRole('button', { name: 'Previous page' }))
    await expect(activeName()).toBe(first)
    await expect(pager().getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await userEvent.click(pager().getByRole('button', { name: 'Next page' }))
    await expect(activeName()).toBe(second)
  }
}

export const TheCountOpensThePageList: Story = {
  play: async () => {
    const [first = ''] = await threePages()
    await userEvent.click(pager().getByRole('button', { name: /^Choose a page/ }))
    const current = await screen().findByRole('menuitem', {
      name: storyStores().editor.pages[2]?.name
    })
    await expect(current.querySelector('svg')).not.toBeNull()
    await userEvent.click(await screen().findByRole('menuitem', { name: first }))
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    await expect(activeName()).toBe(first)
  }
}

export const PageUpAndPageDownStepToo: Story = {
  play: async () => {
    const [, second = '', third = ''] = await threePages()
    await fireEvent.keyDown(document.body, { key: 'PageUp' })
    await expect(activeName()).toBe(second)
    await fireEvent.keyDown(document.body, { key: 'PageDown' })
    await expect(activeName()).toBe(third)
  }
}

export const AllPagesViewEntersAtTheEnds: Story = {
  play: async () => {
    const [first = '', , third = ''] = await threePages()
    await userEvent.click(screen().getByRole('button', { name: 'Show all pages' }))
    await expect(pager().getByRole('button', { name: /^Choose a page/ })).toHaveTextContent('All')
    await userEvent.click(pager().getByRole('button', { name: 'Next page' }))
    await expect(activeName()).toBe(first)
    await userEvent.click(screen().getByRole('button', { name: 'Show all pages' }))
    await userEvent.click(pager().getByRole('button', { name: 'Previous page' }))
    await expect(activeName()).toBe(third)
  }
}

export const OnAPhoneItSitsTopLeft: Story = {
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } }
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  loaders: [waitForPhone],
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    storyStores().editor.addPage()
    const box = await screen().findByRole('navigation', { name: 'Pages' })
    await expect(box.getBoundingClientRect().left).toBeLessThan(window.innerWidth / 2)
    const next = within(box).getByRole('button', { name: 'Previous page' })
    await expect(next.getBoundingClientRect().height).toBeGreaterThanOrEqual(32)
  }
}
