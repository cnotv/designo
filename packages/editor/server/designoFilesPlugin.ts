import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { resolveDataDirectory } from '@designo/storage'
import { createSyncHub } from '@designo/sync/server'
import type { Plugin } from 'vite'
import { FILES_ROUTE, FOLDERS_ROUTE, handleFilesRequest, pathAfterFilesRoute } from './filesApi.ts'
import { handleLocalGithubRoute, isGithubRoute } from './githubRoutes.ts'
import { handleSyncUpgrade, isSyncUpgrade } from './syncRoute.ts'

/**
 * Serves the Designo files and their live connections, so the dev editor shows an agent's edits
 * live and two tabs edit together. The production server answers the same routes the same way.
 * @returns The Vite plugin.
 */
export const designoFilesPlugin = (): Plugin => ({
  name: 'designo-files',
  configureServer: (server) => {
    const dataDirectory = resolveDataDirectory(process.env)
    const syncHub = createSyncHub()
    // Publishing an app: a route of its own, since it lives under the files route's path.
    server.middlewares.use((request, response, next) => {
      const pathname = (request.url ?? '').split('?')[0] ?? ''
      if (!isGithubRoute(pathname)) {
        next()
        return
      }
      void handleLocalGithubRoute(dataDirectory, request, response, pathname)
    })
    // Connect strips the mount path, so the handler sees only what follows the route.
    server.middlewares.use(FILES_ROUTE, (request, response) => {
      void handleFilesRequest(dataDirectory, request, response, request.url ?? '', {
        applyBatch: syncHub.applyOperations
      })
    })
    // A folder's list, `/api/folders/<folder>/files`, is the files list scoped to that folder.
    server.middlewares.use(FOLDERS_ROUTE, (request, response) => {
      void handleFilesRequest(
        dataDirectory,
        request,
        response,
        pathAfterFilesRoute(`${FOLDERS_ROUTE}${request.url ?? ''}`),
        { applyBatch: syncHub.applyOperations }
      )
    })
    // Vite's own hot reload connects on the same server, so other upgrades are left to it.
    server.httpServer?.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      if (!isSyncUpgrade(request)) return
      handleSyncUpgrade(syncHub, () => Promise.resolve(dataDirectory), {
        request,
        socket,
        head
      }).catch(() => socket.destroy())
    })
    server.httpServer?.on('close', () => void syncHub.close())
  }
})
