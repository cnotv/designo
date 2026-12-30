import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createGithubTokenStore } from './githubTokenStore.ts'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'designo-github-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('GitHub token store', () => {
  it('has no token until one is saved', async () => {
    expect(await createGithubTokenStore(directory).find('ada')).toBeUndefined()
  })

  it('keeps one token for each account, across restarts, readable only by the server', async () => {
    const writer = createGithubTokenStore(directory)
    await Promise.all([writer.save('ada', 'ghp_ada'), writer.save('bob', 'ghp_bob')])
    const store = createGithubTokenStore(directory)
    expect(await store.find('ada')).toBe('ghp_ada')
    expect(await store.find('bob')).toBe('ghp_bob')
    expect((await stat(path.join(directory, 'github-tokens.json'))).mode & 0o777).toBe(0o600)
  })

  it('replaces a token and forgets one on request', async () => {
    const store = createGithubTokenStore(directory)
    await store.save('ada', 'old')
    await store.save('ada', 'new')
    expect(await store.find('ada')).toBe('new')
    await store.remove('ada')
    expect(await store.find('ada')).toBeUndefined()
    expect(await readFile(path.join(directory, 'github-tokens.json'), 'utf8')).not.toContain('new')
  })
})
