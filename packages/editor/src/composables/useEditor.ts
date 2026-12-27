import { createSharedColourOperations } from '../editing/sharedStyle.ts'
import { createClipboardText } from '../editing/clipboardText.ts'
import {
  applyOperations,
  getBooleanOperations,
  getChildren,
  getPageNodes,
  getPaintOrder,
  getTemplateOperations,
  invertOperations,
  type BooleanOperation,
  type DesignDocument,
  type DesignNodePatch,
  type DesignOperation,
  type LibraryComponent,
  type StationeryTemplate
} from '@designo/core'
import { computed, ref, toRef, watch, type Ref } from 'vue'
import { createAlignOperations, createDistributeOperations } from '../editing/alignment.ts'
import { createOpacityOperations } from '../editing/opacityKeys.ts'
import { findSameFillIds } from '../editing/sameFill.ts'
import { EMPTY_HISTORY, recordHistoryEntry, takeRedo, takeUndo } from '../editing/history.ts'
import {
  copySubtrees,
  createDuplicateOperations,
  createPasteOperations
} from '../editing/clipboard.ts'
import {
  createDetachOperations,
  createInsertInstanceOperations,
  createInsertRepeatOperations,
  createInsertLibraryOperations,
  createInstanceOperations,
  createRemoveComponentOperations,
  findOriginal,
  getComponentBlocker,
  getComponentList,
  getComponentPageHint,
  createMakeComponentOperations,
  createRepeatSelectionOperations,
  getRepeatBlocker,
  createResetOverridesOperations
} from '../editing/components.ts'
import { getNodeRole } from '../editing/componentRoles.ts'
import { createGroupOperations, createUngroupOperations } from '../editing/grouping.ts'
import { createLayerDropOperations } from '../editing/layers.ts'
import {
  createAddComponentPageOperations,
  createAddPageOperations,
  createDeletePageOperations,
  createDuplicatePageOperations,
  createMovePageOperations,
  createMovePageToOperations,
  createRenamePageOperations,
  getPageToShowAfterDelete,
  initialPageView,
  pageOfNode,
  resolveActivePageId,
  showPage
} from '../editing/pages.ts'
import { useRouteStore } from '../stores/route.ts'
import { createLayerOrderOperations } from '../editing/stacking.ts'
import { usePathActions } from './usePathEdit.ts'
import { useSelectionLook } from './useSelectionLook.ts'
import {
  createDeleteOperations,
  createMoveOperations,
  createPropertyOperations
} from '../editing/operations.ts'
import type {
  AlignKind,
  AlignTo,
  ClipboardContent,
  CreatedNodes,
  DeletedLayers,
  DistributeAxis,
  HistoryState,
  LayerOrderMode,
  NodeLocation,
  SelectionChange,
  SharedStyleKey,
  TextBoxMeasurer,
  Tool,
  Viewport
} from '../editing/types.ts'
import {
  fitViewportToBounds,
  fitViewportToContent,
  fitViewportToWidth,
  getContentBounds,
  keepCenterOnResize,
  screenToWorld,
  zoomAt
} from '../editing/viewport.ts'
import { getFirstPageBounds, layoutAllPages } from '../editing/allPages.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import type { FilesStore } from '../stores/types.ts'
import type { PageActionState, DesignoFiles, Editor } from './types.ts'
import { useTextEditing } from './useTextEditing.ts'

const FIT_MARGIN = 64
const ALL_PAGES_GAP = 80
// Below this canvas width the all pages view opens on its first page, at the width of the screen.
const PHONE_CANVAS_WIDTH = 768
const PHONE_FIT_MARGIN = 16
// A small selection fills the screen up to this zoom, where 1 is 100%, so it is readable on a phone.
const SELECTION_MAX_SCALE = 4

