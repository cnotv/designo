import { resolveMasters } from '@designo/core'
import { exportNodeToSvg } from '@designo/exporter'
import { watchDebounced } from '@vueuse/core'
import { onScopeDispose, shallowRef, type Ref } from 'vue'
import { useEditorStore } from '../stores/editor.ts'
import { loadDocumentImages } from './exportRendering.ts'

const REDRAW_DELAY_MILLISECONDS = 400

/**
 * A small picture of each page, as an address an img can show, drawn again a moment after the
 * document changes. A page with nothing on it has none.
 * @param pageIds - The pages to draw.
 * @returns The picture address of each page, by page id.
 */
export const usePageThumbnails = (
  pageIds: () => readonly string[]
): Readonly<Ref<Readonly<Record<string, string>>>> => {
  const editor = useEditorStore()
  const urls = shallowRef<Readonly<Record<string, string>>>({})

  const draw = async (): Promise<void> => {
    const stored = editor.document
    if (!stored) return
    const document = resolveMasters(stored)
    const { getImageHref } = await loadDocumentImages(document)
    const drawn = pageIds().flatMap((pageId) => {
      try {
        const svg = exportNodeToSvg(document, pageId, { getImageHref })
        // A picture in an img keeps the design's own scripts and styles out of the app.
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
        return [[pageId, URL.createObjectURL(blob)] as const]
      } catch {
        return []
      }
    })
    const previous = urls.value
    urls.value = Object.fromEntries(drawn)
    Object.values(previous).forEach((url) => URL.revokeObjectURL(url))
  }

  watchDebounced(() => [editor.document, pageIds()], draw, {
    debounce: REDRAW_DELAY_MILLISECONDS,
    immediate: true
  })
  onScopeDispose(() => Object.values(urls.value).forEach((url) => URL.revokeObjectURL(url)))
  return urls
}
