<script setup lang="ts">
import { presenceColor } from '@designo/sync'
import { onUnmounted, watch } from 'vue'
import { TooltipProvider } from '@/components/ui/tooltip'
import AiChatPage from './AiChatPage.vue'
import EditorWorkspace from './EditorWorkspace.vue'
import FilesView from './FilesView.vue'
import { useFilesStore } from '../stores/files.ts'
import { useRouteStore } from '../stores/route.ts'
import { disposeFilesStore } from '../stores/workspace.ts'
import type { SignedInAccount } from '../editing/types.ts'

const props = defineProps<{ account?: SignedInAccount }>()
const emit = defineEmits<{ accessRefused: []; signOut: [] }>()

const files = useFilesStore()
const route = useRouteStore()
watch(
  () => files.accessRefused,
  (refused) => {
    if (refused) emit('accessRefused')
  }
)
// After the editor's own stores, which end as it unmounts.
onUnmounted(disposeFilesStore)
// A signed-in person is shown to the others by name; a visitor keeps the guest name made for the tab.
watch(
  () => props.account?.name,
  (name) => {
    if (name) files.updatePresence({ user: { name, color: presenceColor(name), kind: 'person' } })
  },
  { immediate: true }
)
</script>

<template>
  <TooltipProvider :delay-duration="400">
    <!-- The list comes before any file: while it shows, the editor and its file are not loaded. -->
    <!-- Inside the workspace, so moving to the files and back keeps a working chat going. -->
    <AiChatPage v-if="route.isChat" :is-signed-in="account !== undefined" />
    <EditorWorkspace
      v-else-if="route.fileId"
      :account="account"
      @access-refused="emit('accessRefused')"
      @sign-out="emit('signOut')"
    />
    <FilesView
      v-else
      class="h-dvh"
      :account="account"
      @access-refused="emit('accessRefused')"
      @sign-out="emit('signOut')"
    />
  </TooltipProvider>
</template>
