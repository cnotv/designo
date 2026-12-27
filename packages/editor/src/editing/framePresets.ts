import type { FramePreset } from './types.ts'

// Common screen sizes in CSS pixels, so a frame can start as the screen it is a design for.
export const FRAME_PRESETS: readonly FramePreset[] = [
  { id: 'phone', label: 'Phone', width: 390, height: 844 },
  { id: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { id: 'desktop', label: 'Desktop', width: 1440, height: 900 }
]

/**
 * Finds the preset a frame already has the size of, so the select can show it.
 * @param width - The frame's width.
 * @param height - The frame's height.
 * @returns The preset, or undefined for any other size.
 */
export const findFramePreset = (width: number, height: number): FramePreset | undefined =>
  FRAME_PRESETS.find((preset) => preset.width === width && preset.height === height)
