---
sidebar_position: 3
---

# Auth (`@designo/auth`)

`@designo/auth` holds the account logic of a self-hosted Designo: who may sign in, who is
approved, view links, session cookies, Google sign-in and the OAuth server that lets an agent
connect. It has **no HTTP**; the editor's production server (`packages/editor/server/`) wires it to
routes.

Sign-in is off unless `DESIGNO_AUTH=google` is set. With it off, nothing here is read and the data
directory works as before.

## What it does

- **Settings**: `loadAuthSettings` reads every sign-in variable in one place and names any that are
  missing or invalid, never their values.
- **Accounts**: `createAccountStore` keeps `accounts.json` in the data folder. Each account's
  designs live in a folder of their own, so `@designo/core` never knows accounts exist.
- **Approval**: `decideInitialStatus` and `decideStatusOnSignIn` apply the approval rules; an admin
  can approve others.
- **Sessions**: `createSessionValue`, `signValue` and `verifySignedValue` produce signed, expiring
  cookies; `createReplayGuard` and `safeReturnPath` guard the sign-in round trip.
- **Identity providers**: `createGoogleIdentityProvider` and a fake one for tests
  (`@designo/auth/testing`).
- **View links**: `createShareStore` keeps `shares.json`.
- **Picture uploads**: `createImageUploadStore` keeps, in memory, the single-use tokens an agent sends
  one picture with.
- **Agent connections** (`oauth/`): an OAuth 2.1 style server in pieces: `createOAuthStore` (clients,
  grants, tokens, `oauth.json`), `createAuthorizationCodeStore`, PKCE checks
  (`verifyCodeChallengeS256`), redirect URI rules, a consent token, a rate limiter and token
  hashing. Tokens are stored hashed.

## How it works

```
browser ─▶ route (editor server) ─▶ identity provider ─▶ VerifiedIdentity
                                        │ approval rules ─▶ Account { status }
                                        └ signed session cookie
agent ─▶ register / authorize (PKCE, consent) ─▶ access + refresh token ─▶ /mcp
```

Every store opens a file, validates it against a zod schema on each read, and writes through one
queue so two sign-ins cannot lose each other's work.

## Libraries

| Library         | Used for                                              |
| --------------- | ----------------------------------------------------- |
| `jose`          | Verifying the identity provider's signed tokens       |
| `openid-client` | The Google OpenID Connect flow                        |
| `zod`           | The schemas of every file and of the settings         |
| `node:crypto`   | Random ids and tokens, hashing, constant-time compare |

## Use it on its own

```ts
import { createAccountStore, decideInitialStatus, loadAuthSettings } from '@designo/auth'

const settings = loadAuthSettings(process.env) // undefined when DESIGNO_AUTH is not set
const accounts = createAccountStore('/srv/designo-data')
// Combine with an identity provider: createGoogleIdentityProvider(settings) in production,
// createFakeIdentityProvider from '@designo/auth/testing' in tests.
```

```sh
pnpm vitest run packages/auth
```

See [self-hosting](../guides/self-hosting.md) for the environment variables.

## Where it is used

`packages/editor/server/` (`authRoutes.ts`, `oauthRoutes.ts`, `shareRoutes.ts`, `adminRoutes.ts`,
`tokenRoutes.ts`, `imageUploadRoute.ts`) and the MCP server, which resolves a token to its account folder.

## Known limits

- Google is the only identity provider.
- It keeps accounts in JSON files, which suits a few people on one server, not a large tenant.
