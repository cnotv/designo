<script setup lang="ts">
import { getDesignPages, resolveMasters, withTheme } from '@designo/core'
import { LogIn, Maximize, Moon, Pencil, Sun } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePinch } from '../composables/usePinch.ts'
import { useSharedDocument } from '../composables/useSharedDocument.ts'
import { fileLink, signInLink } from '../editing/fileLinks.ts'
import { resolveSharedPageId, showPage } from '../editing/pages.ts'
import {
  sharedPageFromSearch,
  sharedPageLink,
  sharedThemeFromSearch,
  sharedThemeLink
} from '../editing/shareLinks.ts'
import { indexDocument } from '../editing/spatialIndex.ts'
import type { Interaction, Viewport } from '../editing/types.ts'
import { fitViewportToContent, getContentBounds, panBy, zoomAt } from '../editing/viewport.ts'
import { createCanvas2dRenderer } from '../rendering/canvas2dRenderer.ts'
import { onImageLoaded } from '../rendering/imageCache.ts'
import { buildScene, createSceneSource } from '../rendering/scene.ts'
import { getSharedTextRuntime } from '../rendering/text/sharedTextEngine.ts'
import type { SceneRenderer } from '../rendering/types.ts'
import { createWebglRenderer } from '../rendering/webgl/webglRenderer.ts'
import ThemeMenu from './ThemeMenu.vue'

/**
 * What a view link opens: the file's design pages on a canvas that can be panned and zoomed, with
 * nothing that edits. It draws with the editor's renderer but none of its stores, so no editing
 * path exists on this page.
 */
const props = defineProps<{ token: string }>()

const FIT_MARGIN = 48
const WHEEL_ZOOM_SPEED = 0.01

const state = useSharedDocument(props.token)
const shown = computed(() => (state.value.status === 'shown' ? state.value : undefined))
const editHref = computed(() => {
  const viewer = shown.value?.viewer
  return viewer?.kind === 'owner'
    ? fileLink(new URL('.', window.location.href).href, viewer.fileId)
    : undefined
})

const pages = computed(() => (shown.value ? getDesignPages(shown.value.document) : []))
const chosenPageId = ref(sharedPageFromSearch(window.location.search))
const pageId = computed(() =>
  shown.value ? resolveSharedPageId(shown.value.document, chosenPageId.value) : undefined
)
// Replaced rather than pushed: flipping through pages should not fill the back button's history.
const choosePage = (id: string): void => {
  chosenPageId.value = id
  window.history.replaceState(null, '', sharedPageLink(window.location.href, id))
}
const signInHref = computed(() =>
  signInLink(
    window.location.pathname,
    chosenPageId.value
      ? new URL(sharedPageLink(window.location.href, chosenPageId.value)).search
      : window.location.search
  )
)
const chosenTheme = ref(sharedThemeFromSearch(window.location.search))
const hasThemes = computed(() =>
  Object.values(shown.value?.document.variables ?? {}).some((variable) => variable.darkValue)
)
const isDark = computed(
  () => (chosenTheme.value ?? shown.value?.document.nodes[pageId.value ?? '']?.theme) === 'dark'
)
const themeSwitchLabel = computed(() => `Show ${isDark.value ? 'light' : 'dark'} design`)
const switchTheme = (): void => {
  chosenTheme.value = isDark.value ? 'light' : 'dark'
  window.history.replaceState(null, '', sharedThemeLink(window.location.href, chosenTheme.value))
}
const pageDocument = computed(() => {
  if (!shown.value || !pageId.value) return undefined
  const stored = shown.value.document
  const themed = chosenTheme.value ? withTheme(stored, chosenTheme.value) : stored
  return showPage(resolveMasters(themed), pageId.value)
})
const sceneSource = computed(() => {
  const document = pageDocument.value
  return document ? createSceneSource(document, indexDocument(document)) : undefined
})

const canvas = ref<HTMLCanvasElement>()
const renderer = shallowRef<SceneRenderer>()
const size = ref({ width: 0, height: 0 })
const viewport = ref<Viewport>({ offsetX: 0, offsetY: 0, scale: 1 })

const zoomToFit = (): void => {
  const document = pageDocument.value
  if (!document) return
  const onPage = Object.values(document.nodes).filter((node) => node.parentId === document.rootId)
  viewport.value = fitViewportToContent(
    getContentBounds(onPage),
    size.value.width,
    size.value.height,
    FIT_MARGIN
  )
}
// Fitted when a page first shows, not on every change the owner makes to it.
watch(() => [pageId.value, size.value.width === 0], zoomToFit)

