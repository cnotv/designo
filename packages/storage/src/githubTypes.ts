/** One file to push, with a path relative to the repository's root. */
export interface GithubPushFile {
  path: string
  content: string
}

/** What is needed to publish files as a new GitHub repository. */
export interface GithubPublishRequest {
  /** A GitHub token that may create repositories and write their contents. */
  token: string
  repositoryName: string
  description: string
  isPrivate: boolean
  files: readonly GithubPushFile[]
}

/** Where the new repository lives. */
export interface GithubPublishResult {
  owner: string
  repositoryUrl: string
  /** The address GitHub Pages serves the site at, once its workflow has run. */
  pagesUrl: string
}

/**
 * A way to publish files as a GitHub repository. A token, an OAuth app or a server key each
 * implement it, so the editor and the MCP server do not depend on how the person signed in.
 */
export type GithubPublisher = (request: GithubPublishRequest) => Promise<GithubPublishResult>

export type FetchFunction = (input: string, init?: RequestInit) => Promise<Response>
