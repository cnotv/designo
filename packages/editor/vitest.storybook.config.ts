import { fileURLToPath } from 'node:url'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './.storybook/vite.config.ts'

// SwiftShader gives headless Chromium a WebGL2 context with no GPU, as on a CI runner.
const CHROMIUM_ARGUMENTS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']

export default mergeConfig(
  viteConfig,
  defineConfig({
    plugins: [storybookTest({ configDir: fileURLToPath(new URL('.storybook', import.meta.url)) })],
    test: {
      name: 'storybook',
      // Each worker is a browser page holding a whole editor; two fit beside everything else.
      maxWorkers: 2,
      browser: {
        enabled: true,
        headless: true,
        provider: playwright({
          launchOptions: {
            args: CHROMIUM_ARGUMENTS,
            // For a machine where Playwright's own Chromium cannot be downloaded.
            ...(process.env.STORYBOOK_CHROMIUM
              ? { executablePath: process.env.STORYBOOK_CHROMIUM }
              : {})
          }
        }),
        instances: [{ browser: 'chromium' }],
        screenshotDirectory: '__screenshots__'
      }
    }
  })
)
