/** Another account's folder, whose shared libraries may be read. */
export interface AccountFolder {
  accountId: string
  name: string
  directory: string
}

/** Milliseconds since the epoch. Injected so tests control time. */
export type Clock = () => number

export type AccountStatus = 'pending' | 'approved' | 'blocked'

export interface Account {
  /** Random, made at creation. Names the account's folder; never Google's `sub` or the email. */
  id: string
  /** Google's `sub`: the stable key a sign-in is matched on. */
  subject: string
  /** Lower case. */
  email: string
  /** Whether Google vouched for the email the last time this account signed in. */
  emailVerified: boolean
  name: string
  status: AccountStatus
  /** ISO 8601. */
  createdAt: string
  /**
   * Raised by every sign-out. A session cookie carries the epoch it was made at and counts only
   * while it still matches, so signing out ends every session of the account, copies included.
   */
  sessionEpoch: number
}

/** What the identity provider says about the person who just signed in. */
export interface VerifiedIdentity {
  subject: string
  email: string
  emailVerified: boolean
  name: string
}

export interface AuthSettings {
  googleClientId: string
  googleClientSecret: string
  /** Origin only, without a trailing slash. */
  publicUrl: string
  /** False only for http://localhost, so development works without TLS. */
  secureCookies: boolean
  sessionSecret: string
  /** Lower case. */
  adminEmails: readonly string[]
  /** Lower case. */
  autoApproveEmails: readonly string[]
  /** Lower case, without a leading `@`. */
  autoApproveDomains: readonly string[]
}

/** The rules that decide a new account's first status. */
export type ApprovalRules = Pick<
  AuthSettings,
  'adminEmails' | 'autoApproveEmails' | 'autoApproveDomains'
>

/** The one-off values a sign-in attempt needs back when Google redirects the person home. */
export interface AuthorizationChecks {
  state: string
  nonce: string
  codeVerifier: string
}

export interface AuthorizationRequest extends AuthorizationChecks {
  /** Where to send the browser. */
  url: string
}

/** Where sign-in comes from. Google is the only implementation; tests inject a fake. */
export interface IdentityProvider {
  /**
   * Builds the redirect to the provider with a fresh state, nonce and PKCE verifier.
   * @returns The URL and the values to check when the person comes back.
   */
  createAuthorizationRequest: () => Promise<AuthorizationRequest>
  /**
   * Completes a sign-in: checks the callback against what was sent and returns who signed in.
   * @param callbackUrl - The full URL the provider redirected to, query included.
   * @param checks - The values `createAuthorizationRequest` returned for this attempt.
   * @returns The verified identity; rejects if anything does not check out.
   */
  exchangeCallback: (callbackUrl: URL, checks: AuthorizationChecks) => Promise<VerifiedIdentity>
}

export interface GoogleIdentityProviderOptions {
  clientId: string
  clientSecret: string
  /** `<public url>/auth/google/callback`, as registered with Google. */
  redirectUri: string
  /** Only tests set this: a stand-in for Google that speaks OpenID Connect. */
  issuer?: string
  /** Only tests set this: lets the stand-in issuer be plain http. */
  allowInsecureIssuer?: boolean
}

export interface SessionClaims {
  accountId: string
  /** The account's `sessionEpoch` when the session began. */
  epoch: number
  /** Epoch milliseconds. */
  expiresAt: number
}

export interface LoginAttempt extends AuthorizationChecks {
  /** A same-site path to go back to after sign-in, such as an agent's authorization request. */
  returnTo?: string
  /** Epoch milliseconds. */
  expiresAt: number
}

export interface ReplayGuard {
  /**
   * Marks a sign-in attempt as used.
   * @param state - The attempt's state value.
   * @param expiresAt - When the attempt dies anyway, so the guard can forget it.
   * @returns False when the attempt was already used.
   */
  consume: (state: string, expiresAt: number) => boolean
}

export interface CookieOptions {
  maxAgeSeconds: number
  secure: boolean
  path: string
}

export interface AccountStore {
  list: () => Promise<readonly Account[]>
  findById: (accountId: string) => Promise<Account | undefined>
  /** More than one account can share an email, so this returns every match. */
  findByEmail: (email: string) => Promise<readonly Account[]>
  /**
   * Records a sign-in: creates the account on the first one, refreshes email and name after.
   * @param identity - The verified identity from the provider.
   * @param rules - Decide the first status. A later sign-in changes it only to approve an admin.
   * @param now - The current time, for `createdAt`.
   * @returns The account as stored.
   */
  signIn: (identity: VerifiedIdentity, rules: ApprovalRules, now: number) => Promise<Account>
  /**
   * Ends every session of an account by raising its session epoch.
   * @param accountId - The account that signed out.
   * @returns Nothing; an unknown account is ignored.
   */
  revokeSessions: (accountId: string) => Promise<void>
  /**
   * Sets the status an admin chose. The session epoch stays: the server reads the status on every
   * request, so a block takes effect at once and the person sees that they are blocked.
   * @param accountId - The account to change.
   * @param status - The new status.
   * @returns The account as stored, or undefined when there is no such account.
   */
  setStatus: (accountId: string, status: AccountStatus) => Promise<Account | undefined>
}

/** A view link: whoever holds the token may look at one file of one account. */
export interface Share {
  token: string
  accountId: string
  fileId: string
}

export interface ShareStore {
  findByToken: (token: string) => Promise<Share | undefined>
  findByFile: (accountId: string, fileId: string) => Promise<Share | undefined>
  /** Answers the file's link, making one when it has none. */
  enable: (accountId: string, fileId: string) => Promise<Share>
  disable: (accountId: string, fileId: string) => Promise<void>
}

/** The GitHub token each account pasted in Settings, for publishing a generated app. */
export interface GithubTokenStore {
  find: (accountId: string) => Promise<string | undefined>
  save: (accountId: string, token: string) => Promise<void>
  remove: (accountId: string) => Promise<void>
}

/** The uploads agents have asked for and not made yet. */
export interface ImageUploadStore {
  /**
   * Makes a single-use token that lives for five minutes.
   * @param accountId - The account the picture will belong to.
   * @returns The token, in the clear; only its hash is kept.
   */
  issue: (accountId: string) => string
  /** Spends a token: the account it was made for, or undefined when it is unknown, used or late. */
  redeem: (token: string) => string | undefined
}
