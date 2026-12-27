const HEX_COLOUR = /^#[\da-f]{6}$/i

/**
 * Tells whether the browser can pick a colour from anywhere on screen. Only Chromium has the
 * EyeDropper API, so the button is hidden elsewhere.
 * @returns True when an eyedropper can be opened.
 */
export const canPickFromScreen = (): boolean =>
  typeof Reflect.get(globalThis, 'EyeDropper') === 'function'

/**
 * Opens the browser's eyedropper and waits for a pick.
 * @returns The picked colour as `#rrggbb`, or undefined when there is no eyedropper or the pick was cancelled.
 */
export const pickColourFromScreen = async (): Promise<string | undefined> => {
  const Dropper: unknown = Reflect.get(globalThis, 'EyeDropper')
  if (typeof Dropper !== 'function') return undefined
  try {
    const dropper: unknown = Reflect.construct(Dropper, [])
    const open: unknown = Reflect.get(Object(dropper), 'open')
    if (typeof open !== 'function') return undefined
    const result: unknown = await Reflect.apply(open, dropper, [])
    const hex: unknown = Reflect.get(Object(result), 'sRGBHex')
    return typeof hex === 'string' && HEX_COLOUR.test(hex) ? hex.toLowerCase() : undefined
  } catch {
    // Escape closes the picker by rejecting, which is a cancel, not a failure.
    return undefined
  }
}
