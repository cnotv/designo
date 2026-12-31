<script setup lang="ts">
import type { DocumentSummary, FilesPage, FilesSort } from '@designo/storage'
import { refDebounced, useLocalStorage } from '@vueuse/core'
import type { AtsReport } from '@designo/ats'
import {
  Check,
  Ellipsis,
  FileInput,
  FolderInput,
  Copy,
  History,
  Link,
  Pencil,
  Pin,
  PinOff,
  Plus,
  ScanSearch,
  Search,
  Trash2,
  Sparkles
} from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious
} from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { checkPdfFileAts, loadAts } from '../composables/atsCheck.ts'
import { useFileActions } from '../composables/useFileActions.ts'
import { useFileSelection } from '../composables/useFileSelection.ts'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import ReconnectingNotice from './ReconnectingNotice.vue'
import FileVersionsDialog from './FileVersionsDialog.vue'
import {
  fileIdsInFolder,
  fileNameOfPdf,
  listFolders,
  renameOpenFolder,
  toggleFolderOpen
} from '../editing/fileNames.ts'
import type { SignedInAccount } from '../editing/types.ts'
import { useFilesStore } from '../stores/files.ts'
import { usePendingPdfImportStore } from '../stores/pendingPdfImport.ts'
import { useRouteStore } from '../stores/route.ts'
import AccountMenu from './AccountMenu.vue'
import AiChatButton from './AiChatButton.vue'
import { useAiChatStore } from '../stores/aiChat.ts'
import { chatLink } from '../editing/fileLinks.ts'
import { followInApp } from '../lib/inAppLink.ts'
import { splitPinnedFiles, togglePinned } from '../editing/pinnedFiles.ts'
import AtsReportList from './AtsReportList.vue'
import SettingsMenu from './SettingsMenu.vue'
import ShortcutsDialog from './ShortcutsDialog.vue'

defineProps<{ account?: SignedInAccount }>()
const emit = defineEmits<{ accessRefused: []; signOut: [] }>()

const PAGE_SIZE = 24
const SEARCH_DELAY_MILLISECONDS = 250
const isShortcutsOpen = ref(false)

const files = useFilesStore()
const route = useRouteStore()
const pendingPdfImport = usePendingPdfImportStore()
const { documentSummaries, isDemo, isReconnecting, saveError } = storeToRefs(files)

const SKELETON_CARD_COUNT = 6

const query = ref('')
const debouncedQuery = refDebounced(query, SEARCH_DELAY_MILLISECONDS)
const sort = ref<FilesSort>('updated')
const page = ref(1)
const filesPage = ref<FilesPage>()

watch([debouncedQuery, sort], () => {
  page.value = 1
})

// The store polls the whole list, so a save, a rename or another tab's new file reloads the page.
watch(
  [page, debouncedQuery, sort, documentSummaries],
  async () => {
    const request = {
      page: page.value,
      pageSize: PAGE_SIZE,
      sort: sort.value,
      query: debouncedQuery.value
    }
    const answered = await files.fetchFilesPage(request)
    if (!answered) return
    filesPage.value = answered
    // Deleting the last file of the last page leaves that page empty, so step back to one that is not.
    const lastPage = Math.max(1, Math.ceil(answered.total / PAGE_SIZE))
    if (page.value > lastPage) page.value = lastPage
  },
  { immediate: true }
)

const editedLabel = (summary: DocumentSummary): string =>
  summary.updatedAt === 0
    ? 'Sample'
    : `Edited ${new Date(summary.updatedAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      })}`

const openFile = (fileId: string): void => route.openFile(fileId)

const {
  renamingId,
  draftName,
  startRename: markRename,
  finishRename,
  copiedId,
  copyLink,
  fileToDelete,
  isDeleteOpen,
  confirmDelete
} = useFileActions()
const versionsOf = ref<{ id: string; name: string }>()
const selection = useFileSelection()
const renameField = useTemplateRef<{ $el: HTMLInputElement }[]>('renameField')

