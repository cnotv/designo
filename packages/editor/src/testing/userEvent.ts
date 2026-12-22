// Storybook's user events at the story's pace. Stories and helpers import these, never the originals,
// so that no story has a delay of its own.
import { userEvent as storybookEvent } from 'storybook/test'
import { beat, currentPace, showPointer } from './pace.ts'

type Events = ReturnType<typeof storybookEvent.setup>

const HALF = 2

const approach = async (target?: Element): Promise<void> => {
  await beat()
  if (!target) return
  const box = target.getBoundingClientRect()
  showPointer({ x: box.left + box.width / HALF, y: box.top + box.height / HALF })
}

const typing = (): { delay: number } | undefined => {
  const delay = currentPace().betweenLetters
  return delay > 0 ? { delay } : undefined
}

// What the direct calls and a set up user have in common.
interface SharedEvents {
  click: (target: Element) => Promise<unknown>
  dblClick: (target: Element) => Promise<unknown>
  hover: (target: Element) => Promise<unknown>
  clear: (target: Element) => Promise<unknown>
  upload: (target: HTMLElement, files: File | File[]) => Promise<unknown>
  tab: () => Promise<unknown>
  pointer: (input: Parameters<Events['pointer']>[0]) => Promise<unknown>
}

const paced = (events: SharedEvents) => ({
  click: async (target: Element): Promise<void> => {
    await approach(target)
    await events.click(target)
  },
  // No pause of its own between the two clicks, or they would not count as one.
  dblClick: async (target: Element): Promise<void> => {
    await approach(target)
    await events.dblClick(target)
  },
  hover: async (target: Element): Promise<void> => {
    await approach(target)
    await events.hover(target)
  },
  clear: async (target: Element): Promise<void> => {
    await approach(target)
    await events.clear(target)
  },
  upload: async (target: HTMLElement, files: File | File[]): Promise<void> => {
    await approach(target)
    await events.upload(target, files)
  },
  tab: async (): Promise<void> => {
    await beat()
    await events.tab()
  },
  pointer: async (input: Parameters<Events['pointer']>[0]): Promise<void> => {
    await beat()
    await events.pointer(input)
  }
})

// The direct calls take the typing delay each time, since the pace changes from story to story.
const direct = {
  ...paced(storybookEvent),
  type: async (target: Element, text: string): Promise<void> => {
    await approach(target)
    await storybookEvent.type(target, text, typing())
  },
  keyboard: async (text: string): Promise<void> => {
    await beat()
    await storybookEvent.keyboard(text, typing())
  }
}

export const userEvent = {
  ...direct,
  /**
   * A user whose held keys and pointer carry over from one call to the next.
   * @returns Its events, at the story's pace.
   */
  setup: () => {
    const events = storybookEvent.setup(typing())
    return {
      ...paced(events),
      type: async (target: Element, text: string): Promise<void> => {
        await approach(target)
        await events.type(target, text)
      },
      keyboard: async (text: string): Promise<void> => {
        await beat()
        await events.keyboard(text)
      }
    }
  }
}
