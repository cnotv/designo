import { useMediaQuery } from '@vueuse/core'
import type { Ref } from 'vue'

/**
 * Follows whether the window is narrower than Tailwind's `md`, where the editor takes its phone layout.
 * @returns True on a narrow window.
 */
export const useIsNarrow = (): Ref<boolean> => useMediaQuery('(max-width: 767px)')
