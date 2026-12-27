<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { OPACITY_PRESETS } from '../editing/opacityKeys.ts'
import { readSharedStyle } from '../editing/sharedStyle.ts'
import type { SharedStyleKey } from '../editing/types.ts'
import { useEditorStore } from '../stores/editor.ts'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Info } from 'lucide-vue-next'

const HEX_COLOR = /^#[\da-f]{6}$/i
const NO_COLOUR = '#000000'

const editor = useEditorStore()

const shared = (key: SharedStyleKey) =>
  editor.document ? readSharedStyle(editor.document, editor.selection, key) : undefined

const fields: readonly { key: SharedStyleKey; label: string }[] = [
  { key: 'fill', label: 'Fill' },
  { key: 'stroke', label: 'Stroke' }
]

const rows = computed(() =>
  fields.map(({ key, label }) => {
    const current = shared(key)
    const value = current?.kind === 'same' ? current.value : null
    return {
      key,
      label,
      isMixed: current?.kind === 'mixed',
      text: value?.slice(0, 7) ?? '',
      swatch: value?.slice(0, 7) ?? NO_COLOUR
    }
  })
)

const chooseColour = (key: SharedStyleKey, event: Event): void => {
  const raw = (event.target as HTMLInputElement).value.trim()
  const colour = raw.startsWith('#') ? raw : `#${raw}`
  if (HEX_COLOR.test(colour)) editor.setSelectionColour(key, colour.toLowerCase())
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-1">
      <p>{{ editor.selection.length }} layers selected</p>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon-xs" aria-label="About editing several layers"
            ><Info
          /></Button>
        </TooltipTrigger>
        <TooltipContent
          >A change here applies to every selected layer. A field reads Mixed when they
          differ.</TooltipContent
        >
      </Tooltip>
    </div>
    <div v-for="row in rows" :key="row.key" class="flex flex-col gap-1.5">
      <Label :for="`shared-${row.key}`">{{ row.label }}</Label>
      <div class="flex gap-2">
        <Input
          type="color"
          :aria-label="`${row.label} colour of all selected layers`"
          :model-value="row.swatch"
          class="size-7 shrink-0"
          @change="chooseColour(row.key, $event)"
        />
        <Input
          :id="`shared-${row.key}`"
          :model-value="row.text"
          :placeholder="row.isMixed ? 'Mixed' : 'None'"
          class="h-7 min-w-0 font-mono text-xs"
          @change="chooseColour(row.key, $event)"
        />
      </div>
    </div>
    <div class="flex flex-col gap-1.5">
      <Label>Opacity %</Label>
      <div class="flex gap-1">
        <Button
          v-for="preset in OPACITY_PRESETS"
          :key="preset"
          variant="outline"
          size="sm"
          class="max-md:min-h-8 flex-1"
          @click="editor.setSelectionOpacity(preset)"
          >{{ preset }}</Button
        >
      </div>
    </div>
  </div>
</template>
