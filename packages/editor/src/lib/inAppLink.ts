/**
 * Follows a link inside the page, so what runs in it (such as the AI chat) goes on running. A click
 * that asks for a new tab or window, or saves the link, is left to the browser.
 * @param event - The click on the link.
 * @param go - Moves the page to the link's place.
 */
export const followInApp = (event: MouseEvent, go: () => void): void => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  go()
}
