import { describe, expect, it } from 'vitest'
import { findFramePreset, FRAME_PRESETS } from './framePresets.ts'

describe('frame presets', () => {
  it('has a phone, a tablet and a desktop', () => {
    expect(FRAME_PRESETS.map((preset) => preset.label)).toEqual(['Phone', 'Tablet', 'Desktop'])
  })

  it('recognises a frame that already has a preset size', () => {
    expect(findFramePreset(390, 844)?.id).toBe('phone')
    expect(findFramePreset(390, 845)).toBeUndefined()
  })
})
