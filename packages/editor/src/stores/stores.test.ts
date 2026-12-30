import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCanvasInteractionStore } from './canvasInteraction.ts'
import { useEditorStore } from './editor.ts'
import { useExportStore } from './export.ts'
import { useFilesStore } from './files.ts'
import { useRouteStore } from './route.ts'
import { disposeWorkspaceStores } from './workspace.ts'

// The stores run without a browser: no text engine to shape with, no canvas to measure on.
vi.mock('../rendering/text/sharedTextEngine.ts', () => ({
  getSharedTextRuntime: () => ({
    engine: { getLayout: () => undefined, subscribe: () => () => undefined }
  })
}))
vi.mock('../rendering/fallbackText.ts', () => ({ measureFallbackTextBox: () => undefined }))
// Nor a sync server: an open file stays off the live connection and is saved over HTTP.
vi.mock('../composables/useLiveFile.ts', async () => {
  const { ref } = await import('vue')
  return {
    useLiveFile: () => ({
      isLive: ref(false),
      presence: ref([]),
      apply: () => undefined,
      current: () => undefined,
      updatePresence: () => undefined,
      presenceUser: () => ({ name: 'Guest', color: '#000000', kind: 'person' })
    })
  }
})

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// A page address, with just the parts of the browser that the route touches.
const stubAddress = (pathname = '/files') => {
  const location = { href: `https://designo.test${pathname}`, pathname, search: '' }
  const write = (_state: unknown, _title: string, href: string): void => {
    const url = new URL(href)
    Object.assign(location, { href, pathname: url.pathname, search: url.search })
  }
  const history = { pushState: vi.fn(write), replaceState: vi.fn(write) }
  vi.stubGlobal('window', {
    location,
    history,
    addEventListener: () => undefined,
    removeEventListener: () => undefined
  })
  return { location, history }
}

const FIRST_SAMPLE_ID = 'file-3f9a1c2e'

// With no server answering, the files fall back to the bundled samples.
const openDemo = async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>', { status: 200 })))
  const files = useFilesStore()
  await vi.waitFor(() => expect(files.isDemo).toBe(true))
  return files
}

// The samples, with the address on one of them.
const openDemoFile = async (fileId = FIRST_SAMPLE_ID) => {
  stubAddress(`/files/${fileId}`)
  const files = await openDemo()
  await vi.waitFor(() => expect(files.activeDocument?.id).toBe(fileId))
  return files
}

beforeEach(() => {
  setActivePinia(createPinia())
  stubAddress()
})

afterEach(() => {
  disposeWorkspaceStores()
  vi.unstubAllGlobals()
})

describe('route store', () => {
  it('moves to the chat and back to the list inside the page', () => {
    const { location, history } = stubAddress('/files')
    const route = useRouteStore()
    route.openChat()
    expect([route.isChat, location.pathname]).toEqual([true, '/chat'])
    route.openList()
    expect([route.isChat, route.fileId, location.pathname]).toEqual([false, undefined, '/files'])
    expect(history.pushState).toHaveBeenCalledTimes(2)
  })

  it('opens the chat on a conversation and names the one shown in the address', () => {
    const { location, history } = stubAddress('/files/file-a')
    const route = useRouteStore()
    route.openChat('chat-1')
    expect([route.chatId, location.search]).toEqual(['chat-1', '?chat=chat-1'])
    route.showChat('chat-2')
    expect([route.chatId, location.search]).toEqual(['chat-2', '?chat=chat-2'])
    expect([history.pushState, history.replaceState].map((call) => call.mock.calls.length)).toEqual(
      [1, 1]
    )
  })
})

