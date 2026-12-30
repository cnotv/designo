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

describe('exportGithubApp for Vue', () => {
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

describe('exportGithubApp for React', () => {
  const files = exportGithubApp(twoScreens, { appName: 'Shop', framework: 'react' })
  const paths = files.map((file) => file.path)

  it('writes a component and its stylesheet for each frame', () => {
    expect(paths).toContain('src/components/HomeScreen.jsx')
    expect(paths).toContain('src/components/HomeScreen2.css')
    expect(paths.some((path) => path.endsWith('.vue'))).toBe(false)
  })

  it('builds with Vite and the React plugin, and type-checks', () => {
    const manifest = JSON.parse(fileContent(files, 'package.json'))
    expect(manifest.dependencies.react).toBeDefined()
    expect(manifest.devDependencies['@vitejs/plugin-react']).toBeDefined()
    expect(manifest.scripts['type-check']).toBeDefined()
    expect(fileContent(files, 'index.html')).toContain('/src/main.tsx')
  })

  it('shows every screen from App and renders each in a test', () => {
    expect(fileContent(files, 'src/App.tsx')).toContain(
      "import HomeScreen2 from './components/HomeScreen2.jsx'"
    )
    expect(fileContent(files, 'src/screens.test.ts')).toContain('renderToString')
  })

  it('runs the type check in the test pipeline', () => {
    expect(fileContent(files, '.github/workflows/test.yml')).toContain('pnpm type-check')
  })
})

describe('exportGithubApp for plain JavaScript', () => {
  const files = exportGithubApp(twoScreens, { appName: 'Shop', framework: 'js' })
  const paths = files.map((file) => file.path)

  it('writes a function and its stylesheet for each frame', () => {
    expect(paths).toContain('src/components/createHomeScreen.js')
    expect(paths).toContain('src/components/HomeScreen2.css')
  })

  it('needs no framework and no type check', () => {
    const manifest = JSON.parse(fileContent(files, 'package.json'))
    expect(manifest.dependencies ?? {}).toEqual({})
    expect(manifest.scripts['type-check']).toBeUndefined()
    expect(fileContent(files, '.github/workflows/test.yml')).not.toContain('type-check')
    expect(paths).not.toContain('tsconfig.json')
    expect(fileContent(files, 'index.html')).toContain('/src/main.js')
  })

  it('mounts the screens from main.js and tests that each builds', () => {
    expect(fileContent(files, 'src/main.js')).toContain(
      "import { createHomeScreen2 } from './components/createHomeScreen2.js'"
    )
    expect(fileContent(files, 'src/screens.test.js')).toContain('createHomeScreen2')
  })
})
