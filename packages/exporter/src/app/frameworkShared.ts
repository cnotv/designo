import type { GithubAppScreen } from './types.ts'

/**
 * Imports each screen's default export from its component file.
 * @param screens - The screens of the app.
 * @param extension - The component file's extension, with its dot.
 * @returns One import line for each screen.
 */
export const buildDefaultImports = (
  screens: readonly GithubAppScreen[],
  extension: string
): string[] =>
  screens.map(
    (screen) =>
      `import ${screen.componentName} from './components/${screen.componentName}${extension}'`
  )

/**
 * The screens as a list of titles and components, shared by the Vue and React apps.
 * @param screens - The screens of the app.
 * @param componentKey - The property that holds the component.
 * @returns The lines of the array.
 */
export const buildScreenList = (
  screens: readonly GithubAppScreen[],
  componentKey: string
): string[] => [
  'const screens = [',
  ...screens.map(
    (screen) =>
      `  { title: ${JSON.stringify(screen.title)}, ${componentKey}: ${screen.componentName} },`
  ),
  ']'
]
