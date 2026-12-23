// What a view link shows: pages to flip through and a canvas to pan and zoom, nothing to edit.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { createThemesDocument } from '../samples/themesDocument.ts'
import { createViewLinkDocument } from '../samples/viewLinkDocument.ts'
import type { ServerAnswers } from '../testing/types.ts'
import ShareViewer from './ShareViewer.vue'

const meta = {
  title: 'Screens/Share viewer',
  component: ShareViewer,
  args: { token: 'abc' },
  // The 2D renderer keeps its picture readable, so a story can tell that the view moved.
  beforeEach: () => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Reflect.set(
      HTMLCanvasElement.prototype,
      'getContext',
      function (this: HTMLCanvasElement, kind: string, options?: unknown) {
        return kind === 'webgl2' || kind === 'webgl'
          ? null
          : Reflect.apply(getContext, this, [kind, options])
      }
    )
    return () => Reflect.set(HTMLCanvasElement.prototype, 'getContext', getContext)
  }
} satisfies Meta<typeof ShareViewer>

export default meta
type Story = StoryObj<typeof meta>

const answering = (viewer: Record<string, string>): ServerAnswers => ({
  'GET /api/shared/abc': () => Response.json({ document: createViewLinkDocument(), viewer })
})

const screen = () => within(document.body)

const shownCanvas = async (): Promise<HTMLCanvasElement> => {
  const element = await screen().findByTestId('share-canvas')
  if (!(element instanceof HTMLCanvasElement)) throw new Error('No canvas')
  return element
}

// Two frames pass between a change and its pixels.
const picture = async (canvas: HTMLCanvasElement): Promise<string> => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  return canvas.toDataURL()
}

const settledPicture = async (): Promise<{ canvas: HTMLCanvasElement; first: string }> => {
  const canvas = await shownCanvas()
  await waitFor(async () => {
    const { width, height } = canvas
    const blank = Object.assign(document.createElement('canvas'), { width, height })
    await expect(canvas.toDataURL()).not.toBe(blank.toDataURL())
  })
  await document.fonts.ready
  return { canvas, first: await picture(canvas) }
}

const changesAndFits = async (move: (canvas: HTMLCanvasElement) => unknown): Promise<void> => {
  const { canvas, first } = await settledPicture()
  await move(canvas)
  await waitFor(async () => expect(await picture(canvas)).not.toBe(first))
  await userEvent.click(screen().getByRole('button', { name: 'Zoom to fit' }))
  await waitFor(async () => expect(await picture(canvas)).toBe(first))
}

export const PanWithTheWheel: Story = {
  parameters: { server: answering({ kind: 'signed-in' }) },
  play: () => changesAndFits((canvas) => fireEvent.wheel(canvas, { deltaX: 120, deltaY: 80 }))
}

export const ZoomWithTheWheel: Story = {
  parameters: { server: answering({ kind: 'signed-in' }) },
  play: () => changesAndFits((canvas) => fireEvent.wheel(canvas, { deltaY: -60, ctrlKey: true }))
}

export const PanByDragging: Story = {
  parameters: { server: answering({ kind: 'signed-in' }) },
  play: () =>
    changesAndFits(async (canvas) => {
      // A synthetic pointer is never captured, which is how the viewer knows a drag is on.
      const captured = spyOn(canvas, 'hasPointerCapture').mockReturnValue(true)
      await fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 200, clientY: 200 })
      await fireEvent.pointerMove(canvas, { pointerId: 1, movementX: 90, movementY: 40 })
      await fireEvent.pointerUp(canvas, { pointerId: 1 })
      captured.mockRestore()
    })
}

export const PinchWithTwoFingers: Story = {
  parameters: { server: answering({ kind: 'signed-in' }) },
  play: () =>
    changesAndFits(async (canvas) => {
      const finger = (pointerId: number, clientX: number) => ({
        pointerId,
        clientX,
        clientY: 200,
        pointerType: 'touch'
      })
      await fireEvent.pointerDown(canvas, finger(1, 200))
      await fireEvent.pointerDown(canvas, finger(2, 260))
      await fireEvent.pointerMove(canvas, finger(2, 420))
      await fireEvent.pointerUp(canvas, finger(1, 200))
      await fireEvent.pointerCancel(canvas, finger(2, 420))
    })
}

export const ChooseAPage: Story = {
  parameters: { server: answering({ kind: 'signed-in' }) },
  play: async () => {
    const { canvas, first } = await settledPicture()
    const pages = within(screen().getByRole('group', { name: 'Pages' })).getAllByRole('button')
    const second = pages.at(1)
    if (!second) throw new Error('The sample has one page')
    await userEvent.click(second)
    await expect(second).toHaveAttribute('aria-pressed', 'true')
    await expect(window.location.search).toContain('page=')
    await waitFor(async () => expect(await picture(canvas)).not.toBe(first))
  }
}

export const SwitchTheDesignTheme: Story = {
  parameters: {
    server: {
      'GET /api/shared/abc': () =>
        Response.json({ document: createThemesDocument(), viewer: { kind: 'signed-in' } })
    }
  },
  play: async () => {
    const { canvas, first } = await settledPicture()
    await userEvent.click(screen().getByRole('button', { name: 'Show dark design' }))
    await expect(window.location.search).toContain('theme=dark')
    await waitFor(async () => expect(await picture(canvas)).not.toBe(first))
    await userEvent.click(screen().getByRole('button', { name: 'Show light design' }))
    await waitFor(async () => expect(await picture(canvas)).toBe(first))
  }
}

export const Owner: Story = {
  parameters: { server: answering({ kind: 'owner', fileId: 'file-1' }) },
  play: async () => {
    await expect(await screen().findByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      expect.stringContaining('file-1')
    )
  }
}

export const SignedOut: Story = {
  parameters: { server: answering({ kind: 'signed-out' }) },
  play: async () => {
    await expect(await screen().findByRole('link', { name: 'Sign in to edit' })).toHaveAttribute(
      'href',
      expect.stringContaining('/auth/google')
    )
  }
}

export const EndedLink: Story = {
  parameters: {
    server: {
      'GET /api/shared/abc': () => Response.json({ error: 'No such link' }, { status: 404 })
    }
  },
  play: async () => {
    await expect(await screen().findByText('This link does not work')).toBeVisible()
  }
}

export const TheDemoSample: Story = {
  args: { token: 'sample' },
  play: async () => {
    await expect(await shownCanvas()).toBeVisible()
    await expect(screen().queryByRole('link', { name: 'Edit' })).toBeNull()
  }
}
