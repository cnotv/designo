<script setup lang="ts">
import { Ellipsis, ExternalLink, RefreshCw, Unlink } from 'lucide-vue-next'
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useFilesStore } from '../stores/files.ts'
import { useLibrariesStore } from '../stores/libraries.ts'

const props = defineProps<{ componentId: string; name: string }>()

const files = useFilesStore()
const libraries = useLibrariesStore()
const link = computed(() => files.activeDocument?.libraries?.[props.componentId])
const state = computed(() => libraries.statuses[props.componentId]?.state)
</script>

<template>
  <template v-if="link">
    <Badge v-if="state === 'update'">Update</Badge>
    <Badge v-else-if="state === 'missing'" variant="destructive">Source gone</Badge>
    <Badge v-else variant="outline">Library</Badge>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="ghost" size="icon-xs" :aria-label="`Library options for ${name}`">
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="w-64">
        <DropdownMenuLabel class="font-normal">
          Read only copy from {{ link.fileName }}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem :disabled="state !== 'update'" @select="libraries.update(componentId)">
          <RefreshCw />
          Accept update
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="state === 'missing' || link.source.accountId !== undefined"
          @select="libraries.goToOriginal(componentId)"
        >
          <ExternalLink />
          Go to original
        </DropdownMenuItem>
        <DropdownMenuItem @select="libraries.unlink(componentId)">
          <Unlink />
          Unlink
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </template>
</template>
