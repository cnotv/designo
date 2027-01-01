import { LEFT_PANEL_TAB_STORAGE_KEY } from '../lib/sidebarTabs.ts'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { action } from 'storybook/actions'
import { expect, waitFor } from 'storybook/test'
import { inject, onUnmounted, shallowRef, type App, type InjectionKey } from 'vue'
import { useCanvasInteractionStore } from '../stores/canvasInteraction.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import {
  createFeatureSampleDocuments,
  createSampleDocuments,
  sampleSource
} from '../samples/sampleDocuments.ts'
import { useRouteStore } from '../stores/route.ts'
import { interceptRequests } from './storyNetwork.ts'
import type { ServerAnswers } from './types.ts'

/** The bundled sample files the stories open. */
export const SAMPLES = {
  scratch: 'file-c52e96f4',
  palette: 'file-3f9a1c2e',
  components: 'file-b6f2c801',
  themes: 'file-d4a17c62'
} as const

const LOGGED_STORES = new Set(['editor', 'files'])
const OPEN_TIMEOUT_MILLISECONDS = 10_000

const DISPOSE_STORY: InjectionKey<() => void> = Symbol('dispose story')

const storyPinia = shallowRef<Pinia>()

// Each call on the editor and files stores shows in the Actions panel, so a story tells what an
// event did to the document.
const logStoreActions = (pinia: Pinia): void => {
  pinia.use(({ store }) => {
    if (!LOGGED_STORES.has(store.$id)) return
    store.$onAction(({ name, args }) => action(`${store.$id}.${name}`)(...args))
  })
}

/**
 * Gives a story's app its own Pinia, opens the story's sample through the route store, and
 * once the app is gone stops every store and puts the address back.
 * @param app - The story's app, before it mounts.
 * @param sampleId - The sample file the story opens, or none.
 * @param listsMergedSample - True lists the demo's merged sample files, not a file per feature.
 */
export const installStoryApp = (app: App, sampleId: unknown, listsMergedSample = false): void => {
  sampleSource.value = listsMergedSample ? createSampleDocuments : createFeatureSampleDocuments
  const pinia = createPinia()
  const address = window.location.href
  app.use(pinia)
  setActivePinia(pinia)
  logStoreActions(pinia)
  storyPinia.value = pinia
  if (typeof sampleId === 'string') useRouteStore(pinia).openFile(sampleId)
  app.provide(DISPOSE_STORY, () => {
    disposePinia(pinia)
    window.history.replaceState(null, '', address)
  })
}

/**
 * Stops the story's stores and puts the address back once everything inside the calling component
 * has unmounted. `app.onUnmount` would be too early: the editor disposes its own stores as it goes.
 */
export const useStoryDisposal = (): void => {
  const dispose = inject(DISPOSE_STORY)
  onUnmounted(() => dispose?.())
}

/**
 * Empties the browser's storage and keeps requests inside the story.
 * @param answers - The server answers this story stands in for.
 * @param leftTab - The left panel tab the story opens on, as the browser would have kept it.
 * @returns The cleanup Storybook runs after the story.
 */
export const prepareStoryEnvironment = (
  answers?: ServerAnswers,
  leftTab?: string
): (() => void) => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  if (leftTab) window.localStorage.setItem(LEFT_PANEL_TAB_STORAGE_KEY, leftTab)
  return interceptRequests(answers)
}

const activeStoryPinia = (): Pinia => {
  if (!storyPinia.value) throw new Error('No story is mounted')
  return storyPinia.value
}

/**
 * The stores of the running story, the same ones its components use.
 * @returns The editor, files, route and canvas interaction stores.
 */
export const storyStores = () => {
  const pinia = activeStoryPinia()
  return {
    editor: useEditorStore(pinia),
    files: useFilesStore(pinia),
    route: useRouteStore(pinia),
    interaction: useCanvasInteractionStore(pinia)
  }
}

/**
 * Waits until the canvas shows the given file: its document is open, the canvas has its size and
 * the view has been fitted to it.
 * @param sampleId - The file expected to be open.
 */
export const waitForCanvas = async (sampleId: string): Promise<void> => {
  const { editor } = storyStores()
  await waitFor(
    async () => {
      const canvas = document.querySelector('[data-testid="design-canvas"]')
      await expect(editor.document?.id).toBe(sampleId)
      await expect(canvas?.getBoundingClientRect().width).toBe(editor.canvasSize.width)
      await expect(editor.canvasSize.width).toBeGreaterThan(0)
    },
    { timeout: OPEN_TIMEOUT_MILLISECONDS }
  )
}

const PHONE_WIDTH = 390

/**
 * Waits for the window to be as narrow as a phone. The hosted Storybook narrows its frame only
 * after a story has started.
 * @returns Once it is.
 */
export const waitForPhone = (): Promise<void> =>
  waitFor(() => expect(window.innerWidth).toBe(PHONE_WIDTH))
