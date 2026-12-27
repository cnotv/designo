import { afterEach, describe, expect, it } from 'vitest'
import { canPickFromScreen, pickColourFromScreen } from './eyedropper.ts'

const install = (open: () => Promise<unknown>): void => {
  // A constructor that returns an object hands that object to `new`.
  function Dropper(): { open: () => Promise<unknown> } {
    return { open }
  }
  Reflect.set(globalThis, 'EyeDropper', Dropper)
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'EyeDropper')
})

describe('the eyedropper', () => {
  it('is unavailable where the browser has none', async () => {
    expect(canPickFromScreen()).toBe(false)
    expect(await pickColourFromScreen()).toBeUndefined()
  })

  it('returns the picked colour in lower case', async () => {
    install(async () => ({ sRGBHex: '#AABBCC' }))
    expect(canPickFromScreen()).toBe(true)
    expect(await pickColourFromScreen()).toBe('#aabbcc')
  })

  it('treats a cancel or an odd answer as no pick', async () => {
    install(async () => {
      throw new Error('cancelled')
    })
    expect(await pickColourFromScreen()).toBeUndefined()
    install(async () => ({ sRGBHex: 'red' }))
    expect(await pickColourFromScreen()).toBeUndefined()
  })
})
