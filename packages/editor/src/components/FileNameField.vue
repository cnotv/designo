<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { Input } from '@/components/ui/input'
import { renameOperationFor } from '../editing/fileNames.ts'
import { useFilesStore } from '../stores/files.ts'

const files = useFilesStore()
const { documentSummaries, selectedFileId } = storeToRefs(files)

const currentName = computed(
  () => documentSummaries.value.find((summary) => summary.id === selectedFileId.value)?.name
)
const draftName = ref(currentName.value ?? '')
const field = ref<{ $el: HTMLInputElement }>()

// The file list is the source of truth, so a rename from the list or another tab shows here too.
watch(currentName, (name) => (draftName.value = name ?? ''))

const keepName = (): void => {
  const fileId = selectedFileId.value
  if (fileId && currentName.value && renameOperationFor(currentName.value, draftName.value))
    files.renameFile(fileId, draftName.value)
  // A blank name is refused, so the field goes back to the name the file has.
  draftName.value = currentName.value ?? ''
}

const leaveName = (): void => {
  draftName.value = currentName.value ?? ''
  field.value?.$el.blur()
}
</script>

<template>
  <Input
    v-if="currentName !== undefined"
    ref="field"
    v-model="draftName"
    aria-label="File name"
    class="h-7 min-w-0 max-w-48 flex-1 text-sm max-md:mx-1 max-md:max-w-none max-md:text-center md:w-32 md:flex-none"
    @keydown.enter="field?.$el.blur()"
    @keydown.escape="leaveName"
    @blur="keepName"
  />
</template>
