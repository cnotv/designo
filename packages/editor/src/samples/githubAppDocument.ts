import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for Create app on GitHub: three phone screens, each a frame, so the app has
 * a component for each and buttons to switch between them.
 * @returns The sample document.
 */
export const createGithubAppDocument = (): DesignDocument =>
  buildSample('file-7d2b94c6', 'Sample: create app', 'Try Export, Create app on GitHub', [
    {
      id: 'app-home',
      type: 'frame',
      properties: { name: 'Home', x: 40, y: 100, width: 160, height: 280, fill: '#ffffff' }
    },
    {
      id: 'app-home-heading',
      type: 'text',
      parentId: 'app-home',
      properties: { name: 'Heading', x: 16, y: 20, text: 'Welcome', fill: '#111111' }
    },
    {
      id: 'app-menu',
      type: 'frame',
      properties: { name: 'Menu', x: 240, y: 100, width: 160, height: 280, fill: '#ffffff' }
    },
    {
      id: 'app-menu-item',
      type: 'rectangle',
      parentId: 'app-menu',
      properties: {
        name: 'Item',
        x: 16,
        y: 20,
        width: 128,
        height: 40,
        fill: '#dbeafe',
        cornerRadius: 8
      }
    },
    {
      id: 'app-cart',
      type: 'frame',
      properties: { name: 'Cart', x: 440, y: 100, width: 160, height: 280, fill: '#ffffff' }
    },
    {
      id: 'app-cart-total',
      type: 'text',
      parentId: 'app-cart',
      properties: { name: 'Total', x: 16, y: 20, text: 'Total', fill: '#111111' }
    }
  ])