const useViewport = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  isAllPages: Readonly<Ref<boolean>>,
  selection: Readonly<Ref<string[]>>
) => {
  const viewport = ref<Viewport>({ offsetX: 0, offsetY: 0, scale: 1 })
  const canvasSize = ref({ width: 0, height: 0 })
  const fittedFileId = ref<string>()

  // Fitting every page of a long column on a phone leaves them too small to read and a pinch away
  // from useful, so there the view starts on the first page, as wide as the screen.
  const zoomToFit = (): void => {
    if (!document.value) return
    if (isAllPages.value && canvasSize.value.width < PHONE_CANVAS_WIDTH) {
      viewport.value = fitViewportToWidth(
        getFirstPageBounds(document.value),
        canvasSize.value.width,
        PHONE_FIT_MARGIN
      )
      return
    }
    viewport.value = fitViewportToContent(
      getContentBounds(getPaintOrder(document.value)),
      canvasSize.value.width,
      canvasSize.value.height,
      FIT_MARGIN
    )
  }

  const zoomBy = (factor: number): void => {
    const center = { x: canvasSize.value.width / 2, y: canvasSize.value.height / 2 }
    viewport.value = zoomAt(viewport.value, center, factor)
  }

  const zoomTo = (scale: number): void => zoomBy(scale / viewport.value.scale)

  const zoomToSelection = (): void => {
    const current = document.value
    if (!current) return
    const selected = selection.value.flatMap((nodeId) => current.nodes[nodeId] ?? [])
    if (selected.length === 0) return
    viewport.value = fitViewportToBounds(
      getContentBounds(selected),
      canvasSize.value.width,
      canvasSize.value.height,
      FIT_MARGIN,
      SELECTION_MAX_SCALE
    )
  }

  // Each file is fitted the first time it shows up, once the canvas knows its size.
  watch([document, canvasSize], () => {
    const fileId = document.value?.id
    if (!fileId || fittedFileId.value === fileId || canvasSize.value.width === 0) return
    fittedFileId.value = fileId
    zoomToFit()
  })

  // A file with many pages opens on all of them after its first fit, which the new view needs again.
  watch(isAllPages, (showsAll) => {
    if (showsAll && fittedFileId.value !== undefined) zoomToFit()
  })

  // A panel shown or hidden resizes the canvas; the content keeps its place in the middle.
  watch(canvasSize, (next, previous) => {
    if (previous.width === 0 || fittedFileId.value === undefined) return
    // The phone's first fit can come before its bars have taken their room, so it fits again.
    if (isAllPages.value && next.width < PHONE_CANVAS_WIDTH) {
      zoomToFit()
      return
    }
    viewport.value = keepCenterOnResize(viewport.value, previous, next)
  })

  return { viewport, canvasSize, zoomToFit, zoomTo, zoomBy, zoomToSelection }
}

/**
 * Applies operations to the open document and saves them, without recording a history step.
 * @param document - The open document, replaced on success.
 * @param files - Where the operations are saved.
 * @param operations - The operations to apply.
 * @returns Whether they applied.
 */
export const applyAndSaveOperations = (
  document: Ref<DesignDocument | undefined>,
  files: Pick<DesignoFiles, 'saveOperations'>,
  operations: readonly DesignOperation[]
): boolean => {
  const current = document.value
  if (!current || operations.length === 0) return false
  const result = applyOperations(current, operations)
  if (!result.ok) return false
  document.value = result.document
  files.saveOperations(operations)
  return true
}

const useHistory = (
  document: Ref<DesignDocument | undefined>,
  files: Pick<DesignoFiles, 'saveOperations'>
) => {
  const history = ref<HistoryState>(EMPTY_HISTORY)

  const applyAndSave = (operations: readonly DesignOperation[]): boolean =>
    applyAndSaveOperations(document, files, operations)

  const commit = (operations: readonly DesignOperation[]): boolean => {
    const before = document.value
    if (!before || !applyAndSave(operations)) return false
    const backward = invertOperations(before, operations)
    history.value = recordHistoryEntry(history.value, { forward: operations, backward })
    return true
  }

  // An agent may have changed the file since a step was taken; a step that no longer applies is
  // dropped rather than half-applied.
  const undo = (): void => {
    const taken = takeUndo(history.value)
    if (!taken) return
    history.value = taken.history
    applyAndSave(taken.entry.backward)
  }

  const redo = (): void => {
    const taken = takeRedo(history.value)
    if (!taken) return
    history.value = taken.history
    applyAndSave(taken.entry.forward)
  }

  // Undoing several steps at once is the same as undoing each in turn, so the redo stack stays whole.
  const undoSteps = (count: number): void => {
    Array.from({ length: count }).forEach(undo)
  }

  return { history, commit, undo, redo, undoSteps }
}

