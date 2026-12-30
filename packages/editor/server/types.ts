import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  AccountStatus,
  AccountStore,
  AuthorizationCodeStore,
  AuthSettings,
  Clock,
  IdentityProvider,
  ImageUploadStore,
  OAuthStore,
  RateLimiter,
  ReplayGuard,
  ShareStore,
  GithubTokenStore
} from '@designo/auth'
import type { Rasterize } from '@designo/mcp'
import type { SyncHub } from '@designo/sync/server'

export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => void

interface ProductionServerBaseOptions {
  /** Where Designo files live; with sign-in on, each account gets a folder inside it. */
  dataDirectory: string
  /** Serves the built editor, which is public so the sign-in page can load. */
  serveStatic: RequestHandler
  /** The built editor's page, for the link preview of a shared file; left out, links have none. */
  indexHtml?: string
  clock?: Clock
  /** Draws screenshots for the MCP endpoint; left out, it renders in a child process. Tests replace it. */
  rasterize?: Rasterize
  /** The live rooms; left out, the server makes its own. Tests pass one to wait for its rooms to close. */
  syncHub?: SyncHub
}

interface SignInOffOptions {
  settings?: undefined
  identityProvider?: undefined
}

interface SignInOnOptions {
  settings: AuthSettings
  identityProvider: IdentityProvider
}

/** Sign-in is on when settings come with the provider that carries them out. */
export type ProductionServerOptions = ProductionServerBaseOptions &
  (SignInOffOptions | SignInOnOptions)

/** Everything the sign-in routes need, made once per server. */
export interface AuthContext {
  settings: AuthSettings
  identityProvider: IdentityProvider
  accountStore: AccountStore
  /** The view links owners have switched on. */
  shareStore: ShareStore
  /** The GitHub token each account pasted in Settings. */
  githubTokenStore: GithubTokenStore
  /** The picture uploads agents have asked for. */
  imageUploadStore: ImageUploadStore
  replayGuard: ReplayGuard
  clock: Clock
  /** Where Designo files live; each account's folder is inside it. */
  dataDirectory: string
  /** Agents that signed in through OAuth: the clients that registered and the grants approved. */
  oauthStore: OAuthStore
  authorizationCodes: AuthorizationCodeStore
  registrationLimiter: RateLimiter
  tokenLimiter: RateLimiter
  rasterize?: Rasterize
  /** The live rooms of open files: the files API and remote agents write through them. */
  syncHub: SyncHub
}

/** What a link preview shows of a shared file. */
export interface SharePreview {
  name: string
  /** The view link itself. */
  url: string
  imageUrl: string
}

/** What the consent page shows and sends back. */
export interface ConsentPageView {
  clientName: string
  /** Where the person is sent next, as scheme, host and port: enough to spot a wrong one. */
  redirectOrigin: string
  accountName: string
  accountEmail: string
  /** Hidden form fields: the authorization request and the CSRF token. */
  fields: Readonly<Record<string, string>>
}

/** One account as the admin screen sees it: nothing that identifies the person to Google. */
export interface AccountSummary {
  id: string
  email: string
  name: string
  status: AccountStatus
  /** ISO 8601. */
  createdAt: string
  isAdmin: boolean
}
