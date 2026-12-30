#!/usr/bin/env -S npx tsx
import path from 'node:path'
import { createAccountStore, isAuthEnabled, listOtherAccountFolders } from '@designo/auth'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { resolveToolDirectory } from './accountDirectory.ts'
import { createDesignoServer } from './server.ts'
import { createGithubTokenPublisher, createShortId, resolveDataDirectory } from '@designo/storage'

// With sign-in on, the account has to be right before the first tool call, so a wrong setting
// stops the server with a message instead of leaving an agent with tools that fail one by one.
const dataDirectory = await resolveToolDirectory(
  process.env,
  resolveDataDirectory(process.env)
).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  return process.exit(1)
})

// With sign-in on the tools work in one account's folder, which is named by its id.
const rootDirectory = resolveDataDirectory(process.env)
const server = createDesignoServer({
  dataDirectory,
  generateId: createShortId,
  canWriteToFolders: true,
  ...(process.env.DESIGNO_GITHUB_TOKEN
    ? { publishToGithub: createGithubTokenPublisher(process.env.DESIGNO_GITHUB_TOKEN) }
    : {}),
  ...(isAuthEnabled(process.env)
    ? {
        listLibraryOwners: () =>
          listOtherAccountFolders(
            createAccountStore(rootDirectory),
            rootDirectory,
            path.basename(dataDirectory)
          )
      }
    : {})
})

await server.connect(new StdioServerTransport())
