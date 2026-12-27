import { ref } from 'vue'

// A way of looking, not part of the design: it starts off on every visit.
const outlineView = ref(false)

/**
 * Whether the canvas draws every shape as a thin line.
 * @returns A flag the view menu flips and the canvas reads.
 */
export const useOutlineView = () => outlineView
