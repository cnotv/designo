<script setup lang="ts">
import { computed, watch } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useFileVersions } from '../composables/useFileVersions.ts'
import { useFilesStore } from '../stores/files.ts'

const props = defineProps<{ file: { id: string; name: string } | undefined }>()
const emit = defineEmits<{ close: [] }>()

const files = useFilesStore()
const { versions, isLoading, load } = useFileVersions()
const isOpen = computed({
  get: () => props.file !== undefined,
  set: (open: boolean) => {
    if (!open) emit('close')
  }
})

watch(
  () => props.file?.id,
  (fileId) => {
    if (fileId) void load(fileId)
  },
  { immediate: true }
)

const AUTHOR_LABELS = { you: 'You', agent: 'Agent edit' } as const

const timeOf = (savedAt: number): string =>
  new Date(savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const restore = async (versionId: string): Promise<void> => {
  const fileId = props.file?.id
  if (fileId) await files.restoreVersion(fileId, versionId)
  emit('close')
}
</script>

<template>
  <Dialog v-model:open="isOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Versions of {{ file?.name }}</DialogTitle>
        <DialogDescription>
          Restoring opens the old version as a copy, so nothing is overwritten.
        </DialogDescription>
      </DialogHeader>
      <ul
        v-if="versions.length > 0"
        aria-label="Versions"
        class="flex max-h-80 flex-col gap-1 overflow-y-auto"
      >
        <li
          v-for="version in versions"
          :key="version.id"
          class="flex items-center justify-between gap-3 rounded-md px-2 py-1"
        >
          <span class="flex flex-col text-sm">
            <span>{{ timeOf(version.savedAt) }}</span>
            <span class="text-muted-foreground">{{ AUTHOR_LABELS[version.author] }}</span>
          </span>
          <Button variant="outline" size="sm" @click="restore(version.id)">
            Restore as a copy
            <span class="sr-only">from {{ timeOf(version.savedAt) }}</span>
          </Button>
        </li>
      </ul>
      <p v-else-if="!isLoading" class="text-muted-foreground text-sm">
        No earlier versions yet. One is kept as you edit.
      </p>
    </DialogContent>
  </Dialog>
</template>
