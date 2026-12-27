import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for the missing font notice: one text in a family no font API has, and one in
 * a family it does, to select each and compare.
 * @returns The sample document.
 */
export const createMissingFontDocument = (): DesignDocument =>
  buildSample('file-9d1b6e34', 'Sample: missing font', 'Select each text, read the Font section', [
    {
      id: 'missing',
      type: 'text',
      properties: {
        name: 'Missing font',
        x: 40,
        y: 100,
        width: 260,
        height: 36,
        text: 'This font is not available',
        fontSize: 24,
        fontFamily: '"Nonexistent Sans", sans-serif'
      }
    },
    {
      id: 'present',
      type: 'text',
      properties: {
        name: 'Available font',
        x: 40,
        y: 160,
        width: 260,
        height: 36,
        text: 'This font is available',
        fontSize: 24,
        fontFamily: 'Inter, sans-serif'
      }
    }
  ])
