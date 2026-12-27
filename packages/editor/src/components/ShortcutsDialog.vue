<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { shortcutGroups } from '../editing/shortcutGroups.ts'

/** Every keyboard shortcut in one place, opened from Settings or by pressing ?. */
const open = defineModel<boolean>('open', { required: true })

const groups = shortcutGroups(/Mac|iPhone|iPad/.test(navigator.platform))

const isTypingOrInOverlay = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  (target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null ||
    target.closest('input, textarea, select, [contenteditable="true"]') !== null)

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.key !== '?' || event.metaKey || event.ctrlKey || isTypingOrInOverlay(event.target))
    return
  event.preventDefault()
  open.value = true
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription>Press ? any time to open this list.</DialogDescription>
      </DialogHeader>
      <div class="grid gap-6 sm:grid-cols-2">
        <section v-for="group in groups" :key="group.title" :aria-label="group.title">
          <h3 class="text-muted-foreground mb-2 text-xs font-semibold">{{ group.title }}</h3>
          <ul class="flex flex-col gap-1.5">
            <li
              v-for="entry in group.entries"
              :key="entry.label"
              class="flex items-center justify-between gap-3"
            >
              <span>{{ entry.label }}</span>
              <Kbd>{{ entry.keys }}</Kbd>
            </li>
          </ul>
        </section>
      </div>
    </DialogContent>
  </Dialog>
</template>
