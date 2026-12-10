import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCanvasInteractionStore } from './canvasInteraction.ts'
import { useEditorStore } from './editor.ts'
import { useExportStore } from './export.ts'
import { useFilesStore } from './files.ts'
import { useLibrariesStore } from './libraries.ts'
import { useRouteStore } from './route.ts'
import { useUploadedFontsStore } from './uploadedFonts.ts'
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
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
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
  it('opens the file its address names and follows a switch', async () => {
    const files = await openDemoFile('file-8b41d07a')
    files.selectFile('file-c52e96f4')
    await vi.waitFor(() => expect(files.activeDocument?.id).toBe('file-c52e96f4'))
    expect(window.location.pathname).toBe('/files/file-c52e96f4')
    expect(window.history.pushState).toHaveBeenCalledTimes(1)
  })

  it('says a linked file is missing and shows the list instead', async () => {
    const { location, history } = stubAddress('/files/gone')
    const files = await openDemo()
    expect(files.selectedFileId).toBeUndefined()
    expect(files.saveError).toBe('This link names a file that does not exist')
    expect(location.pathname).toBe('/files')
    expect(history.replaceState).toHaveBeenCalledTimes(1)
  })

  it('lets go of the open file when the list shows, keeping its edits in the demo', async () => {
    const files = await openDemoFile()
    files.renameFile(FIRST_SAMPLE_ID, 'Kept')
    useRouteStore().openList()
    await vi.waitFor(() => expect(files.activeDocument).toBeUndefined())
    expect(files.selectedFileId).toBeUndefined()
    expect(files.documentSummaries.find((summary) => summary.id === FIRST_SAMPLE_ID)?.name).toBe(
      'Kept'
    )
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
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/files/file-b'))
    expect(files.selectedFileId).toBe('file-b')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/files/file-a')
  })

  it('lists the bundled samples when no server answers, with none open', async () => {
    const files = await openDemo()
    expect(files.documentSummaries).toHaveLength(12)
    expect(files.activeDocument).toBeUndefined()
  })

  it('creates numbered untitled files in the demo, or one named as asked', async () => {
    const files = await openDemo()
    await files.createFile()
    await files.createFile()
    await files.createFile('Jane Doe CV')
    expect(files.documentSummaries.map((summary) => summary.name).slice(-3)).toEqual([
      'Untitled',
      'Untitled 2',
      'Jane Doe CV'
    ])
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

  it('renames a file in the demo, and ignores a blank name', async () => {
    const files = await openDemoFile()
    const [first] = files.documentSummaries
    files.renameFile(first?.id ?? '', '  Poster ')
    expect(files.documentSummaries[0]?.name).toBe('Poster')
    expect(files.activeDocument?.name).toBe('Poster')
    files.renameFile(first?.id ?? '', '   ')
    expect(files.documentSummaries[0]?.name).toBe('Poster')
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
  it('applies an edit to the open file and undoes it', async () => {
    const files = await openDemoFile()
    const editor = useEditorStore()
    // A file with several pages opens on all of them, which takes no edits.
    editor.showPage(editor.pages[0]?.id ?? '')
    const first = Object.values(editor.document?.nodes ?? {}).find((node) => node.name)
    if (!first) throw new Error('The sample has no named node')

    editor.updateNode(first.id, { name: 'Renamed' })
    expect(files.activeDocument?.nodes[first.id]?.name).toBe('Renamed')
    expect(editor.canUndo).toBe(true)

    editor.undo()
    expect(files.activeDocument?.nodes[first.id]?.name).toBe(first.name)
  })

  it('opens a file with several pages on all of them, and keeps the view in the address', async () => {
    const files = await openDemoFile()
    const editor = useEditorStore()
    await vi.waitFor(() => expect(editor.isAllPages).toBe(true))
    expect(files.activeDocument?.id).toBe(FIRST_SAMPLE_ID)
    await vi.waitFor(() => expect(window.location.search).toBe('?page=all'))
    const second = editor.pages[1]?.id ?? ''
    editor.showPage(second)
    await vi.waitFor(() => expect(window.location.search).toBe(`?page=${second}`))
  })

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

  it('clears the selection when another file opens', async () => {
    const files = await openDemoFile()
    const editor = useEditorStore()
    const [nodeId] = Object.keys(editor.document?.nodes ?? {})
    editor.select(nodeId ? [nodeId] : [])
    expect(editor.selection).toHaveLength(1)

    const other = files.documentSummaries.find((summary) => summary.id !== files.selectedFileId)
    files.selectFile(other?.id ?? '')
    await vi.waitFor(() => expect(editor.selection).toEqual([]))
  })

  it('pans through setViewport', async () => {
    await openDemoFile()
    const editor = useEditorStore()
    editor.setViewport({ offsetX: 40, offsetY: -10, scale: 2 })
    expect(editor.viewport).toEqual({ offsetX: 40, offsetY: -10, scale: 2 })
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

describe('uploaded fonts store', () => {
  it('adds an uploaded font to the list once it is stored', async () => {
    const stored = {
      id: `${'a'.repeat(64)}.ttf`,
      family: 'Studio Sans',
      fontWeight: 400,
      fontStyle: 'normal'
    }
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve(init?.method === 'POST' ? jsonResponse(stored, 201) : jsonResponse([]))
      )
    )
    const fonts = useUploadedFontsStore()
    const family = await fonts.upload(new File([new Uint8Array([0, 1, 0, 0])], 'studio.ttf'))
    expect(family).toBe('Studio Sans')
    expect(fonts.fonts.map((font) => font.family)).toEqual(['Studio Sans'])
    expect(fonts.isUploading).toBe(false)
  })
})

const COMPONENTS_FILE_ID = 'file-b6f2c801'

describe('libraries store', () => {
  it('accepts the update of the sample copy as one step that undo takes back', async () => {
    const files = await openDemoFile(COMPONENTS_FILE_ID)
    const editor = useEditorStore()
    editor.showPage(editor.pages[0]?.id ?? '')
    const libraries = useLibrariesStore()
    const copyLabel = () => files.activeDocument?.nodes['brand-tag']?.fill
    const [componentId = ''] = Object.keys(files.activeDocument?.libraries ?? {})
    const before = copyLabel()
    await vi.waitFor(() => expect(libraries.statuses[componentId]?.state).toBe('update'))
    await libraries.update(componentId)
    await vi.waitFor(() => expect(libraries.statuses[componentId]?.state).toBe('current'))
    expect(copyLabel()).not.toBe(before)
    editor.undo()
    expect(copyLabel()).toBe(before)
  })

  it('opens the source file at the original component', async () => {
    const files = await openDemoFile(COMPONENTS_FILE_ID)
    const editor = useEditorStore()
    editor.showPage(editor.pages[0]?.id ?? '')
    const libraries = useLibrariesStore()
    const [componentId = ''] = Object.keys(files.activeDocument?.libraries ?? {})
    libraries.goToOriginal(componentId)
    await vi.waitFor(() => expect(editor.selection).toEqual(['tag']))
    expect(files.selectedFileId).toBe('file-a7d4e2b9')
  })
})
