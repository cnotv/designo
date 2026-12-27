<script setup lang="ts">
import { hasLayerEffects, hasShadow, type DesignNode, type DesignNodePatch } from '@designo/core'
import { Minus, Plus } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  BLEND_MODE_OPTIONS,
  createDefaultShadow,
  keepAlpha,
  readBlendMode
} from '../editing/effectProperties.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const HEX_COLOR = /^#[\da-f]{6}$/i
const takesLayerEffects = computed(() => hasLayerEffects(props.node))
const takesShadow = computed(() => hasShadow(props.node))

const inputValue = (event: Event): string => (event.target as HTMLInputElement).value

const readNumber = (event: Event, minimum: number): number | undefined => {
  const raw = inputValue(event)
  const value = Number(raw)
  return raw.trim() !== '' && Number.isFinite(value) ? Math.max(minimum, value) : undefined
}

const updateBlur = (event: Event): void => {
  const blur = readNumber(event, 0)
  if (blur !== undefined) emit('update', { blur })
}

const updateBlendMode = (raw: unknown): void => {
  const blendMode = readBlendMode(raw)
  if (blendMode) emit('update', { blendMode })
}

const updateShadowNumber = (key: 'x' | 'y' | 'blur', event: Event): void => {
  const value = readNumber(event, key === 'blur' ? 0 : Number.NEGATIVE_INFINITY)
  if (value !== undefined && props.node.shadow)
    emit('update', { shadow: { ...props.node.shadow, [key]: value } })
}

const updateShadowColor = (event: Event): void => {
  const color = inputValue(event).trim()
  if (HEX_COLOR.test(color) && props.node.shadow)
    emit('update', {
      shadow: {
        ...props.node.shadow,
        color: keepAlpha(props.node.shadow.color, color.toLowerCase())
      }
    })
}
</script>

<template>
  <div class="flex flex-col gap-3" role="group" aria-label="Effects">
    <template v-if="takesLayerEffects">
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1.5">
          <Label for="property-blur">Blur</Label>
          <Input
            id="property-blur"
            type="number"
            min="0"
            :model-value="node.blur"
            class="h-7 text-xs tabular-nums"
            @change="updateBlur"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <Label>Blend</Label>
          <Select :model-value="node.blendMode" @update:model-value="updateBlendMode">
            <SelectTrigger class="h-7 text-xs" aria-label="Blend mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in BLEND_MODE_OPTIONS"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </template>

    <template v-if="takesShadow">
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between">
          <Label>Shadow</Label>
          <Button
            v-if="node.shadow"
            variant="ghost"
            size="icon-xs"
            aria-label="Remove shadow"
            @click="emit('update', { shadow: null })"
            ><Minus
          /></Button>
          <Button
            v-else
            variant="ghost"
            size="icon-xs"
            aria-label="Add shadow"
            @click="emit('update', { shadow: createDefaultShadow() })"
            ><Plus
          /></Button>
        </div>
        <div v-if="node.shadow" class="flex gap-2">
          <Input
            type="color"
            aria-label="Shadow colour"
            :model-value="node.shadow.color.slice(0, 7)"
            class="size-7 shrink-0"
            @change="updateShadowColor"
          />
          <Input
            v-for="key in ['x', 'y', 'blur'] as const"
            :key="key"
            type="number"
            :aria-label="`Shadow ${key}`"
            :model-value="node.shadow[key]"
            class="h-7 min-w-0 flex-1 text-xs tabular-nums"
            @change="updateShadowNumber(key, $event)"
          />
        </div>
      </div>
    </template>
  </div>
</template>