interface ClipboardState {
  content: ClipboardContent
  pasteCount: number
}

// The system clipboard is a courtesy for pasting elsewhere; the in-app one is what paste reads.
// Copied text goes out as words and formatted HTML, never as the layers' JSON.
const writeSystemClipboard = (content: ClipboardContent): void => {
  const text = createClipboardText(content.nodes)
  if (!text) return
  navigator.clipboard
    ?.write([
      new ClipboardItem({
        'text/plain': new Blob([text.plain], { type: 'text/plain' }),
        'text/html': new Blob([text.html], { type: 'text/html' })
      })
    ])
    .catch(() => undefined)
}

type SelectionActions = Pick<
  Editor,
  | 'deleteSelection'
  | 'lastDeletion'
  | 'nudgeSelection'
  | 'duplicateSelection'
  | 'copySelection'
  | 'cutSelection'
  | 'paste'
  | 'canPaste'
  | 'groupSelection'
  | 'ungroupSelection'
  | 'combineSelection'
  | 'makeComponent'
  | 'createInstance'
  | 'detachInstance'
  | 'resetOverrides'
  | 'reorderSelection'
  | 'alignSelection'
  | 'distributeSelection'
  | 'setSelectionOpacity'
  | 'setSelectionColour'
  | 'selectSameFill'
>

// Replaces the selection with the layers that share the first selected layer's fill, if any do.
const selectSameFillOf = (document: DesignDocument, selection: Ref<string[]>): void => {
  const [first] = selection.value
  const matches = first === undefined ? [] : findSameFillIds(document, first)
  if (matches.length > 0) selection.value = matches
}

// Sets one style on every selected layer, as one undo step.
const selectionStyleActions = (
  withDocument: (action: (current: DesignDocument) => void) => void,
  selection: Ref<string[]>,
  commit: Editor['commit']
): Pick<Editor, 'setSelectionOpacity' | 'setSelectionColour'> => ({
  setSelectionOpacity: (percent: number) =>
    withDocument((current) => commit(createOpacityOperations(current, selection.value, percent))),
  setSelectionColour: (key: SharedStyleKey, colour: string) =>
    withDocument((current) =>
      commit(createSharedColourOperations(current, selection.value, key, colour))
    )
})

