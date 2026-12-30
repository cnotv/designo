import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignNodePatch,
  type DesignOperation
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import type { CodeFile } from '../types.ts'
import { exportGithubApp } from './exportGithubApp.ts'

const create = (
  id: string,
  type: 'frame' | 'text' | 'rectangle',
  parentId: string,
  properties: DesignNodePatch
): DesignOperation => ({ kind: 'create', id, type, parentId, properties })

const build = (operations: readonly DesignOperation[]): DesignDocument => {
  const result = applyOperations(createDocument('doc', 'Doc', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const fileContent = (files: readonly CodeFile[], path: string): string =>
  files.find((file) => file.path === path)?.content ?? ''

const twoScreens = build([
  create('home', 'frame', 'page', { name: 'Home screen', width: 390, height: 800, fill: '#fff' }),
  create('title', 'text', 'home', { name: 'Title', text: 'Hello', x: 10, y: 10 }),
  { kind: 'createPage', id: 'page2', properties: { name: 'Settings' } },
  create('settings', 'frame', 'page2', { name: 'Home screen', width: 390, height: 800 })
])

describe('exportGithubApp', () => {
  const files = exportGithubApp(twoScreens, { appName: 'My Shop App', basePath: '/my-shop/' })
  const paths = files.map((file) => file.path)

  it('writes a Vue component for each frame, with names that never collide', () => {
    expect(paths).toContain('src/components/HomeScreen.vue')
    expect(paths).toContain('src/components/HomeScreen2.vue')
  })

  it('shows every screen from App.vue', () => {
    const app = fileContent(files, 'src/App.vue')
    expect(app).toContain("import HomeScreen from './components/HomeScreen.vue'")
    expect(app).toContain("import HomeScreen2 from './components/HomeScreen2.vue'")
  })

  it('names the package after the app and serves from the base path', () => {
    expect(JSON.parse(fileContent(files, 'package.json')).name).toBe('my-shop-app')
    expect(fileContent(files, 'vite.config.ts')).toContain("base: '/my-shop/'")
  })

  it('carries the test and the Pages deploy pipelines', () => {
    const test = fileContent(files, '.github/workflows/test.yml')
    expect(test).toContain('pnpm lint')
    expect(test).toContain('pnpm type-check')
    expect(test).toContain('pnpm test')
    expect(test).toContain('pnpm build')
    expect(fileContent(files, '.github/workflows/deploy.yml')).toContain('deploy-pages')
  })

  it('tests that every screen renders', () => {
    expect(fileContent(files, 'src/screens.test.ts')).toContain('HomeScreen2')
  })

  it('refuses a file with no frame to build from', () => {
    expect(() => exportGithubApp(createDocument('doc', 'Doc', 'page'), { appName: 'x' })).toThrow(
      'no frames'
    )
  })
})
