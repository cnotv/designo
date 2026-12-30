/** What the generated app is called and where its site is served from. */
export interface GithubAppOptions {
  /** The app's name, for the package and the page title. */
  appName: string
  /** Where the site lives on GitHub Pages: `/<repository>/`. Defaults to `/`. */
  basePath?: string
}
