import type { FrameworkKit, GithubAppScreen } from './types.ts'

const buildImports = (screens: readonly GithubAppScreen[]): string[] =>
  screens.map(
    (screen) =>
      `import { create${screen.componentName} } from './components/create${screen.componentName}.js'`
  )

const buildMain = (screens: readonly GithubAppScreen[]): string =>
  [
    ...buildImports(screens),
    '',
    'const screens = [',
    ...screens.map(
      (screen) =>
        `  { title: ${JSON.stringify(screen.title)}, create: create${screen.componentName} },`
    ),
    ']',
    '',
    "const root = document.getElementById('app')",
    "const nav = document.createElement('nav')",
    "const stage = document.createElement('div')",
    '',
    'const show = (index) => stage.replaceChildren(screens[index].create())',
    '',
    'if (screens.length > 1) {',
    '  screens.forEach((screen, index) => {',
    "    const button = document.createElement('button')",
    '    button.textContent = screen.title',
    "    button.addEventListener('click', () => show(index))",
    '    nav.append(button)',
    '  })',
    '  root.append(nav)',
    '}',
    'root.append(stage)',
    'show(0)',
    ''
  ].join('\n')

const buildTest = (screens: readonly GithubAppScreen[]): string =>
  [
    "import { describe, expect, it } from 'vitest'",
    ...buildImports(screens),
    '',
    'const screens = {',
    ...screens.map((screen) => `  ${screen.componentName}: create${screen.componentName},`),
    '}',
    '',
    "describe('screens', () => {",
    '  Object.entries(screens).forEach(([name, create]) => {',
    '    it(`builds ${name}`, () => {',
    '      expect(create()).toBeInstanceOf(HTMLElement)',
    '    })',
    '  })',
    '})',
    ''
  ].join('\n')

/** Plain JavaScript: no framework and no type check, only Vite. */
export const JS_KIT: FrameworkKit = {
  codeTarget: 'js',
  hasTypeCheck: false,
  scripts: {
    dev: 'vite',
    build: 'vite build',
    preview: 'vite preview',
    lint: 'eslint src',
    test: 'vitest run'
  },
  dependencies: {},
  devDependencies: {
    '@eslint/js': '^9.0.0',
    eslint: '^9.0.0',
    jsdom: '^27.0.0',
    vite: '^7.0.0',
    vitest: '^3.0.0'
  },
  entryPath: 'src/main.js',
  viteConfigImports: [],
  vitePlugins: [],
  viteConfigPath: 'vite.config.js',
  languageFiles: [],
  eslintConfig: [
    "import js from '@eslint/js'",
    '',
    'export default [',
    '  js.configs.recommended,',
    '  {',
    "    files: ['**/*.js'],",
    '    languageOptions: {',
    "      sourceType: 'module',",
    "      globals: { document: 'readonly', HTMLElement: 'readonly' }",
    '    }',
    '  }',
    ']',
    ''
  ].join('\n'),
  buildScreenFiles: (screens) => [
    { path: 'src/main.js', content: buildMain(screens) },
    { path: 'src/screens.test.js', content: buildTest(screens) }
  ]
}
