import { buildDefaultImports, buildScreenList } from './frameworkShared.ts'
import type { FrameworkKit, GithubAppScreen } from './types.ts'

const buildApp = (screens: readonly GithubAppScreen[]): string =>
  [
    "import { useState } from 'react'",
    ...buildDefaultImports(screens, '.jsx'),
    '',
    ...buildScreenList(screens, 'Component'),
    '',
    'export default function App() {',
    '  const [current, setCurrent] = useState(0)',
    '  const Screen = screens[current].Component',
    '  return (',
    '    <>',
    '      {screens.length > 1 && (',
    '        <nav>',
    '          {screens.map((screen, index) => (',
    '            <button key={screen.title + index} onClick={() => setCurrent(index)}>',
    '              {screen.title}',
    '            </button>',
    '          ))}',
    '        </nav>',
    '      )}',
    '      <Screen />',
    '    </>',
    '  )',
    '}',
    ''
  ].join('\n')

const buildTest = (screens: readonly GithubAppScreen[]): string =>
  [
    "import { createElement } from 'react'",
    "import { renderToString } from 'react-dom/server'",
    "import { describe, expect, it } from 'vitest'",
    ...buildDefaultImports(screens, '.jsx'),
    '',
    'const screens = {',
    ...screens.map((screen) => `  ${screen.componentName},`),
    '}',
    '',
    "describe('screens', () => {",
    '  Object.entries(screens).forEach(([name, component]) => {',
    '    it(`renders ${name}`, () => {',
    "      expect(renderToString(createElement(component))).not.toBe('')",
    '    })',
    '  })',
    '})',
    ''
  ].join('\n')

/** React with TypeScript for the app and JSX for the components Designo writes. */
export const REACT_KIT: FrameworkKit = {
  codeTarget: 'react',
  hasTypeCheck: true,
  scripts: {
    dev: 'vite',
    build: 'tsc --noEmit && vite build',
    preview: 'vite preview',
    lint: 'eslint src',
    'type-check': 'tsc --noEmit',
    test: 'vitest run'
  },
  dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
  devDependencies: {
    '@types/react': '^19.0.0',
    '@types/react-dom': '^19.0.0',
    '@vitejs/plugin-react': '^5.0.0',
    eslint: '^9.0.0',
    'typescript-eslint': '^8.0.0',
    jsdom: '^27.0.0',
    typescript: '^5.9.0',
    vite: '^7.0.0',
    vitest: '^3.0.0'
  },
  entryPath: 'src/main.tsx',
  viteConfigImports: ["import react from '@vitejs/plugin-react'"],
  vitePlugins: ['react()'],
  viteConfigPath: 'vite.config.ts',
  languageFiles: [{ path: 'src/env.d.ts', content: '/// <reference types="vite/client" />\n' }],
  eslintConfig: [
    "import tseslint from 'typescript-eslint'",
    '',
    'export default tseslint.config(...tseslint.configs.recommended, {',
    "  files: ['**/*.{js,jsx,ts,tsx}'],",
    '  languageOptions: { parser: tseslint.parser }',
    '})',
    ''
  ].join('\n'),
  buildScreenFiles: (screens) => [
    {
      path: 'src/main.tsx',
      content: [
        "import { createRoot } from 'react-dom/client'",
        "import App from './App.tsx'",
        '',
        "createRoot(document.getElementById('app')!).render(<App />)",
        ''
      ].join('\n')
    },
    { path: 'src/App.tsx', content: buildApp(screens) },
    { path: 'src/screens.test.ts', content: buildTest(screens) }
  ]
}
