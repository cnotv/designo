<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onMounted } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  findMissingFontFamily,
  REPLACEMENT_FONT_FAMILY,
  toFamilyLookup
} from '../editing/missingFont.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useFontFamilyListStore } from '../stores/fontFamilyList.ts'
import { useUploadedFontsStore } from '../stores/uploadedFonts.ts'

const props = defineProps<{ nodeId: string }>()
const editor = useEditorStore()
const familyList = useFontFamilyListStore()
const { families, status } = storeToRefs(familyList)
const uploaded = useUploadedFontsStore()

// Shared with the picker: fetched once for the session, so a text's font is known without opening it.
onMounted(() => {
  void familyList.load()
  void uploaded.load()
})

// Nothing is said until the list is in: a font is not missing just because the list has not come.
const missing = computed(() => {
  const node = editor.document?.nodes[props.nodeId]
  if (node?.type !== 'text' || status.value !== 'ready') return undefined
  return findMissingFontFamily(
    node.fontFamily,
    toFamilyLookup([
      ...families.value.map((entry) => entry.family),
      ...uploaded.fonts.map((font) => font.family)
    ])
  )
})
</script>

<template>
  <div v-if="missing" class="flex flex-col gap-1.5" data-testid="missing-font">
    <Badge variant="destructive" class="max-w-full">
      <span class="truncate">{{ missing }} is not available</span>
    </Badge>
    <Button
      variant="outline"
      size="sm"
      class="h-8 justify-start text-xs"
      @click="editor.updateNode(props.nodeId, { fontFamily: REPLACEMENT_FONT_FAMILY })"
    >
      Use {{ REPLACEMENT_FONT_FAMILY }} instead
    </Button>
  </div>
</template>
