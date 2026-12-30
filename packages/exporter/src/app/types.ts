import type { CodeFile, CodeTarget } from '../types.ts'

/** The frameworks a generated app can be built with. */
export type GithubAppFramework = 'vue' | 'react' | 'js'

/** What the generated app is called, what it is built with and where its site is served from. */
export interface GithubAppOptions {
  /** The app's name, for the package and the page title. */
  appName: string
  /** Vue 3, React or plain JavaScript. Defaults to Vue. */
  framework?: GithubAppFramework
  /** Where the site lives on GitHub Pages: `/<repository>/`. Defaults to `/`. */
  basePath?: string
}

/** One frame of the design, built as one component of the app. */
export interface GithubAppScreen {
  nodeId: string
  /** PascalCase and unique, so two frames never share a file. */
  componentName: string
  title: string
}

/** Everything that differs between the frameworks, so the shared project is written once. */
export interface FrameworkKit {
  codeTarget: CodeTarget
  /** Whether the project is TypeScript, and so has a type check. */
  hasTypeCheck: boolean
  scripts: Readonly<Record<string, string>>
  dependencies: Readonly<Record<string, string>>
  devDependencies: Readonly<Record<string, string>>
  /** The entry script the page loads, such as `src/main.ts`. */
  entryPath: string
  /** Lines to put above the Vite config's export, and the plugins it lists. */
  viteConfigImports: readonly string[]
  vitePlugins: readonly string[]
  viteConfigPath: string
  /** The language and type files of the project, besides the config. */
  languageFiles: readonly CodeFile[]
  eslintConfig: string
  /** The files that follow from the screens: the app, the entry and the test. */
  buildScreenFiles: (screens: readonly GithubAppScreen[]) => CodeFile[]
}