const startRename = async (summary: DocumentSummary): Promise<void> => {
  markRename(summary)
  await nextTick()
  renameField.value?.[0]?.$el.select()
}

// A new file opens in the editor, where it is drawn on at once.
const createFile = async (name?: string): Promise<string | undefined> => {
  const fileId = await files.createFile(name)
  if (fileId) openFile(fileId)
  return fileId
}

// The chosen file is read once; clearing the field lets the same file be chosen again.
const takeChosenFile = (event: Event): File | undefined => {
  const input = event.target instanceof HTMLInputElement ? event.target : undefined
  const file = input?.files?.[0]
  if (input) input.value = ''
  return file
}

// A PDF is imported into a new file named after it, once the editor has opened that file.
const pdfImportInput = useTemplateRef<HTMLInputElement>('pdfImportInput')
const importChosenPdf = async (event: Event): Promise<void> => {
  const file = takeChosenFile(event)
  if (!file) return
  pendingPdfImport.file = file
  if (!(await createFile(fileNameOfPdf(file.name)))) pendingPdfImport.file = undefined
}

const pdfScanInput = useTemplateRef<HTMLInputElement>('pdfScanInput')
const atsReport = shallowRef<AtsReport>()
const atsError = ref<string>()
const isScanning = ref(false)
const isReportOpen = computed({
  get: () => atsReport.value !== undefined || atsError.value !== undefined,
  set: (open: boolean) => {
    if (open) return
    atsReport.value = undefined
    atsError.value = undefined
  }
})
const scanChosenPdf = async (event: Event): Promise<void> => {
  const file = takeChosenFile(event)
  if (!file || isScanning.value) return
  isScanning.value = true
  try {
    atsReport.value = await checkPdfFileAts(await loadAts(), file)
  } catch (caught) {
    atsError.value = caught instanceof Error ? caught.message : 'The ATS check failed'
  } finally {
    isScanning.value = false
  }
}

const total = computed(() => filesPage.value?.total ?? 0)

// Pins are a habit of this browser, so they are kept here and not in the file.
const pinnedIds = useLocalStorage<string[]>('designo.pinned-files', [])
// Folders start closed; which are open is a habit of this browser too.
const openFolders = useLocalStorage<string[]>('designo.open-folders', [])
const isFolderShown = (folder: string): boolean =>
  openFolders.value.includes(folder) || debouncedQuery.value.trim() !== ''
const groups = computed(() => {
  const { pinned, rest } = splitPinnedFiles(
    documentSummaries.value,
    filesPage.value?.items ?? [],
    pinnedIds.value,
    debouncedQuery.value
  )
  const inFolders = listFolders(rest).map((folder) => ({
    label: folder,
    listLabel: `${folder} folder`,
    folder,
    count: fileIdsInFolder(documentSummaries.value, folder).length,
    items: rest.filter((summary) => summary.folder === folder)
  }))
  const unfiled = rest.filter((summary) => summary.folder === undefined)
  return [
    ...(pinned.length > 0
      ? [{ label: 'Pinned', listLabel: 'Pinned files', folder: undefined, count: 0, items: pinned }]
      : []),
    ...inFolders,
    ...(unfiled.length > 0 || inFolders.length === 0
      ? [
          {
            label: inFolders.length > 0 ? 'Files' : 'All files',
            listLabel: 'File list',
            folder: undefined,
            count: 0,
            items: unfiled
          }
        ]
      : [])
  ]
})

const folderGroups = computed(() =>
  groups.value.flatMap((group) =>
    group.folder === undefined ? [] : [{ ...group, folder: group.folder }]
  )
)
// Up to three of a folder's files, shown as small previews peeking out of its card.
const FOLDER_PREVIEW_COUNT = 3
const folderPreviews = (folder: string) =>
  documentSummaries.value
    .filter((summary) => summary.folder === folder)
    .slice(0, FOLDER_PREVIEW_COUNT)

