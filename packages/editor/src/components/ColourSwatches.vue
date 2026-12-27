<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFilesStore } from '../stores/files.ts'
import { collectFileColours } from '../editing/swatches.ts'
import { RECENT_COLOUR_LIMIT, useRecentColours } from '../composables/useRecentColours.ts'

const FILE_COLOUR_LIMIT = 6

const emit = defineEmits<{ pick: [colour: string] }>()
const files = useFilesStore()
const { recent } = useRecentColours()

const fileColours = computed(() => {
  const document = files.activeDocument
  return document
    ? collectFileColours(document, FILE_COLOUR_LIMIT + RECENT_COLOUR_LIMIT)
        .filter((colour) => !recent.value.includes(colour))
        .slice(0, FILE_COLOUR_LIMIT)
    : []
})

const rows = computed(() =>
  [
    { label: 'Recent colours', colours: recent.value },
    { label: 'Colours in this file', colours: fileColours.value }
  ].filter((row) => row.colours.length > 0)
)
</script>

<template>
  <div class="flex flex-col gap-1">
    <div
      v-for="row in rows"
      :key="row.label"
      role="group"
      :aria-label="row.label"
      class="flex flex-wrap gap-1"
    >
      <Tooltip v-for="colour in row.colours" :key="colour">
        <TooltipTrigger as-child>
          <Button
            variant="outline"
            size="icon-xs"
            class="pointer-coarse:size-8"
            :style="{ backgroundColor: colour }"
            :aria-label="`${row.label}: ${colour}`"
            @click="emit('pick', colour)"
          />
        </TooltipTrigger>
        <TooltipContent>{{ colour }}</TooltipContent>
      </Tooltip>
    </div>
  </div>
</template>
