<script setup lang="ts">
import AccessGate from './components/AccessGate.vue'
import SignedInWorkspace from './components/SignedInWorkspace.vue'
import ShareViewer from './components/ShareViewer.vue'
import { useAccessGate } from './composables/useAccessGate.ts'
import { useTheme } from './composables/useTheme.ts'
import { shareTokenFromSearch } from './editing/shareLinks.ts'

const { screen, recheck, signOut } = useAccessGate()
// A view link needs no sign-in, so it stands outside the gate.
const shareToken = shareTokenFromSearch(window.location.search)
// Applied here so the sign in screens follow the chosen scheme too.
useTheme()
</script>

<template>
  <ShareViewer v-if="shareToken" :token="shareToken" />
  <div v-else-if="screen.screen === 'loading'" class="bg-background h-screen" />
  <!-- The workspace only exists once access is settled, so it never polls the files API signed out. -->
  <SignedInWorkspace
    v-else-if="screen.screen === 'editor'"
    :account="screen.account"
    @access-refused="recheck"
    @sign-out="signOut"
  />
  <AccessGate v-else :screen="screen" @sign-out="signOut" />
</template>
