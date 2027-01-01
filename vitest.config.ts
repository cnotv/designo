import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'packages/*/src/**/*.test.ts',
            'packages/*/server/**/*.test.ts',
            'scripts/**/*.test.ts',
            'documentation/src/**/*.test.ts'
          ]
        }
      },
      './packages/editor/vitest.storybook.config.ts'
    ]
  }
})
