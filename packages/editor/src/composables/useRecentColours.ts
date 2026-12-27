import { useLocalStorage } from '@vueuse/core'
import { rememberColour } from '../editing/swatches.ts'

export const RECENT_COLOUR_LIMIT = 6

/**
 * The colours applied lately, kept per browser so a colour used in one file is at hand in the next.
 * @returns The list, newest first, and a function that records an applied colour.
 */
export const useRecentColours = () => {
  const recent = useLocalStorage<string[]>('designo.recent-colours', [])
  return {
    recent,
    remember: (colour: string): void => {
      recent.value = rememberColour(recent.value, colour, RECENT_COLOUR_LIMIT)
    }
  }
}
