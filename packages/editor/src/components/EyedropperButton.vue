<script setup lang="ts">
import { Pipette } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { canPickFromScreen, pickColourFromScreen } from '../editing/eyedropper.ts'

const props = defineProps<{ label: string }>()
const emit = defineEmits<{ pick: [colour: string] }>()

const pick = async (): Promise<void> => {
  const colour = await pickColourFromScreen()
  if (colour) emit('pick', colour)
}
</script>

<template>
  <Button
    v-if="canPickFromScreen()"
    variant="outline"
    size="icon-sm"
    class="shrink-0"
    :aria-label="props.label"
    @click="pick"
  >
    <Pipette />
  </Button>
</template>
