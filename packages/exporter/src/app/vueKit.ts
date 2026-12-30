import { buildDefaultImports, buildScreenList } from './frameworkShared.ts'
import type { FrameworkKit, GithubAppScreen } from './types.ts'

const buildApp = (screens: readonly GithubAppScreen[]): string =>
  [
    '<script setup lang="ts">',
    "import { ref } from 'vue'",
    ...buildDefaultImports(screens, '.vue'),
    '',
    ...buildScreenList(screens, 'component'),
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

const buildTest = (screens: readonly GithubAppScreen[]): string =>
  [
    "import { mount } from '@vue/test-utils'",
    "import { describe, expect, it } from 'vitest'",
    ...buildDefaultImports(screens, '.vue'),
    '',
    'const screens = {',
    ...screens.map((screen) => `  ${screen.componentName},`),
    '}',
    '',
    "describe('screens', () => {",
    '  Object.entries(screens).forEach(([name, component]) => {',
    '    it(`renders ${name}`, () => {',
    "      expect(mount(component).html()).not.toBe('')",
    '    })',
    '  })',
    '})',
    ''
  ].join('\n')

/** Vue 3 with TypeScript. */
export const VUE_KIT: FrameworkKit = {
  codeTarget: 'vue',
  hasTypeCheck: true,
  scripts: {
    dev: 'vite',
    build: 'vue-tsc --noEmit && vite build',
    preview: 'vite preview',
    lint: 'eslint src',
    'type-check': 'vue-tsc --noEmit',
    test: 'vitest run'
  },
  dependencies: { vue: '^3.5.0' },
  devDependencies: {
    '@vitejs/plugin-vue': '^6.0.0',
    '@vue/test-utils': '^2.4.6',
    eslint: '^9.0.0',
    'eslint-plugin-vue': '^10.0.0',
    'typescript-eslint': '^8.0.0',
    jsdom: '^27.0.0',
    typescript: '^5.9.0',
    vite: '^7.0.0',
    vitest: '^3.0.0',
    'vue-tsc': '^3.0.0'
  },
  entryPath: 'src/main.ts',
  viteConfigImports: ["import vue from '@vitejs/plugin-vue'"],
  vitePlugins: ['vue()'],
  viteConfigPath: 'vite.config.ts',
  languageFiles: [
    {
      path: 'src/env.d.ts',
      content: [
        '/// <reference types="vite/client" />',
        "declare module '*.vue' {",
        "  import type { DefineComponent } from 'vue'",
        '  const component: DefineComponent<object, object, unknown>',
        '  export default component',
        '}',
        ''
      ].join('\n')
    }
  ],
  eslintConfig: [
    "import pluginVue from 'eslint-plugin-vue'",
    "import tseslint from 'typescript-eslint'",
    '',
    'export default tseslint.config(',
    '  ...tseslint.configs.recommended,',
    "  ...pluginVue.configs['flat/recommended'],",
    "  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser } } },",
    '  // Frame names come from the design, and one word is a fine name for a screen.',
    "  { files: ['src/components/**'], rules: { 'vue/multi-word-component-names': 'off' } }",
    ')',
    ''
  ].join('\n'),
  buildScreenFiles: (screens) => [
    {
      path: 'src/main.ts',
      content: [
        "import { createApp } from 'vue'",
        "import App from './App.vue'",
        '',
        "createApp(App).mount('#app')",
        ''
      ].join('\n')
    },
    { path: 'src/App.vue', content: buildApp(screens) },
    { path: 'src/screens.test.ts', content: buildTest(screens) }
  ]
}
