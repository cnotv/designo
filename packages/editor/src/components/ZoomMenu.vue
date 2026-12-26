<script setup lang="ts">
import { Maximize } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useEditorStore } from '../stores/editor.ts'
import ZoomItems from './ZoomItems.vue'

const PERCENT = 100

const editor = useEditorStore()
const zoomLabel = computed(() => `${Math.round(editor.viewport.scale * PERCENT)}%`)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" size="sm" title="Zoom">
        <Maximize />
        <span class="sr-only">Zoom</span>
        <span class="tabular-nums">{{ zoomLabel }}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-56">
      <ZoomItems />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
