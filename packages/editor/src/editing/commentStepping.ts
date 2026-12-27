/**
 * Finds the comment a step lands on, wrapping round at either end.
 * @param count - How many comments are listed.
 * @param current - The index now shown, or undefined before the first step.
 * @param step - Which way to go.
 * @returns The index to show; undefined when there are no comments.
 */
export const steppedCommentIndex = (
  count: number,
  current: number | undefined,
  step: 'next' | 'previous'
): number | undefined => {
  if (count === 0) return undefined
  if (current === undefined) return step === 'next' ? 0 : count - 1
  return (current + (step === 'next' ? 1 : -1) + count) % count
}
