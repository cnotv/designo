import { createGlobalState, useColorMode } from '@vueuse/core'

/**
 * The chosen colour scheme, remembered in this browser and applied as a class on the root element.
 * @returns A writable ref of the choice, shared by every caller.
 */
export const useTheme = createGlobalState(() =>
  useColorMode({ storageKey: 'designo-theme', emitAuto: true })
)
