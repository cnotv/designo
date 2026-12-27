<script setup lang="ts">
import { Info, LayoutGrid } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFilesStore } from '../stores/files.ts'
import { useRouteStore } from '../stores/route.ts'

const DOCS_SELF_HOSTING_URL = 'https://cnotv.github.io/designo/guides/self-hosting'

const files = useFilesStore()
const route = useRouteStore()
const { documentSummaries, selectedFileId, isDemo } = storeToRefs(files)

const currentName = computed(
  () => documentSummaries.value.find((summary) => summary.id === selectedFileId.value)?.name
)
</script>

<template>
  <section aria-label="Files" class="flex shrink-0 items-center gap-1 px-1 py-1">
    <Button
      variant="ghost"
      size="sm"
      class="min-w-0 flex-1 justify-start"
      @click="route.openList()"
    >
      <LayoutGrid class="text-muted-foreground" />
      <span class="text-muted-foreground font-semibold">Files</span>
      <Badge v-if="documentSummaries.length > 0" variant="secondary">{{
        documentSummaries.length
      }}</Badge>
      <span v-if="currentName" class="truncate font-normal">{{ currentName }}</span>
      <span class="sr-only">show all</span>
    </Button>
    <Tooltip v-if="isDemo">
      <TooltipTrigger as-child>
        <Button as-child variant="ghost" size="icon-xs">
          <a :href="DOCS_SELF_HOSTING_URL" aria-label="Self-host Designo">
            <Info />
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent class="max-w-56">
        No Designo server is behind this page, so it shows a sample. Click to self-host Designo,
        keep files and connect agents.
      </TooltipContent>
    </Tooltip>
    <Tooltip v-else-if="documentSummaries.length === 0">
      <TooltipTrigger as-child>
        <Button variant="ghost" size="icon-xs" aria-label="No files yet">
          <Info />
        </Button>
      </TooltipTrigger>
      <TooltipContent class="max-w-56">
        No files yet. Open the files list to make one, or ask an agent to call create_file through
        the Designo MCP server.
      </TooltipContent>
    </Tooltip>
  </section>
</template>