// What the editor does to the selected layers, each a batch committed as one undo step.
const useSelectionActions = (
  document: Readonly<Ref<DesignDocument | undefined>>,
  selection: Ref<string[]>,
  commit: Editor['commit']
): SelectionActions => {
  const clipboard = ref<ClipboardState>()
  const lastDeletion = ref<DeletedLayers>()

  const withDocument = (action: (current: DesignDocument) => void): void => {
    if (document.value) action(document.value)
  }

  const commitAndSelect = (change: CreatedNodes | SelectionChange): void => {
    if (!commit(change.operations)) return
    selection.value = 'rootIds' in change ? change.rootIds : change.selection
  }

  const copySelection = (): ClipboardContent | undefined => {
    const content = document.value && copySubtrees(document.value, selection.value)
    if (!content) return undefined
    clipboard.value = { content, pasteCount: 0 }
    writeSystemClipboard(content)
    return content
  }

  // A cut also removes layers but puts them on the clipboard, so only a delete is announced.
  const removeSelection = (): number => {
    const removed = document.value ? createDeleteOperations(document.value, selection.value) : []
    if (removed.length > 0) commit(removed)
    selection.value = []
    return removed.length
  }

  const deleteSelection = (): void => {
    const count = removeSelection()
    if (count > 0) lastDeletion.value = { count, serial: (lastDeletion.value?.serial ?? 0) + 1 }
  }

  return {
    deleteSelection,
    lastDeletion,
    nudgeSelection: (deltaX: number, deltaY: number) =>
      withDocument((current) =>
        commit(createMoveOperations(current, selection.value, deltaX, deltaY))
      ),
    duplicateSelection: () =>
      withDocument((current) =>
        commitAndSelect(createDuplicateOperations(current, selection.value, createNodeId))
      ),
    copySelection: () => {
      copySelection()
    },
    cutSelection: () => {
      if (copySelection()) removeSelection()
    },
    canPaste: computed(() => clipboard.value !== undefined),
    paste: () =>
      withDocument((current) => {
        const held = clipboard.value
        if (!held) return
        commitAndSelect(createPasteOperations(current, held.content, held.pasteCount, createNodeId))
        clipboard.value = { ...held, pasteCount: held.pasteCount + 1 }
      }),
    groupSelection: () =>
      withDocument((current) =>
        commitAndSelect(createGroupOperations(current, selection.value, createNodeId('group')))
      ),
    ungroupSelection: () =>
      withDocument((current) => commitAndSelect(createUngroupOperations(current, selection.value))),
    combineSelection: (operation: BooleanOperation) =>
      withDocument((current) => {
        const resultId = createNodeId('path')
        const operations = getBooleanOperations(current, selection.value, operation, resultId)
        commitAndSelect({ operations, selection: operations.length > 0 ? [resultId] : [] })
      }),
    makeComponent: () =>
      withDocument((current) =>
        commitAndSelect(
          createMakeComponentOperations(current, selection.value, createNodeId('group'))
        )
      ),
    createInstance: () =>
      withDocument((current) =>
        commitAndSelect(
          createInstanceOperations(current, selection.value, createNodeId('instance'))
        )
      ),
    detachInstance: () =>
      withDocument((current) => commitAndSelect(createDetachOperations(current, selection.value))),
    resetOverrides: () =>
      withDocument((current) =>
        commitAndSelect(createResetOverridesOperations(current, selection.value))
      ),
    reorderSelection: (mode: LayerOrderMode) =>
      withDocument((current) => commit(createLayerOrderOperations(current, selection.value, mode))),
    alignSelection: (kind: AlignKind, relativeTo: AlignTo) =>
      withDocument((current) =>
        commit(createAlignOperations(current, selection.value, kind, relativeTo))
      ),
    distributeSelection: (axis: DistributeAxis, gap?: number) =>
      withDocument((current) =>
        commit(createDistributeOperations(current, selection.value, axis, gap))
      ),
    ...selectionStyleActions(withDocument, selection, commit),
    selectSameFill: () => withDocument((current) => selectSameFillOf(current, selection))
  }
}

type PageActions = RepeatActions &
  Pick<
    Editor,
    | 'components'
    | 'componentBlocker'
    | 'canRemoveComponent'
    | 'removeComponent'
    | 'componentPageHint'
    | 'addComponentPage'
    | 'nodeRole'
    | 'insertComponent'
    | 'insertRepeat'
    | 'insertLibraryComponent'
    | 'showNode'
    | 'goToComponent'
    | 'addPage'
    | 'addPageFromTemplate'
    | 'renamePage'
    | 'movePage'
    | 'movePageTo'
    | 'duplicatePage'
    | 'deletePage'
  >

type RepeatActions = Pick<
  Editor,
  'repeatSelection' | 'repeatBlocker' | 'repeatFocusRequest' | 'moveLayers'
>

// Repeating the selection, which makes a component of it first when it is not one.
const useRepeatActions = (state: PageActionState): RepeatActions => {
  const { wholeDocument, selection } = state
  // Counts the repeats made from a selection, so the properties panel focuses its Copies field.
  const repeatFocusRequest = ref(0)
  return {
    moveLayers: (draggedIds, targetId, position) => {
      if (wholeDocument.value)
        state.commit(createLayerDropOperations(wholeDocument.value, draggedIds, targetId, position))
    },
    repeatSelection: () =>
      (wholeDocument.value ? [wholeDocument.value] : []).forEach((current) => {
        const change = createRepeatSelectionOperations(current, selection.value, {
          groupId: createNodeId('group'),
          repeatId: createNodeId('repeat'),
          pageId: createNodeId('page')
        })
        if (!state.commit(change.operations)) return
        selection.value = change.selection
        repeatFocusRequest.value += 1
      }),
    repeatBlocker: computed(
      () => wholeDocument.value && getRepeatBlocker(wholeDocument.value, selection.value)
    ),
    repeatFocusRequest
  }
}

