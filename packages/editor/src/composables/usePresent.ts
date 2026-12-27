import { ref } from 'vue'

// Module level so the menu item and the overlay share it; it is a view state, not in the file.
const isPresenting = ref(false)

/**
 * Whether the design shows full screen, one frame at a time.
 * @returns The flag and the actions that set it.
 */
export const usePresent = () => ({
  isPresenting,
  startPresenting: (): void => {
    isPresenting.value = true
  },
  stopPresenting: (): void => {
    isPresenting.value = false
  }
})
