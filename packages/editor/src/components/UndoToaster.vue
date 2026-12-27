<script setup lang="ts">
import { watch } from 'vue'
import { toast } from 'vue-sonner'
import { Toaster } from '@/components/ui/sonner'
import { useEditorStore } from '../stores/editor.ts'

const editor = useEditorStore()

const announce = (count: number): void => {
  toast(count === 1 ? 'Layer deleted' : `${count} layers deleted`, {
    action: { label: 'Restore', onClick: () => editor.undo() }
  })
}

watch(
  () => editor.lastDeletion,
  (deletion) => {
    if (deletion) announce(deletion.count)
  }
)
</script>

<template>
  <!-- On a phone the tool bar sits along the bottom, so the toast rides above it. -->
  <Toaster
    position="bottom-center"
    :offset="{ bottom: '3.5rem' }"
    :mobile-offset="{ bottom: '3.5rem' }"
    :duration="6000"
  />
</template>
