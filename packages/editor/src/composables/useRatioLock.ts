import { ref } from 'vue'

// Which layers keep their proportions when a size is typed. It lives for the session, not in the
// file: the lock steers typing, it is not part of the design.
const lockedIds = ref<string[]>([])

/**
 * The layers whose width and height are typed in proportion.
 * @returns Whether a layer is locked, and a way to flip its lock.
 */
export const useRatioLock = () => ({
  isRatioLocked: (nodeId: string): boolean => lockedIds.value.includes(nodeId),
  toggleRatioLock: (nodeId: string): void => {
    lockedIds.value = lockedIds.value.includes(nodeId)
      ? lockedIds.value.filter((id) => id !== nodeId)
      : [...lockedIds.value, nodeId]
  }
})
