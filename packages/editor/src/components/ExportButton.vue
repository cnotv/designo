<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { Download } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEditorStore } from '../stores/editor.ts'
import { useExportStore } from '../stores/export.ts'

const editor = useEditorStore()
const exporter = useExportStore()
const { settings, isExporting } = storeToRefs(exporter)
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        variant="ghost"
        size="sm"
        aria-label="Export"
        :disabled="isExporting || !editor.document"
        @click="exporter.run"
      >
        <Download />
        <span class="max-md:hidden">Export</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>
      Export as {{ settings.format.toUpperCase() }}; change the format in the Export section
    </TooltipContent>
  </Tooltip>
</template>