const onWheel = (event: WheelEvent): void => {
  event.preventDefault()
  if (!event.ctrlKey && !event.metaKey) {
    viewport.value = panBy(viewport.value, -event.deltaX, -event.deltaY)
    return
  }
  const point = { x: event.offsetX, y: event.offsetY }
  viewport.value = zoomAt(viewport.value, point, Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED))
}
// The editor's pinch, over a view that has nothing to select.
const gesture = ref<Interaction>({ kind: 'idle' })
const pinch = usePinch(
  {
    selection: [],
    select: () => {},
    get viewport() {
      return viewport.value
    },
    setViewport: (next) => {
      viewport.value = next
    }
  },
  gesture
)
const onPointerDown = (event: PointerEvent): void => {
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  pinch.press(event.pointerId, { x: event.offsetX, y: event.offsetY })
}
const onPointerMove = (event: PointerEvent): void => {
  if (pinch.move(event.pointerId, { x: event.offsetX, y: event.offsetY })) return
  if (!(event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) return
  viewport.value = panBy(viewport.value, event.movementX, event.movementY)
}
const onPointerEnd = (event: PointerEvent): void => {
  pinch.lift(event.pointerId)
}

const textRuntime = getSharedTextRuntime()
// Fonts and pictures arrive after the first frame; counting arrivals draws the scene again.
const arrivals = ref(0)
const redraw = (): void => {
  arrivals.value += 1
}
const stopListening = [onImageLoaded(redraw), textRuntime.engine.subscribe(redraw)]
const resizeObserver = new ResizeObserver(([entry]) => {
  if (entry) size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
})

watch(canvas, (element) => {
  if (!element) return
  renderer.value = createWebglRenderer(element, textRuntime) ?? createCanvas2dRenderer(element)
  resizeObserver.observe(element)
})
onMounted(() => document.fonts.addEventListener('loadingdone', redraw))
onBeforeUnmount(() => {
  stopListening.forEach((stop) => stop())
  document.fonts.removeEventListener('loadingdone', redraw)
  resizeObserver.disconnect()
  renderer.value?.dispose()
})

watchEffect(() => {
  void arrivals.value
  const source = sceneSource.value
  if (!renderer.value || !source || size.value.width === 0) return
  renderer.value.render({
    items: buildScene(source, viewport.value, size.value),
    viewport: viewport.value,
    size: size.value,
    pixelRatio: window.devicePixelRatio
  })
})
</script>

<template>
  <div v-if="state.status === 'loading'" class="bg-background h-dvh" />
  <main v-else-if="!shown" class="bg-background flex h-screen items-center justify-center p-4">
    <Card class="w-full max-w-sm">
      <CardHeader>
        <CardTitle>This link does not work</CardTitle>
        <CardDescription>Its owner may have stopped sharing the design.</CardDescription>
      </CardHeader>
    </Card>
  </main>
  <main v-else class="bg-background flex h-dvh flex-col overflow-hidden">
    <header class="flex flex-wrap items-center gap-2 border-b p-2 text-sm">
      <h1 class="truncate font-medium">{{ shown.document.name }}</h1>
      <!-- Scrolls sideways, so every page of a long list can be reached on a phone. -->
      <div v-if="pages.length > 1" class="max-w-full overflow-x-auto max-md:order-last">
        <ToggleGroup
          type="single"
          size="sm"
          aria-label="Pages"
          :model-value="pageId"
          @update:model-value="(value) => typeof value === 'string' && value && choosePage(value)"
        >
          <ToggleGroupItem
            v-for="page in pages"
            :key="page.id"
            :value="page.id"
            class="shrink-0 whitespace-nowrap"
          >
            {{ page.name }}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" aria-label="Zoom to fit" @click="zoomToFit">
          <Maximize />
        </Button>
        <Button
          v-if="hasThemes"
          variant="ghost"
          size="icon-sm"
          :aria-label="themeSwitchLabel"
          :title="themeSwitchLabel"
          @click="switchTheme"
        >
          <Sun v-if="isDark" />
          <Moon v-else />
        </Button>
        <ThemeMenu />
        <Button v-if="editHref" size="sm" as="a" :href="editHref"><Pencil /> Edit</Button>
        <Button v-else-if="shown.viewer.kind === 'signed-out'" size="sm" as="a" :href="signInHref">
          <LogIn /> Sign in to edit
        </Button>
      </div>
    </header>
    <div class="bg-canvas relative min-h-0 flex-1">
      <canvas
        ref="canvas"
        class="absolute inset-0 block size-full cursor-grab touch-none select-none active:cursor-grabbing"
        data-testid="share-canvas"
        @wheel="onWheel"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
      />
    </div>
  </main>
</template>