// Moving a page: a step earlier or later from its menu, or to the place of another by dragging.
const pageOrdering = (
  commit: (operations: DesignOperation[]) => boolean,
  withWholeDocument: (action: (current: DesignDocument) => void) => void
): Pick<Editor, 'movePage' | 'movePageTo'> => ({
  movePage: (pageId, direction) =>
    withWholeDocument((current) => commit(createMovePageOperations(current, pageId, direction))),
  movePageTo: (pageId, targetId) =>
    withWholeDocument((current) => commit(createMovePageToOperations(current, pageId, targetId)))
})

// What the pages and components sections do: manage pages, and use what is designed on them.
const usePageActions = (state: PageActionState): PageActions => {
  const { wholeDocument, selection } = state

  const withWholeDocument = (action: (current: DesignDocument) => void): void => {
    if (wholeDocument.value) action(wholeDocument.value)
  }

  const showNode = ({ pageId, nodeId }: NodeLocation): void => {
    state.showPageById(pageId)
    selection.value = [nodeId]
  }

  const getCanvasCenter = () =>
    screenToWorld(state.viewport.value, {
      x: state.canvasSize.value.width / 2,
      y: state.canvasSize.value.height / 2
    })

  return {
    ...useRepeatActions(state),
    components: computed(() => (wholeDocument.value ? getComponentList(wholeDocument.value) : [])),
    nodeRole: (nodeId: string) => wholeDocument.value && getNodeRole(wholeDocument.value, nodeId),
    componentBlocker: computed(
      () => wholeDocument.value && getComponentBlocker(wholeDocument.value, selection.value)
    ),
    canRemoveComponent: computed(
      () =>
        selection.value.length === 1 &&
        wholeDocument.value?.nodes[selection.value[0] ?? '']?.isComponent === true
    ),
    // Instances can sit on any page, so this looks at the whole document.
    removeComponent: () =>
      withWholeDocument((current) =>
        state.commit(createRemoveComponentOperations(current, selection.value).operations)
      ),
    componentPageHint: (pageId: string) =>
      wholeDocument.value && getComponentPageHint(wholeDocument.value, pageId),
    showNode,
    addComponentPage: () =>
      withWholeDocument((current) =>
        state.addPageAndShow(createAddComponentPageOperations(current, createNodeId('page')))
      ),
    insertComponent: (componentId: string) =>
      withWholeDocument((current) => {
        const change = createInsertInstanceOperations(current, {
          componentId,
          pageId: state.activePageId.value,
          center: getCanvasCenter(),
          instanceId: createNodeId('instance')
        })
        if (state.commit(change.operations)) selection.value = change.selection
      }),
    insertRepeat: (componentId: string) =>
      withWholeDocument((current) => {
        const change = createInsertRepeatOperations(current, {
          componentId,
          pageId: state.activePageId.value,
          center: getCanvasCenter(),
          instanceId: createNodeId('repeat')
        })
        if (state.commit(change.operations)) selection.value = change.selection
      }),
    insertLibraryComponent: (component: LibraryComponent) =>
      withWholeDocument((current) => {
        const change = createInsertLibraryOperations(current, component, {
          pageId: state.activePageId.value,
          center: getCanvasCenter(),
          instanceId: createNodeId('instance'),
          libraryPageId: createNodeId('page')
        })
        if (state.commit(change.operations)) selection.value = change.selection
      }),
    goToComponent: () =>
      withWholeDocument((current) => {
        const original = findOriginal(current, selection.value)
        if (original) showNode(original)
      }),
    addPage: () => state.addPageAndShow(createAddPageOperations(createNodeId('page'))),
    addPageFromTemplate: (template: StationeryTemplate) =>
      state.addPageAndShow(getTemplateOperations(template, createNodeId)),
    renamePage: (pageId: string, name: string) =>
      withWholeDocument((current) =>
        state.commit(createRenamePageOperations(current, pageId, name))
      ),
    ...pageOrdering(state.commit, withWholeDocument),
    duplicatePage: (pageId: string) =>
      withWholeDocument((current) =>
        state.addPageAndShow(createDuplicatePageOperations(current, pageId, createNodeId))
      ),
    deletePage: (pageId: string) =>
      withWholeDocument((current) => {
        const next = getPageToShowAfterDelete(current, pageId)
        if (
          state.commit(createDeletePageOperations(current, pageId)) &&
          pageId === state.activePageId.value
        ) {
          state.showPageById(next)
        }
      })
  }
}

