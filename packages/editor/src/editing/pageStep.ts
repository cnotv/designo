export interface PageSteps {
  previousId: string | undefined
  nextId: string | undefined
}

/**
 * Works out where Previous page and Next page lead. The all pages view has no current page, so
 * Next enters at the first page and Previous at the last; a page at either end has no step past it.
 * @param pageIds - The design pages in print order.
 * @param activeId - The page being edited.
 * @param isAllPages - Whether every page shows at once.
 * @returns The page each arrow goes to, or undefined when it is off.
 */
export const getPageSteps = (
  pageIds: readonly string[],
  activeId: string | undefined,
  isAllPages: boolean
): PageSteps => {
  if (isAllPages) return { previousId: pageIds.at(-1), nextId: pageIds[0] }
  const index = activeId === undefined ? -1 : pageIds.indexOf(activeId)
  if (index < 0) return { previousId: undefined, nextId: undefined }
  return { previousId: pageIds[index - 1], nextId: pageIds[index + 1] }
}
