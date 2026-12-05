<script setup lang="ts">
import { Redo2, Undo2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { pickHistoryStep } from '../editing/history.ts'
import { useEditorStore } from '../stores/editor.ts'

// Undo and redo in one button for narrow toolbars: a tap steps, a held press lists both.
const editor = useEditorStore()
const step = computed(() => pickHistoryStep(editor.canUndo, editor.canRedo))

// The click that ends a held press must not also step.
const wasHeld = ref(false)
const onPress = (): void => {
  wasHeld.value = false
}
const onMenu = (isOpen: boolean): void => {
  if (isOpen) wasHeld.value = true
}
const onClick = (): void => {
  if (wasHeld.value || !step.value) return
  editor[step.value]()
}
</script>

<template>
  <ContextMenu @update:open="onMenu">
    <ContextMenuTrigger as-child>
      <Button
        variant="ghost"
        size="icon-sm"
        class="select-none [-webkit-touch-callout:none]"
        :aria-label="step === 'redo' ? 'Redo' : 'Undo'"
        :disabled="!step"
        @pointerdown="onPress"
        @click="onClick"
      >
        <Redo2 v-if="step === 'redo'" />
        <Undo2 v-else />
      </Button>
    </ContextMenuTrigger>
    <ContextMenuContent>
      <ContextMenuItem :disabled="!editor.canUndo" @select="editor.undo"
        ><Undo2 /> Undo</ContextMenuItem
      >
      <ContextMenuItem :disabled="!editor.canRedo" @select="editor.redo"
        ><Redo2 /> Redo</ContextMenuItem
      >
    </ContextMenuContent>
  </ContextMenu>
</template>
