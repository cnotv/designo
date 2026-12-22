// How a component comes to be, why one cannot, and how its instances follow it.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drag, rightClickAt } from '../testing/canvasGestures.ts'
import { commitField } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Component rules',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

const createEntry = async (at: { x: number; y: number }): Promise<HTMLElement> => {
  await rightClickAt(at)
  return screen().findByRole('menuitem', { name: /^Create component/ })
}

const closeMenu = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

const INSIDE = { x: 70, y: 320 }

const boxAsComponent = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  await userEvent.click(await createEntry(INSIDE))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  return selectedNode().id
}

export const AFrameOnAComponentPage: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const components = within(screen().getByRole('region', { name: 'Components' }))
    await userEvent.click(components.getByRole('button', { name: 'Add component page' }))
    await userEvent.keyboard('f')
    await drag({ x: 40, y: 40 }, { x: 240, y: 170 })
    await expect(selectedNode().isComponent).toBe(true)
    await expect(storyStores().editor.components).toHaveLength(1)
  }
}

export const FromALayer: Story = {
  play: async () => {
    const component = await boxAsComponent()
    await expect(nodeOf(component)?.isComponent).toBe(true)
    await expect(storyStores().editor.components).toHaveLength(1)
  }
}

export const WhyItCannotBeCreated: Story = {
  play: async () => {
    const component = await boxAsComponent()
    await expect(await createEntry(INSIDE)).toHaveTextContent('Already one')
    await closeMenu()
    storyStores().editor.select([component])
    await userEvent.click(screen().getByRole('button', { name: /^Insert (?!a repeat)/ }))
    const instance = selectedNode()
    const inInstance = { x: instance.x + 30, y: instance.y + 30 }
    await expect(await createEntry(inInstance)).toHaveTextContent('Detach it first')
    await closeMenu()
    await userEvent.keyboard('f')
    await drag({ x: 300, y: 290 }, { x: 460, y: 440 })
    const outer = selectedNode().id
    storyStores().editor.select([component])
    storyStores().editor.updateNode(component, { x: 320, y: 300, width: 60, height: 40 })
    storyStores().editor.commit([{ kind: 'move', id: component, parentId: outer }])
    storyStores().editor.select([outer])
    await expect(await createEntry({ x: 440, y: 430 })).toHaveTextContent('Holds a component')
    await closeMenu()
  }
}

export const WhyALayerElsewhereCannot: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('f')
    await drag({ x: 40, y: 290 }, { x: 240, y: 420 })
    const frame = selectedNode().id
    const inner = await drawRectangle({ x: 60, y: 310 }, { x: 100, y: 340 })
    const outer = await drawRectangle({ x: 300, y: 310 }, { x: 360, y: 340 })
    storyStores().editor.select([inner, outer])
    await expect(await createEntry({ x: 330, y: 325 })).toHaveTextContent(
      'Pick layers in one frame'
    )
    await closeMenu()
    storyStores().editor.updateNode(frame, { isComponent: true })
    storyStores().editor.select([inner])
    await expect(await createEntry({ x: 80, y: 325 })).toHaveTextContent('Inside a component')
    await closeMenu()
  }
}

export const InstancesFollowAndKeepOverrides: Story = {
  play: async () => {
    const component = await boxAsComponent()
    await userEvent.click(screen().getByRole('button', { name: /^Insert (?!a repeat)/ }))
    const instance = selectedNode().id
    const copyOf = (instanceId: string) =>
      Object.values(openDocument().nodes).find((node) => node.parentId === instanceId)
    const original = copyOf(component)?.id ?? ''
    storyStores().editor.select([original])
    await commitField('Opacity %', '50')
    await expect(copyOf(instance)?.opacity).toBe(0.5)
    storyStores().editor.select([copyOf(instance)?.id ?? ''])
    await commitField('Opacity %', '80')
    storyStores().editor.select([original])
    await commitField('Opacity %', '30')
    await expect(copyOf(instance)?.opacity).toBe(0.8)
  }
}
