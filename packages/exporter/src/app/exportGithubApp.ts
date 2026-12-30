import { getChildren, getDesignPages, type DesignDocument } from '@designo/core'
import type { CodeFile } from '../types.ts'
import { toPascalCase } from '../code/codeTree.ts'
import { exportNodeToCode } from '../code/exportCode.ts'
import { buildPipelineFiles, buildProjectFiles } from './appTemplates.ts'
import type { GithubAppOptions } from './types.ts'

interface Screen {
  nodeId: string
  componentName: string
  title: string
}

const getFrames = (document: DesignDocument) =>
  getDesignPages(document).flatMap((page) =>
    getChildren(document, page.id).filter((node) => node.type === 'frame')
  )

// A second frame with the same name gets a number, so two components never share a file.
const getScreens = (document: DesignDocument): Screen[] =>
  getFrames(document).reduce<Screen[]>((screens, frame) => {
    const base = toPascalCase(frame.name || 'Screen')
    const taken = screens.filter((screen) => screen.componentName.replace(/\d+$/, '') === base)
    const componentName = taken.length === 0 ? base : `${base}${taken.length + 1}`
    return [...screens, { nodeId: frame.id, componentName, title: frame.name || 'Screen' }]
  }, [])

const buildAppComponent = (screens: readonly Screen[]): string =>
  [
    '<script setup lang="ts">',
    "import { ref } from 'vue'",
    ...screens.map(
      (screen) => `import ${screen.componentName} from './components/${screen.componentName}.vue'`
    ),
    '',
    'const screens = [',
    ...screens.map(
      (screen) =>
        `  { title: ${JSON.stringify(screen.title)}, component: ${screen.componentName} },`
    ),
    ']',
    'const current = ref(0)',
    '</script>',
    '',
    '<template>',
    '  <nav v-if="screens.length > 1">',
    '    <button v-for="(screen, index) in screens" :key="screen.title + index" @click="current = index">',
    '      {{ screen.title }}',
    '    </button>',
    '  </nav>',
    '  <component :is="screens[current].component" />',
    '</template>',
    ''
  ].join('\n')

const buildScreensTest = (screens: readonly Screen[]): string =>
  [
    "import { mount } from '@vue/test-utils'",
    "import { describe, expect, it } from 'vitest'",
    ...screens.map(
      (screen) => `import ${screen.componentName} from './components/${screen.componentName}.vue'`
    ),
    '',
    'const screens = {',
    ...screens.map((screen) => `  ${screen.componentName},`),
    '}',
    '',
    "describe('screens', () => {",
    '  Object.entries(screens).forEach(([name, component]) => {',
    '    it(`renders ${name}`, () => {',
    '      expect(mount(component).html()).not.toBe("")',
    '    })',
    '  })',
    '})',
    ''
  ].join('\n')

/**
 * Turns a design into a Vite, Vue 3 and TypeScript project: a component for every frame on a
 * design page, an App that switches between them, a test that renders each, and the GitHub
 * Actions workflows that check and deploy it.
 * @param document - The document, with masters resolved.
 * @param options - The app's name and where its site is served from.
 * @returns The project's files, ready to push.
 * @throws {Error} When the document has no frames.
 */
export const exportGithubApp = (
  document: DesignDocument,
  options: GithubAppOptions
): CodeFile[] => {
  const screens = getScreens(document)
  if (screens.length === 0) throw new Error('The file has no frames to build an app from')
  const components = screens.flatMap((screen) =>
    exportNodeToCode(document, screen.nodeId, 'vue').map((file) => ({
      path: `src/components/${screen.componentName}.vue`,
      content: file.content
    }))
  )
  return [
    ...buildProjectFiles(options.appName, options.basePath ?? '/'),
    ...buildPipelineFiles(),
    { path: 'src/App.vue', content: buildAppComponent(screens) },
    { path: 'src/screens.test.ts', content: buildScreensTest(screens) },
    ...components
  ]
}
