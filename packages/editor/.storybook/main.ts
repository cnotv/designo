import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/vue3-vite'

// The hosted Storybook is reached by its address only, so search engines are kept out.
const hideFromSearch = (head: string | undefined): string =>
  `${head ?? ''}<meta name="robots" content="noindex">`

const config: StorybookConfig = {
  managerHead: hideFromSearch,
  previewHead: hideFromSearch,
  stories: ['../src/Welcome.mdx', '../src/**/*.stories.ts'],
  addons: ['@storybook/addon-docs', '@storybook/addon-vitest', '@storybook/addon-a11y'],
  framework: {
    name: '@storybook/vue3-vite',
    options: {
      builder: { viteConfigPath: fileURLToPath(new URL('./vite.config.ts', import.meta.url)) }
    }
  },
  core: { disableTelemetry: true }
}

export default config
