<script setup lang="ts">
import type { DesignNode, DesignNodePatch } from '@designo/core'
import { Info } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  HORIZONTAL_CONSTRAINT_OPTIONS,
  VERTICAL_CONSTRAINT_OPTIONS,
  constraintPatch,
  readConstraint,
  readPins,
  togglePin,
  type ConstraintAxis
} from '../editing/constraintPins.ts'

const props = defineProps<{ node: DesignNode }>()
const emit = defineEmits<{ update: [patch: DesignNodePatch] }>()

const horizontal = (): string => readConstraint(props.node, 'horizontal')
const vertical = (): string => readConstraint(props.node, 'vertical')

const choose = (axis: ConstraintAxis, value: unknown): void => {
  if (typeof value === 'string') emit('update', constraintPatch(axis, value))
}

const pin = (axis: ConstraintAxis, edge: 'start' | 'end'): void => {
  const current = axis === 'horizontal' ? horizontal() : vertical()
  emit('update', constraintPatch(axis, togglePin(axis, current, edge)))
}

const EDGE_BUTTONS = [
  { label: 'Pin left', axis: 'horizontal', edge: 'start', place: 'col-start-1 row-start-2' },
  { label: 'Pin right', axis: 'horizontal', edge: 'end', place: 'col-start-3 row-start-2' },
  { label: 'Pin top', axis: 'vertical', edge: 'start', place: 'col-start-2 row-start-1' },
  { label: 'Pin bottom', axis: 'vertical', edge: 'end', place: 'col-start-2 row-start-3' }
] as const

const isPinned = (axis: ConstraintAxis, edge: 'start' | 'end'): boolean =>
  readPins(axis, axis === 'horizontal' ? horizontal() : vertical())[edge]
</script>

<template>
  <div class="col-span-2 flex flex-col gap-1.5">
    <div class="flex items-center gap-1">
      <Label>Constraints</Label>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon-sm" aria-label="About constraints">
            <Info />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          When the frame is resized, this layer holds the edge you pin. Left and right together
          stretch it with the frame.
        </TooltipContent>
      </Tooltip>
    </div>
    <div class="flex items-center gap-3">
      <div class="grid shrink-0 grid-cols-3 grid-rows-3 rounded-md bg-muted" role="group">
        <Button
          v-for="button in EDGE_BUTTONS"
          :key="button.label"
          :class="button.place"
          class="size-8 p-0"
          variant="ghost"
          :aria-label="button.label"
          :aria-pressed="isPinned(button.axis, button.edge)"
          @click="pin(button.axis, button.edge)"
        >
          <span
            class="rounded-full"
            :class="[
              button.axis === 'horizontal' ? 'h-5 w-1' : 'h-1 w-5',
              isPinned(button.axis, button.edge) ? 'bg-primary' : 'bg-muted-foreground/40'
            ]"
          />
        </Button>
        <div class="col-start-2 row-start-2 m-1 rounded-sm border bg-background" />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <Select :model-value="horizontal()" @update:model-value="choose('horizontal', $event)">
          <SelectTrigger class="h-7 text-xs" aria-label="Horizontal constraint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="option in HORIZONTAL_CONSTRAINT_OPTIONS"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select :model-value="vertical()" @update:model-value="choose('vertical', $event)">
          <SelectTrigger class="h-7 text-xs" aria-label="Vertical constraint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="option in VERTICAL_CONSTRAINT_OPTIONS"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  </div>
</template>