describe('files store', () => {
  it('keeps the real files and reconnects when the server drops for a moment', async () => {
    const list = [{ id: 'file-a', name: 'Real', nodeCount: 1, updatedAt: 5 }]
    const answers = [
      () => Promise.resolve(jsonResponse(list)),
      () => Promise.reject(new Error('restarting')),
      () => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })),
      () => Promise.resolve(jsonResponse(list))
    ]
    const fetchMock = vi.fn((url: string) =>
      url === '/api/files'
        ? (answers.shift() ?? answers[0] ?? (() => Promise.resolve(jsonResponse(list))))()
        : Promise.resolve(new Response('{}', { status: 404 }))
    )
    vi.stubGlobal('fetch', fetchMock)
    const files = useFilesStore()
    await vi.waitFor(() => expect(files.documentSummaries[0]?.name).toBe('Real'))
    await vi.waitFor(() => expect(files.isReconnecting).toBe(true), { timeout: 5000 })
    await vi.waitFor(() => expect(files.isReconnecting).toBe(false), { timeout: 5000 })
    expect(files.isDemo).toBe(false)
    expect(files.documentSummaries[0]?.name).toBe('Real')
  })

  it('opens the file its address names and follows a switch', async () => {
    const files = await openDemoFile()
    const created = (await files.createFile('Other')) ?? ''
    files.selectFile(FIRST_SAMPLE_ID)
    await vi.waitFor(() => expect(files.activeDocument?.id).toBe(FIRST_SAMPLE_ID))
    files.selectFile(created)
    await vi.waitFor(() => expect(files.activeDocument?.id).toBe(created))
    expect(window.location.pathname).toBe(`/files/${created}`)
  })

  it('opens a linked server file and no other', async () => {
    stubAddress('/files/file-b')
    const list = ['file-a', 'file-b'].map((id) => ({ id, name: id, nodeCount: 1, updatedAt: 0 }))
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url === '/api/files' ? jsonResponse(list) : new Response('{}', { status: 404 })
      )
    )
    vi.stubGlobal('fetch', fetchMock)
    const files = useFilesStore()
    await vi.waitFor(() => expect(files.selectedFileId).toBe('file-b'))
    expect(fetchMock).toHaveBeenCalledWith('/api/files/file-b')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/files/file-a')
  })

  it('creates a file on the server', async () => {
    const existing = { id: 'file-old', name: 'Untitled', nodeCount: 1, updatedAt: 0 }
    const created = { id: 'file-new', name: 'Untitled 2', nodeCount: 1, updatedAt: 0 }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return Promise.resolve(jsonResponse({ fileId: 'file-new' }, 201))
      if (url === '/api/files') return Promise.resolve(jsonResponse([existing, created]))
      return Promise.resolve(new Response('{}', { status: 404 }))
    })
    vi.stubGlobal('fetch', fetchMock)
    const files = useFilesStore()
    await vi.waitFor(() => expect(files.documentSummaries).toHaveLength(2))
    expect(await files.createFile()).toBe('file-new')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/files',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ name: 'Untitled 3' }) })
    )
  })

  it('saves a rename to the server as an operation on that file', async () => {
    const listed = [
      { id: 'file-a', name: 'One', nodeCount: 1, updatedAt: 0 },
      { id: 'file-b', name: 'Two', nodeCount: 1, updatedAt: 0 }
    ]
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url === '/api/files' ? jsonResponse(listed) : new Response('{}', { status: 404 })
      )
    )
    vi.stubGlobal('fetch', fetchMock)
    const files = useFilesStore()
    await vi.waitFor(() => expect(files.documentSummaries).toHaveLength(2))
    files.renameFile('file-b', 'Poster')
    expect(files.documentSummaries[1]?.name).toBe('Poster')
    await vi.waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/files/file-b/operations',
        expect.objectContaining({
          body: JSON.stringify({ operations: [{ kind: 'renameDocument', name: 'Poster' }] })
        })
      )
    )
  })

  it('flags a refused visitor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Sign in' }, 401)))
    const files = useFilesStore()
    await vi.waitFor(() => expect(files.accessRefused).toBe(true))
  })
})

describe('editor store', () => {
  it('opens on the page its link names', async () => {
    await openDemoFile()
    const second = useEditorStore().pages[1]?.id ?? ''
    disposeWorkspaceStores()
    setActivePinia(createPinia())
    const { location } = stubAddress(`/files/${FIRST_SAMPLE_ID}`)
    Object.assign(location, { search: `?page=${second}` })
    await openDemo()
    const editor = useEditorStore()
    await vi.waitFor(() => expect(editor.activePageId).toBe(second))
    expect(editor.isAllPages).toBe(false)
  })
})

describe('workspace stores', () => {
  it('start again empty after the workspace closes', async () => {
    await openDemoFile()
    useEditorStore().setTool('rectangle')
    useCanvasInteractionStore()
    useExportStore()

    disposeWorkspaceStores()
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => undefined)))

    expect(useFilesStore().documentSummaries).toEqual([])
    expect(useEditorStore().tool).toBe('hand')
  })
})
