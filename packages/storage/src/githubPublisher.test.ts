import { describe, expect, it } from 'vitest'
import { createGithubTokenPublisher } from './githubPublisher.ts'

interface Call {
  method: string
  path: string
  body: Record<string, unknown>
  authorization: string
}

const respond = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status })

type Handler = (path: string) => boolean

const RESPONSES: readonly [Handler, unknown][] = [
  [(path) => path === '/user', { login: 'ada' }],
  [(path) => path === '/user/repos', { default_branch: 'main' }],
  [(path) => path.includes('/git/ref/'), { object: { sha: 'start-1' } }],
  [(path) => path.endsWith('/git/blobs'), { sha: 'blob' }],
  [(path) => path.endsWith('/git/trees'), { sha: 'tree-1' }],
  [(path) => path.endsWith('/git/commits'), { sha: 'commit-1' }]
]

const createFakeGithub = (failAt?: string) => {
  const calls: Call[] = []
  const fetchFunction = async (input: string, init: RequestInit = {}): Promise<Response> => {
    const path = new URL(input).pathname
    calls.push({
      method: init.method ?? 'GET',
      path,
      body: init.body ? JSON.parse(String(init.body)) : {},
      authorization: new Headers(init.headers).get('authorization') ?? ''
    })
    if (failAt === path) return respond({ message: 'Name already exists' }, 422)
    return respond(RESPONSES.find(([matches]) => matches(path))?.[1] ?? {})
  }
  return { calls, fetchFunction }
}

const request = {
  repositoryName: 'my-shop',
  description: 'Made with Designo',
  isPrivate: true,
  files: [
    { path: 'package.json', content: '{}' },
    { path: '.github/workflows/test.yml', content: 'name: Tests' }
  ]
}

describe('createGithubTokenPublisher', () => {
  it('creates the repository, then pushes every file as one commit on its main branch', async () => {
    const { calls, fetchFunction } = createFakeGithub()
    const result = await createGithubTokenPublisher('ghp_secret', fetchFunction)(request)
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'GET /user',
      'POST /user/repos',
      'GET /repos/ada/my-shop/git/ref/heads/main',
      'POST /repos/ada/my-shop/git/blobs',
      'POST /repos/ada/my-shop/git/blobs',
      'POST /repos/ada/my-shop/git/trees',
      'POST /repos/ada/my-shop/git/commits',
      'PATCH /repos/ada/my-shop/git/refs/heads/main'
    ])
    expect(calls.at(1)?.body).toMatchObject({ name: 'my-shop', private: true, auto_init: true })
    expect(calls.every((call) => call.authorization === 'Bearer ghp_secret')).toBe(true)
    expect(result).toEqual({
      owner: 'ada',
      repositoryUrl: 'https://github.com/ada/my-shop',
      pagesUrl: 'https://ada.github.io/my-shop/'
    })
  })

  it('says why GitHub refused, without the token', async () => {
    const { fetchFunction } = createFakeGithub('/user/repos')
    const failure = createGithubTokenPublisher('ghp_secret', fetchFunction)(request)
    await expect(failure).rejects.toThrow('Name already exists')
    await expect(failure).rejects.not.toThrow('ghp_secret')
  })
})
