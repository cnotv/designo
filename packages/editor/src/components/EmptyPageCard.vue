<script setup lang="ts">
import { Frame, Sparkles } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createDrawOperation } from '../editing/operations.ts'
import { screenToWorld } from '../editing/viewport.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useRouteStore } from '../stores/route.ts'

const FIRST_FRAME_WIDTH = 400
const FIRST_FRAME_HEIGHT = 300
const HALF = 2

const editor = useEditorStore()
const route = useRouteStore()

// Only the page itself is left once every layer is gone. The all pages view has no single page.
const isEmpty = computed(
  () => !editor.isAllPages && Object.keys(editor.document?.nodes ?? {}).length === 1
)

const addFrame = (): void => {
  const current = editor.document
  if (!current) return
  const center = screenToWorld(editor.viewport, {
    x: editor.canvasSize.width / HALF,
    y: editor.canvasSize.height / HALF
  })
  const frameId = createNodeId('frame')
  const operation = createDrawOperation({
    tool: 'frame',
    nodeId: frameId,
    parentId: current.rootId,
    start: {
      x: Math.round(center.x - FIRST_FRAME_WIDTH / HALF),
      y: Math.round(center.y - FIRST_FRAME_HEIGHT / HALF)
    },
    current: {
      x: Math.round(center.x + FIRST_FRAME_WIDTH / HALF),
      y: Math.round(center.y + FIRST_FRAME_HEIGHT / HALF)
    },
    keepSquare: false
  })
  if (!editor.commit([operation])) return
  editor.select([frameId])
  editor.setTool('select')
}
</script>

<template>
  <div v-if="isEmpty" class="pointer-events-none absolute inset-0 grid place-items-center p-4">
    <Card class="pointer-events-auto w-80 gap-3 py-5 text-center">
      <CardHeader class="gap-1">
        <CardTitle class="text-base">Start your design</CardTitle>
        <CardDescription>Draw a frame to begin, or ask an agent.</CardDescription>
      </CardHeader>
      <CardContent class="flex justify-center gap-2">
        <Button size="sm" @click="addFrame"><Frame />Add a frame</Button>
        <Button size="sm" variant="outline" @click="route.openChat()"><Sparkles />Ask AI</Button>
      </CardContent>
    </Card>
  </div>
</template>