// The files being moved into a folder, one from its menu or the ticked ones, and the name typed.
const folderTarget = ref<{ ids: string[]; label: string }>()
const draftFolder = ref('')
const isFolderOpen = computed({
  get: () => folderTarget.value !== undefined,
  set: (open: boolean) => {
    if (!open) folderTarget.value = undefined
  }
})
const everyFolder = computed(() => listFolders(documentSummaries.value))
const askFolder = (ids: string[], label: string): void => {
  const current = documentSummaries.value.find((summary) => summary.id === ids[0])?.folder
  draftFolder.value = ids.length === 1 ? (current ?? '') : ''
  folderTarget.value = { ids, label }
}
const moveToFolder = (folder: string): void => {
  const target = folderTarget.value
  folderTarget.value = undefined
  if (!target) return
  target.ids.forEach((fileId) => files.moveFileToFolder(fileId, folder))
  // The files just moved are shown where they went.
  if (folder.trim() !== '' && !openFolders.value.includes(folder.trim()))
    openFolders.value = toggleFolderOpen(openFolders.value, folder.trim())
  selection.clear()
}

// Renaming or deleting a folder changes each of its files, so a name already taken merges the two.
const folderEdit = ref<{ kind: 'rename' | 'delete'; folder: string }>()
const draftFolderName = ref('')
const isFolderEditOpen = computed({
  get: () => folderEdit.value !== undefined,
  set: (open: boolean) => {
    if (!open) folderEdit.value = undefined
  }
})
const askFolderEdit = (kind: 'rename' | 'delete', folder: string): void => {
  draftFolderName.value = folder
  folderEdit.value = { kind, folder }
}
const confirmFolderEdit = (): void => {
  const edit = folderEdit.value
  folderEdit.value = undefined
  if (!edit) return
  const target = edit.kind === 'rename' ? draftFolderName.value.trim() : ''
  if (edit.kind === 'rename' && (target === '' || target === edit.folder)) return
  fileIdsInFolder(documentSummaries.value, edit.folder).forEach((fileId) =>
    files.moveFileToFolder(fileId, target)
  )
  openFolders.value =
    edit.kind === 'rename'
      ? renameOpenFolder(openFolders.value, edit.folder, target)
      : openFolders.value.filter((name) => name !== edit.folder)
}
const chat = useAiChatStore()
const pageHref = window.location.href
// The chat each listed file came from, looked up once per list rather than once per use.
const chatIdOfFile = computed(
  () =>
    new Map(
      (filesPage.value?.items ?? []).map((summary) => [summary.id, chat.chatOfFile(summary.id)?.id])
    )
)
</script>