// Another file starts on its first page with nothing selected and nothing to undo.
const resetOnFileChange = (
  files: FilesStore,
  state: {
    chosenPageId: Ref<string | undefined>
    selection: Ref<string[]>
    history: Ref<HistoryState>
    isAllPages: Ref<boolean>
  }
): void => {
  watch(
    () => files.selectedFileId,
    () => {
      state.chosenPageId.value = undefined
      state.isAllPages.value = false
      state.selection.value = []
      state.history.value = EMPTY_HISTORY
    }
  )
}

// A link to a layer opens on that layer's page with it selected; a layer that is gone is ignored.
const goToLinkedLayer = (
  document: DesignDocument,
  route: ReturnType<typeof useRouteStore>,
  state: {
    chosenPageId: Ref<string | undefined>
    isAllPages: Ref<boolean>
    selection: Ref<string[]>
  }
): void => {
  const layerId = route.layerId
  if (!layerId || !route.fileId) return
  const pageId = pageOfNode(document, layerId)
  if (pageId && pageId !== layerId) {
    if (!state.isAllPages.value) state.chosenPageId.value = pageId
    state.selection.value = [layerId]
  }
  route.finishLayerLink()
}

// A file opens on the view its address names, else on every page when it has several; switching
// pages afterwards writes the view back to the address, so a copied link opens on it.
const followPageAddress = (
  wholeDocument: Readonly<Ref<DesignDocument | undefined>>,
  state: {
    chosenPageId: Ref<string | undefined>
    isAllPages: Ref<boolean>
    activePageId: Readonly<Ref<string>>
    selection: Ref<string[]>
  }
): void => {
  const route = useRouteStore()
  watch(
    () => wholeDocument.value?.id,
    (fileId) => {
      if (!fileId || !wholeDocument.value) return
      const view = initialPageView(wholeDocument.value, route.pageView)
      state.isAllPages.value = view.kind === 'all'
      if (view.kind === 'page') state.chosenPageId.value = view.pageId
      if (route.fileId) route.showPageView(view)
      goToLinkedLayer(wholeDocument.value, route, state)
    },
    { immediate: true }
  )
  watch([state.isAllPages, state.activePageId], ([isAll, pageId]) => {
    if (!route.fileId || !wholeDocument.value) return
    route.showPageView(isAll ? { kind: 'all' } : { kind: 'page', pageId })
  })
}

// The rest of the editor reads the shown page as the document's root; edits go to the whole. The
// all pages view is a read-only copy with the pages in a column, so edits are refused while it shows:
// the coordinates in it are not the pages' own.
const useShownDocument = (
  wholeDocument: Readonly<Ref<DesignDocument | undefined>>,
  activePageId: Readonly<Ref<string>>
) => {
  const isAllPages = ref(false)
  const document = computed(() => {
    if (!wholeDocument.value) return undefined
    return isAllPages.value
      ? layoutAllPages(wholeDocument.value, ALL_PAGES_GAP)
      : showPage(wholeDocument.value, activePageId.value)
  })
  return { isAllPages, document }
}

