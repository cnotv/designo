import { onBeforeUnmount, onMounted, ref } from 'vue'

// A way of looking, not part of the design: it starts off on every visit.
const alwaysMeasuring = ref(false)
const altHeld = ref(false)

const trackAlt = (event: KeyboardEvent): void => {
  altHeld.value = event.altKey
}
const releaseAlt = (): void => {
  altHeld.value = false
}

/**
 * Whether the canvas measures the space between layers: while Alt is held with a layer pointed
 * at, or always, between two selected layers, which is how a touch screen asks for it.
 * @returns The flags the view menu and the canvas share.
 */
export const useMeasureGaps = () => ({ alwaysMeasuring, altHeld })

/**
 * Follows the Alt key for as long as the calling component is mounted. The window losing focus
 * lets go of it, because the key-up goes to another window.
 */
export const useAltKey = (): void => {
  onMounted(() => {
    window.addEventListener('keydown', trackAlt)
    window.addEventListener('keyup', trackAlt)
    window.addEventListener('blur', releaseAlt)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', trackAlt)
    window.removeEventListener('keyup', trackAlt)
    window.removeEventListener('blur', releaseAlt)
    releaseAlt()
  })
}
