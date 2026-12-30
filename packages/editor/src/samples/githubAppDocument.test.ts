import { exportGithubApp } from '@designo/exporter'
import { describe, expect, it } from 'vitest'
import { createGithubAppDocument } from './githubAppDocument.ts'

describe('the create app sample', () => {
  it.each(['vue', 'react', 'js'] as const)(
    'builds a component for each screen in %s',
    (framework) => {
      const files = exportGithubApp(createGithubAppDocument(), { appName: 'Sample', framework })
      const components = files.filter((file) => file.path.startsWith('src/components/'))
      expect(components.some((file) => file.path.includes('Home'))).toBe(true)
      expect(components.some((file) => file.path.includes('Menu'))).toBe(true)
      expect(components.some((file) => file.path.includes('Cart'))).toBe(true)
    }
  )
})
