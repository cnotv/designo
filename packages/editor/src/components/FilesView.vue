<script setup lang="ts">
import type { DocumentSummary, FilesPage, FilesSort } from '@designo/storage'
import { refDebounced } from '@vueuse/core'
import { ArrowLeft, Check, Ellipsis, Link, Pencil, Plus, Search, Trash2 } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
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
import { cn } from '@/lib/utilities'
import { useFileActions } from '../composables/useFileActions.ts'
import { useFilesStore } from '../stores/files.ts'
import { useFilesViewStore } from '../stores/filesView.ts'

const PAGE_SIZE = 24
const SEARCH_DELAY_MILLISECONDS = 250

const files = useFilesStore()
const filesView = useFilesViewStore()
const { documentSummaries, selectedFileId } = storeToRefs(files)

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

const openFile = (fileId: string): void => {
  void filesView.closeIntoFile(() => files.selectFile(fileId))
}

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
const renameField = useTemplateRef<{ $el: HTMLInputElement }[]>('renameField')

const startRename = async (summary: DocumentSummary): Promise<void> => {
  markRename(summary)
  await nextTick()
  renameField.value?.[0]?.$el.select()
}

// A new file opens in the editor, where it is drawn on at once.
const createFile = async (): Promise<void> => {
  const fileId = await files.createFile()
  if (fileId) filesView.close()
}

const total = computed(() => filesPage.value?.total ?? 0)
</script>

<template>
  <section aria-label="Files" class="bg-background flex min-h-0 flex-col overflow-y-auto">
    <header class="flex flex-wrap items-center gap-2 border-b px-3 py-3 sm:px-4">
      <Button variant="ghost" size="sm" @click="filesView.close()">
        <ArrowLeft />
        Editor
      </Button>
      <h1 class="text-lg font-semibold">Files</h1>
      <span class="text-muted-foreground text-sm">{{ total }}</span>
      <!-- On a phone the search and sort take a row of their own, under the title. -->
      <div class="order-last flex w-full gap-2 sm:order-none sm:ml-auto sm:w-auto">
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
      <Button size="sm" class="ml-auto sm:ml-0" @click="createFile">
        <Plus />
        New file
      </Button>
    </header>

    <p
      v-if="filesPage && filesPage.items.length === 0"
      class="text-muted-foreground px-4 py-12 text-center text-sm"
    >
      {{ debouncedQuery ? 'No file matches.' : 'No files yet.' }}
    </p>

    <ul
      class="grid grid-cols-2 gap-3 p-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-4 sm:p-4"
      aria-label="File list"
    >
      <li v-for="summary in filesPage?.items ?? []" :key="summary.id">
        <Card
          :class="
            cn('gap-0 overflow-hidden py-0', summary.id === selectedFileId && 'ring-primary ring-2')
          "
        >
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
                <DropdownMenuItem @select="startRename(summary)">
                  <Pencil />
                  Rename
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
