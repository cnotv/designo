import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const serverEntry = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'createProductionServer.ts'
)

// The container runs the server's TypeScript in plain Node, not through Vite, so an import only a
// bundler understands (such as `?raw`) passes every other test and stops the server from starting.
describe('the production server in plain Node', () => {
  it('loads every module it imports', async () => {
    const run = promisify(execFile)
    const loaded = await run(process.execPath, [
      '--input-type=module',
      '--eval',
      `await import(${JSON.stringify(serverEntry)}); console.log('loaded')`
    ])
    expect(loaded.stdout.trim()).toBe('loaded')
  }, 30_000)
})
