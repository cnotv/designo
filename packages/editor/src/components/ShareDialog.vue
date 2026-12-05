<script setup lang="ts">
import { CircleAlert, Copy, Link, Unlink } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useShareSetting } from '../composables/useShareSetting.ts'
import { SAMPLE_SHARE_TOKEN, shareLink } from '../editing/shareLinks.ts'

/**
 * Where an owner creates, copies and ends a file's view link. The demo has no server to share
 * from, so it shows the viewer on its sample instead.
 */
const props = defineProps<{ fileId: string; isDemo: boolean }>()
const emit = defineEmits<{ accessRefused: [] }>()
const open = defineModel<boolean>('open', { required: true })

const sharing = useShareSetting(() => emit('accessRefused'))
const link = computed(() =>
  props.isDemo ? shareLink(window.location.href, SAMPLE_SHARE_TOKEN) : sharing.link.value
)
const { isBusy, error } = sharing
const isCopied = ref(false)

watch(open, (isOpen) => {
  isCopied.value = false
  if (isOpen && !props.isDemo) void sharing.load(props.fileId)
})

const copy = async (): Promise<void> => {
  if (!link.value) return
  await navigator.clipboard.writeText(link.value)
  isCopied.value = true
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Share for viewing</DialogTitle>
        <DialogDescription>
          {{
            isDemo
              ? 'The demo has no server, so this link shows the viewer on a sample.'
              : 'Anyone with the link can look at this design without signing in. Only you can edit it.'
          }}
        </DialogDescription>
      </DialogHeader>

      <Alert v-if="error" variant="destructive" role="alert">
        <CircleAlert />
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>

      <template v-if="link">
        <div class="flex gap-2">
          <Input :model-value="link" readonly aria-label="View link" />
          <Button @click="copy"><Copy /> {{ isCopied ? 'Copied' : 'Copy' }}</Button>
        </div>
        <div class="flex items-center justify-between gap-2">
          <Button as="a" variant="outline" :href="link" target="_blank" rel="noopener">
            Open the viewer
          </Button>
          <Button
            v-if="!isDemo"
            variant="destructive"
            :disabled="isBusy"
            @click="sharing.stop(fileId)"
          >
            <Unlink /> Stop sharing
          </Button>
        </div>
      </template>
      <Button v-else :disabled="isBusy" @click="sharing.start(fileId)">
        <Link /> Create view link
      </Button>
    </DialogContent>
  </Dialog>
</template>
