<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  AA_LARGE_RATIO,
  AA_NORMAL_RATIO,
  backgroundColourBehind,
  contrastRatio,
  isLargeText,
  suggestPassingColour
} from '../editing/contrast.ts'
import { useEditorStore } from '../stores/editor.ts'

const props = defineProps<{ nodeId: string }>()
const editor = useEditorStore()

const RATIO_DECIMALS = 1

// The ratio a text must reach: large text needs less. Null for a layer that is not text.
const verdict = computed(() => {
  const node = editor.document?.nodes[props.nodeId]
  if (!editor.document || node?.type !== 'text' || !node.fill || node.gradient) return undefined
  const background = backgroundColourBehind(editor.document, props.nodeId)
  const needed = isLargeText(node.fontSize, node.fontWeight) ? AA_LARGE_RATIO : AA_NORMAL_RATIO
  const ratio = contrastRatio(node.fill, background)
  return {
    ratio: ratio.toFixed(RATIO_DECIMALS),
    passes: ratio >= needed,
    suggestion: suggestPassingColour(node.fill, background, needed),
    suggestedRatio: (suggestion: string) =>
      contrastRatio(suggestion, background).toFixed(RATIO_DECIMALS)
  }
})
</script>

<template>
  <div v-if="verdict" class="flex flex-col gap-1.5" data-testid="contrast">
    <div class="flex items-center gap-2">
      <Badge :variant="verdict.passes ? 'secondary' : 'destructive'">
        {{ verdict.ratio }} {{ verdict.passes ? 'Passes AA' : 'Fails AA' }}
      </Badge>
    </div>
    <Button
      v-if="!verdict.passes && verdict.suggestion"
      variant="outline"
      size="sm"
      class="h-8 justify-start gap-2 text-xs"
      @click="editor.updateNode(props.nodeId, { fill: verdict.suggestion })"
    >
      <span
        class="size-3 shrink-0 rounded-sm border"
        :style="{ backgroundColor: verdict.suggestion }"
      />
      Use {{ verdict.suggestion }}, ratio {{ verdict.suggestedRatio(verdict.suggestion) }}
    </Button>
  </div>
</template>