<template>
  <section aria-label="Files" class="bg-background flex min-h-0 flex-col overflow-y-auto">
    <!-- The list's own bar: the editor's drawing tools have nothing to act on here. -->
    <header class="flex min-h-11 items-center gap-1 border-b px-2 py-1 sm:gap-2">
      <span class="px-2 text-sm font-semibold">Designo</span>
      <div class="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
        <span v-if="saveError" class="text-destructive truncate text-sm" role="alert">
          {{ saveError }}
        </span>
        <span v-else-if="isDemo" class="text-muted-foreground text-sm max-md:hidden">
          Demo: edits stay in this tab
        </span>
        <ReconnectingNotice v-if="isReconnecting" />
        <AiChatButton variant="outline" />
        <Tooltip>
          <TooltipTrigger as-child>
            <Button
              variant="outline"
              size="sm"
              :aria-label="isScanning ? 'Scanning...' : 'Scan PDF for ATS'"
              :disabled="isScanning"
              @click="pdfScanInput?.click()"
            >
              <ScanSearch />
              <span class="max-md:hidden">{{ isScanning ? 'Scanning...' : 'Scan PDF' }}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent class="max-w-56">
            Checks a PDF from disk the way an applicant tracking system reads it.
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button
              variant="outline"
              size="sm"
              aria-label="Import PDF"
              :disabled="pendingPdfImport.file !== undefined"
              @click="pdfImportInput?.click()"
            >
              <FileInput />
              <span class="max-md:hidden">Import PDF</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent class="max-w-56">
            Makes a new file from a PDF, its text editable.
          </TooltipContent>
        </Tooltip>
        <Button size="sm" aria-label="New file" @click="createFile()">
          <Plus />
          <span class="max-md:hidden">New file</span>
        </Button>
        <input
          ref="pdfImportInput"
          type="file"
          accept="application/pdf,.pdf"
          class="hidden"
          aria-label="PDF file to import"
          @change="importChosenPdf"
        />
        <input
          ref="pdfScanInput"
          type="file"
          accept="application/pdf,.pdf"
          class="hidden"
          aria-label="PDF file to scan"
          @change="scanChosenPdf"
        />
        <SettingsMenu :can-share="false" :is-compact="false" @shortcuts="isShortcutsOpen = true" />
        <ShortcutsDialog v-model:open="isShortcutsOpen" />
        <AccountMenu
          v-if="account"
          :account="account"
          @sign-out="emit('signOut')"
          @access-refused="emit('accessRefused')"
        />
      </div>
    </header>
    <div class="flex flex-wrap items-center gap-2 border-b px-3 py-3 sm:px-4">
      <h1 class="text-lg font-semibold">Files</h1>
      <span v-if="filesPage" class="text-muted-foreground text-sm">{{ total }}</span>
      <!-- On a phone the search and sort take a row of their own, under the title. -->
      <div class="flex w-full gap-2 sm:ml-auto sm:w-auto">
        <div class="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
          <Search
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          />
          <Input
            v-model="query"
            type="search"
            placeholder="Search"
            aria-label="Search files"
            class="pl-8"
          />
        </div>
        <Select v-model="sort">
          <SelectTrigger aria-label="Sort files" class="w-36 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="updated">Last edited</SelectItem>
            <SelectItem value="name">Name</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>

    <p
      v-if="filesPage && filesPage.items.length === 0 && debouncedQuery"
      class="text-muted-foreground px-4 py-12 text-center text-sm"
    >
      No file matches.
    </p>
    <section
      v-else-if="filesPage && filesPage.items.length === 0"
      aria-label="No files yet"
      class="flex flex-col items-center gap-3 px-4 py-16 text-center"
    >
      <h2 class="text-base font-medium">No files yet</h2>
      <p class="text-muted-foreground max-w-sm text-sm">
        Start a blank file, or bring in a PDF to edit its text.
      </p>
      <div class="flex flex-wrap justify-center gap-2">
        <Button size="sm" @click="createFile()">
          <Plus />
          Create your first file
        </Button>
        <Button
          variant="outline"
          size="sm"
          :disabled="pendingPdfImport.file !== undefined"
          @click="pdfImportInput?.click()"
        >
          <FileInput />
          Import a PDF
        </Button>
      </div>
    </section>

    <div
      v-if="selection.tickedIds.value.length > 0"
      role="toolbar"
      aria-label="Selected files"
      class="bg-background sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b px-4 py-2"
    >
      <span class="text-sm font-medium">{{ selection.tickedIds.value.length }} selected</span>
      <Button variant="outline" size="sm" class="ml-auto" @click="selection.duplicateTicked()">
        <Copy />
        Duplicate
      </Button>
      <Button
        variant="outline"
        size="sm"
        @click="askFolder(selection.tickedIds.value, `${selection.tickedIds.value.length} files`)"
      >
        <FolderInput />
        Move to folder
      </Button>
      <Button variant="destructive" size="sm" @click="selection.isDeleteOpen.value = true">
        <Trash2 />
        Delete
      </Button>
      <Button variant="ghost" size="sm" @click="selection.clear()">Clear</Button>
    </div>

    <!-- Until the first list answers, so the page is never mistaken for having no files. -->
    <ul
      v-if="!filesPage"
      class="grid grid-cols-2 gap-3 p-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-4 sm:p-4"
      aria-label="Loading files"
      aria-busy="true"
    >
      <li v-for="placeholder in SKELETON_CARD_COUNT" :key="placeholder">
        <Card class="gap-0 overflow-hidden py-0">
          <Skeleton class="aspect-[4/3] w-full rounded-none" />
          <CardContent class="flex flex-col gap-2 px-3 py-3">
            <Skeleton class="h-3 w-3/5" />
            <Skeleton class="h-2.5 w-2/5" />
          </CardContent>
        </Card>
      </li>
    </ul>
    <section v-if="filesPage && folderGroups.length > 0" aria-label="Folders">
      <h2 class="text-muted-foreground px-4 pt-3 text-xs font-medium">
        Folders <span class="font-normal">{{ folderGroups.length }}</span>
      </h2>
      <ul
        class="grid grid-cols-2 gap-3 p-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-4 sm:p-4"
      >
        <li v-for="group in folderGroups" :key="group.label">
          <div class="relative h-44 sm:h-[13.75rem]">
            <!-- The tab and back panel are the shape; the front panel carries the name. -->
            <div
              class="absolute top-0 left-0 h-4 w-20 rounded-t-lg sm:w-24"
              :class="isFolderShown(group.folder) ? 'bg-folder-open' : 'bg-folder-back'"
            />
            <div
              class="bg-folder-back absolute inset-x-0 top-4 bottom-0 rounded-lg rounded-tl-none"
              :class="isFolderShown(group.folder) && 'ring-folder-open ring-2'"
            />
            <div class="absolute inset-x-3 top-7 flex gap-2 sm:inset-x-4" aria-hidden="true">
              <div
                v-for="(preview, previewIndex) in folderPreviews(group.folder)"
                :key="preview.id"
                class="bg-background relative h-[4.5rem] min-w-0 flex-1 overflow-hidden rounded-md sm:h-[6.25rem]"
                :class="previewIndex === 2 && 'hidden sm:block'"
              >
                <img
                  v-if="files.thumbnailUrl(preview)"
                  :src="files.thumbnailUrl(preview)"
                  alt=""
                  loading="lazy"
                  class="absolute inset-0 size-full object-cover"
                />
              </div>
            </div>
            <div
              class="bg-folder-front absolute inset-x-0 bottom-0 h-[4.25rem] rounded-lg sm:h-[5.25rem]"
            />
            <button
              type="button"
              class="focus-visible:ring-ring absolute inset-0 rounded-lg text-left outline-none focus-visible:ring-2"
              :aria-expanded="isFolderShown(group.folder)"
              @click="openFolders = toggleFolderOpen(openFolders, group.folder)"
            >
              <span
                class="absolute bottom-3 left-3 flex max-w-[calc(100%-3.5rem)] flex-col sm:bottom-4 sm:left-4"
              >
                <span class="truncate text-sm font-semibold">{{ group.label }}</span>
                <span class="text-foreground/75 truncate text-xs">
                  {{ group.count }} {{ group.count === 1 ? 'file' : 'files' }}
                </span>
              </span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button
                  variant="secondary"
                  size="icon"
                  class="absolute right-2 bottom-2 size-11 sm:size-8"
                  :aria-label="`Actions for folder ${group.folder}`"
                >
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem @select="askFolderEdit('rename', group.folder)">
                  <Pencil />
                  Rename folder
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  @select="askFolderEdit('delete', group.folder)"
                >
                  <Trash2 />
                  Delete folder
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </li>
      </ul>
    </section>
    <template v-for="group in filesPage ? groups : []" :key="group.label">
      <h2
        v-if="group.folder === undefined && (groups.length > 1 || group.listLabel !== 'File list')"
        class="text-muted-foreground px-4 pt-3 text-xs font-medium"
      >
        {{ group.label }}
      </h2>
      <h2
        v-else-if="group.folder !== undefined && isFolderShown(group.folder)"
        class="text-muted-foreground px-4 pt-3 text-xs font-medium"
      >
        {{ group.label }} <span class="font-normal">{{ group.count }}</span>
      </h2>
      <ul
        v-if="group.folder === undefined || isFolderShown(group.folder)"
        class="grid grid-cols-2 gap-3 p-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-4 sm:p-4"
        :aria-label="group.listLabel"
      >
        <li v-for="summary in group.items" :key="summary.id">
          <Card class="relative gap-0 overflow-hidden py-0">
            <!-- Always shown, because a touch screen has no hover to reveal it. -->
            <div
              class="bg-background/80 absolute top-1 left-1 z-10 grid size-8 place-items-center rounded-md"
            >
              <Checkbox
                :model-value="selection.tickedIds.value.includes(summary.id)"
                :aria-label="`Select ${summary.name}`"
                @update:model-value="selection.toggle(summary.id)"
              />
            </div>
            <button
              type="button"
              class="bg-canvas focus-visible:ring-ring relative block aspect-[4/3] w-full overflow-hidden outline-none focus-visible:ring-2"
              :aria-label="`Open ${summary.name}`"
              @click="openFile(summary.id)"
            >
              <img
                v-if="files.thumbnailUrl(summary)"
                :src="files.thumbnailUrl(summary)"
                alt=""
                loading="lazy"
                class="absolute inset-0 size-full object-contain"
              />
            </button>
            <CardContent class="flex items-start gap-1 px-3 py-2">
              <div class="min-w-0 flex-1">
                <Input
                  v-if="renamingId === summary.id"
                  ref="renameField"
                  v-model="draftName"
                  class="h-7 text-sm"
                  :aria-label="`Name of ${summary.name}`"
                  @keydown.enter="finishRename"
                  @keydown.escape="renamingId = undefined"
                  @blur="finishRename"
                />
                <p v-else class="truncate text-sm font-medium" @dblclick="startRename(summary)">
                  {{ summary.name }}
                </p>
                <p class="text-muted-foreground truncate text-xs">{{ editedLabel(summary) }}</p>
              </div>
              <Tooltip v-if="chatIdOfFile.get(summary.id)">
                <TooltipTrigger as-child>
                  <Button
                    as="a"
                    variant="ghost"
                    size="icon-sm"
                    class="shrink-0"
                    :href="chatLink(pageHref, chatIdOfFile.get(summary.id))"
                    :aria-label="`AI chat that made ${summary.name}`"
                    @click="followInApp($event, () => route.openChat(chatIdOfFile.get(summary.id)))"
                  >
                    <Sparkles />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>AI made this file: open the chat it came from</TooltipContent>
              </Tooltip>
              <!-- A menu rather than buttons that show on hover, which a touch screen never does. -->
              <DropdownMenu v-if="renamingId !== summary.id">
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="-mr-1 shrink-0"
                    :aria-label="
                      copiedId === summary.id ? 'Link copied' : `Actions for ${summary.name}`
                    "
                  >
                    <Check v-if="copiedId === summary.id" />
                    <Ellipsis v-else />
                  </Button>
                </DropdownMenuTrigger>
                <!-- Focus stays where an item put it: Rename has moved it to the name field. -->
                <DropdownMenuContent align="end" @close-auto-focus.prevent>
                  <DropdownMenuItem @select="pinnedIds = togglePinned(pinnedIds, summary.id)">
                    <PinOff v-if="pinnedIds.includes(summary.id)" />
                    <Pin v-else />
                    {{ pinnedIds.includes(summary.id) ? 'Unpin' : 'Pin' }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="startRename(summary)">
                    <Pencil />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="files.duplicateFile(summary.id)">
                    <Copy />
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    v-if="!isDemo"
                    @select="versionsOf = { id: summary.id, name: summary.name }"
                  >
                    <History />
                    Versions
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="askFolder([summary.id], summary.name)">
                    <FolderInput />
                    Move to folder
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="copyLink(summary.id)">
                    <Link />
                    Copy link
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    @select="fileToDelete = { id: summary.id, name: summary.name }"
                  >
                    <Trash2 />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardContent>
          </Card>
        </li>
      </ul>
    </template>

    <Pagination
      v-if="total > PAGE_SIZE"
      v-slot="{ page: currentPage }"
      v-model:page="page"
      :total="total"
      :items-per-page="PAGE_SIZE"
      :sibling-count="1"
      show-edges
      class="pb-6"
    >
      <PaginationContent v-slot="{ items }">
        <PaginationPrevious />
        <template v-for="(item, index) in items" :key="index">
          <PaginationItem
            v-if="item.type === 'page'"
            :value="item.value"
            :is-active="item.value === currentPage"
          >
            {{ item.value }}
          </PaginationItem>
          <PaginationEllipsis v-else :index="index" />
        </template>
        <PaginationNext />
      </PaginationContent>
    </Pagination>

    <Dialog v-model:open="isReportOpen">
      <DialogContent class="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ATS scan</DialogTitle>
          <DialogDescription :class="atsError && 'text-destructive'">
            {{ atsError ?? 'How an applicant tracking system reads the PDF.' }}
          </DialogDescription>
        </DialogHeader>
        <AtsReportList v-if="atsReport" :report="atsReport" class="text-sm" />
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="selection.isDeleteOpen.value">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {{ selection.tickedIds.value.length }} files?</DialogTitle>
          <DialogDescription> The files are deleted and cannot be restored. </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" @click="selection.isDeleteOpen.value = false">Cancel</Button>
          <Button variant="destructive" @click="selection.deleteTicked()">Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="isFolderOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move {{ folderTarget?.label }} to a folder</DialogTitle>
          <DialogDescription>
            Pick a folder, or type a new name. Leave it blank to take the files out of their folder.
          </DialogDescription>
        </DialogHeader>
        <div v-if="everyFolder.length > 0" class="flex flex-wrap gap-2">
          <Button
            v-for="folder in everyFolder"
            :key="folder"
            variant="outline"
            size="sm"
            @click="moveToFolder(folder)"
          >
            {{ folder }}
          </Button>
        </div>
        <Input
          v-model="draftFolder"
          placeholder="Folder name"
          aria-label="Folder name"
          maxlength="100"
          @keydown.enter="moveToFolder(draftFolder)"
        />
        <DialogFooter>
          <Button variant="outline" @click="folderTarget = undefined">Cancel</Button>
          <Button @click="moveToFolder(draftFolder)">
            {{ draftFolder.trim() === '' ? 'Remove from folder' : 'Move' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="isFolderEditOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {{ folderEdit?.kind === 'rename' ? 'Rename folder' : 'Delete folder' }}
            {{ folderEdit?.folder }}{{ folderEdit?.kind === 'delete' ? '?' : '' }}
          </DialogTitle>
          <DialogDescription v-if="folderEdit?.kind === 'rename'">
            Every file in it follows. A name that is taken merges the two folders.
          </DialogDescription>
          <DialogDescription v-else>
            Its {{ fileIdsInFolder(documentSummaries, folderEdit?.folder ?? '').length }} files
            stay; they leave the folder.
          </DialogDescription>
        </DialogHeader>
        <Input
          v-if="folderEdit?.kind === 'rename'"
          v-model="draftFolderName"
          aria-label="New folder name"
          maxlength="100"
          @keydown.enter="confirmFolderEdit"
        />
        <DialogFooter>
          <Button variant="outline" @click="folderEdit = undefined">Cancel</Button>
          <Button
            :variant="folderEdit?.kind === 'delete' ? 'destructive' : 'default'"
            @click="confirmFolderEdit"
          >
            {{ folderEdit?.kind === 'rename' ? 'Rename' : 'Delete' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <FileVersionsDialog :file="versionsOf" @close="versionsOf = undefined" />

    <Dialog v-model:open="isDeleteOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {{ fileToDelete?.name }}?</DialogTitle>
          <DialogDescription> The file is deleted and cannot be restored. </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" @click="fileToDelete = undefined">Cancel</Button>
          <Button variant="destructive" @click="confirmDelete">Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>
</template>