/**
 * Holds the editing state for the open file: selection, tool, viewport and history. Every change
 * goes through `commit`, which applies it locally, records its inverse for undo and saves it.
 * It is the editor store's setup.
 * @param files - The files store: the open file and how to save it.
 * @param measureTextBox - Sizes a text node's box, which edits keep in step with its words.
 * @returns The editor.
 */
export const useEditor = (files: FilesStore, measureTextBox: TextBoxMeasurer): Editor => {
  const wholeDocument = toRef(files, 'activeDocument')
  const chosenPageId = ref<string>()
  const activePageId = computed(() =>
    wholeDocument.value ? resolveActivePageId(wholeDocument.value, chosenPageId.value) : ''
  )
  // The rest of the editor reads the shown page as the document's root; edits go to the whole.
  const { isAllPages, document } = useShownDocument(wholeDocument, activePageId)
  const pages = computed(() => (wholeDocument.value ? getPageNodes(wholeDocument.value) : []))
  const selection = ref<string[]>([])
  const tool = ref<Tool>('hand')
  const { viewport, canvasSize, zoomToFit, ...zoom } = useViewport(document, isAllPages, selection)
  const { history, commit: commitToDocument, ...undoRedo } = useHistory(wholeDocument, files)
  const commit: Editor['commit'] = (operations) => !isAllPages.value && commitToDocument(operations)
  const { editingText, startTextEdit, commitTextEdit } = useTextEditing(
    document,
    commit,
    measureTextBox
  )

  const selectionActions = useSelectionActions(document, selection, commit)
  const withDocument = (action: (current: DesignDocument) => void): void => {
    if (document.value) action(document.value)
  }

  // The first operation of a page batch creates the page, which is the one to show.
  const addPageAndShow = (operations: readonly DesignOperation[]): void => {
    const [pageOperation] = operations
    if (pageOperation && 'id' in pageOperation && commit(operations)) showPageById(pageOperation.id)
  }

  const showPageById = (pageId: string): void => {
    const wasAllPages = isAllPages.value
    isAllPages.value = false
    if (pageId === activePageId.value && !wasAllPages) return
    chosenPageId.value = pageId
    selection.value = []
    zoomToFit()
  }

  const showAllPages = (): void => {
    isAllPages.value = true
    selection.value = []
    zoomToFit()
  }

  resetOnFileChange(files, { chosenPageId, selection, history, isAllPages })
  followPageAddress(wholeDocument, { chosenPageId, isAllPages, activePageId, selection })

  // Nodes an agent or an undo removed drop out of the selection.
  watch(document, (current) => {
    const remaining = selection.value.filter((nodeId) => current?.nodes[nodeId])
    if (remaining.length !== selection.value.length) selection.value = remaining
  })

  return {
    document,
    pages,
    activePageId,
    selection,
    tool,
    viewport,
    canvasSize,
    history,
    canUndo: computed(() => history.value.undoStack.length > 0),
    canRedo: computed(() => history.value.redoStack.length > 0),
    commit,
    measureTextBox,
    editingText,
    startTextEdit,
    commitTextEdit,
    ...undoRedo,
    zoomToFit,
    ...zoom,
    select: (nodeIds: readonly string[]) => {
      selection.value = [...nodeIds]
    },
    ...usePathActions(document, tool, selection, commit),
    ...useSelectionLook(document, selection, commit),
    setCanvasSize: (size: { width: number; height: number }) => {
      canvasSize.value = size
    },
    setViewport: (next: Viewport) => {
      viewport.value = next
    },
    updateNode: (nodeId: string, patch: DesignNodePatch) =>
      withDocument((current) =>
        commit(createPropertyOperations(current, nodeId, patch, measureTextBox))
      ),
    showPage: showPageById,
    isAllPages,
    showAllPages,
    ...usePageActions({
      wholeDocument,
      activePageId,
      selection,
      viewport,
      canvasSize,
      commit,
      showPageById,
      addPageAndShow
    }),
    ...selectionActions,
    selectAll: () =>
      withDocument((current) => {
        selection.value = getChildren(current, current.rootId).map((node) => node.id)
      })
  }
}
