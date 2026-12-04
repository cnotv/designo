<script setup lang="ts">
import { Check, File, Info, Link, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utilities'
import { fileLink } from '../editing/fileLinks.ts'
import { useFilesStore } from '../stores/files.ts'
import SidebarSection from './SidebarSection.vue'

const DOCS_SELF_HOSTING_URL = 'https://cnotv.github.io/designo/guides/self-hosting'

const files = useFilesStore()
const { documentSummaries, selectedFileId, isDemo } = storeToRefs(files)

const currentName = computed(
  () => documentSummaries.value.find((summary) => summary.id === selectedFileId.value)?.name
)

const renamingId = ref<string>()
const draftName = ref('')
const renameField = useTemplateRef<{ $el: HTMLInputElement }[]>('renameField')

const startRename = async (fileId: string): Promise<void> => {
  renamingId.value = fileId
  draftName.value = documentSummaries.value.find((summary) => summary.id === fileId)?.name ?? ''
  await nextTick()
  renameField.value?.[0]?.$el.select()
}

const finishRename = (): void => {
  const fileId = renamingId.value
  renamingId.value = undefined
  if (fileId) files.renameFile(fileId, draftName.value)
}

// A new file opens with its name selected, so typing names it and Enter keeps it.
const createAndName = async (): Promise<void> => {
  const fileId = await files.createFile()
  if (fileId) await startRename(fileId)
}

const COPIED_MARK_MILLISECONDS = 1500
const copiedId = ref<string>()

// A page served over plain HTTP from another machine has no clipboard, so the link is shown instead.
const copyLink = async (fileId: string): Promise<void> => {
  const link = fileLink(window.location.href, fileId)
  try {
    await navigator.clipboard.writeText(link)
  } catch {
    files.reportError(`Copy this link: ${link}`)
    return
  }
  copiedId.value = fileId
  setTimeout(() => (copiedId.value = undefined), COPIED_MARK_MILLISECONDS)
}

const fileToDelete = ref<{ id: string; name: string }>()
const isDeleteOpen = computed({
  get: () => fileToDelete.value !== undefined,
  set: (open: boolean) => {
    if (!open) fileToDelete.value = undefined
  }
})
const confirmDelete = (): void => {
  const target = fileToDelete.value
  fileToDelete.value = undefined
  if (target) void files.deleteFile(target.id)
}
</script>

<template>
  <SidebarSection
    title="Files"
    is-closed-by-default
    :count="documentSummaries.length"
    :detail="currentName"
  >
    <template #actions>
      <Tooltip v-if="isDemo">
        <TooltipTrigger as-child>
          <Button as-child variant="ghost" size="icon-xs">
            <a :href="DOCS_SELF_HOSTING_URL" aria-label="Self-host Designo">
              <Info />
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent class="max-w-56">
          No Designo server is behind this page, so it shows a sample. Click to self-host Designo,
          keep files and connect agents.
        </TooltipContent>
      </Tooltip>
      <Tooltip v-else-if="documentSummaries.length === 0">
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon-xs" aria-label="No files yet">
            <Info />
          </Button>
        </TooltipTrigger>
        <TooltipContent class="max-w-56">
          No files yet. Press + to make one, or ask an agent to call create_file through the Designo
          MCP server.
        </TooltipContent>
      </Tooltip>
      <Button variant="ghost" size="icon-xs" aria-label="New file" @click="createAndName">
        <Plus />
      </Button>
    </template>
    <nav aria-label="Files" class="flex flex-col gap-0.5 px-1 pb-1">
      <div
        v-for="summary in documentSummaries"
        :key="summary.id"
        class="group flex items-center gap-0.5"
      >
        <Input
          v-if="renamingId === summary.id"
          ref="renameField"
          v-model="draftName"
          class="h-7 flex-1 text-xs"
          :aria-label="`Name of ${summary.name}`"
          @keydown.enter="finishRename"
          @keydown.escape="renamingId = undefined"
          @blur="finishRename"
        />
        <Button
          v-else
          variant="ghost"
          size="xs"
          :class="
            cn(
              'h-7 min-w-0 flex-1 justify-start font-normal',
              summary.id === selectedFileId && 'bg-accent'
            )
          "
          :aria-current="summary.id === selectedFileId ? 'page' : undefined"
          @click="files.selectFile(summary.id)"
          @dblclick="startRename(summary.id)"
        >
          <File class="text-muted-foreground" />
          <span class="truncate">{{ summary.name }}</span>
        </Button>
        <template v-if="renamingId !== summary.id">
          <Button
            variant="ghost"
            size="icon-xs"
            class="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
            :aria-label="
              copiedId === summary.id
                ? `Link to ${summary.name} copied`
                : `Copy link to ${summary.name}`
            "
            :title="copiedId === summary.id ? 'Link copied' : 'Copy link'"
            @click="copyLink(summary.id)"
          >
            <Check v-if="copiedId === summary.id" />
            <Link v-else />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            class="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
            :aria-label="`Rename ${summary.name}`"
            @click="startRename(summary.id)"
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            class="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
            :aria-label="`Delete ${summary.name}`"
            @click="fileToDelete = { id: summary.id, name: summary.name }"
          >
            <Trash2 />
          </Button>
        </template>
      </div>
    </nav>
  </SidebarSection>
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
</template>
