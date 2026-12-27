<script setup lang="ts">
import { getCommentPosition } from '@designo/core'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  RotateCcw,
  Trash2
} from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SEGMENTED_ITEM_CLASSES, SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl.ts'
import { steppedCommentIndex } from '../editing/commentStepping.ts'
import { createComment, getCommentPins } from '../editing/presence.ts'
import { centerViewportOn, screenToWorld } from '../editing/viewport.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()
const files = useFilesStore()
const draft = ref('')

const openComments = computed(() =>
  editor.document ? getCommentPins(editor.document, editor.viewport) : []
)
const status = ref<'open' | 'resolved'>('open')
const listed = computed(() =>
  status.value === 'open'
    ? openComments.value
    : editor.document
      ? getCommentPins(editor.document, editor.viewport, 'resolved')
      : []
)
// The comment the arrows have stepped to, shown in the list and brought to the middle of the canvas.
const current = ref<number>()
watch([status, () => listed.value.length], () => {
  current.value = undefined
})

const stepTo = (step: 'next' | 'previous'): void => {
  const index = steppedCommentIndex(listed.value.length, current.value, step)
  const pin = index === undefined ? undefined : listed.value[index]
  const document = editor.document
  if (index === undefined || !pin || !document) return
  current.value = index
  const nodeId = pin.comment.nodeId
  if (nodeId && document.nodes[nodeId]?.type !== 'page') editor.select([nodeId])
  const position = getCommentPosition(document, pin.comment)
  if (position) editor.setViewport(centerViewportOn(editor.viewport, editor.canvasSize, position))
}
const placeholder = computed(() =>
  editor.selection.length > 0 ? 'Comment on the selection' : 'Comment on the page'
)
const others = computed(() => files.presence)

const nodeName = (nodeId: string | null): string | undefined => {
  const node = nodeId ? editor.document?.nodes[nodeId] : undefined
  return node && node.type !== 'page' ? node.name : undefined
}

const addComment = (): void => {
  const document = editor.document
  if (!document || draft.value.trim() === '') return
  const middle = { x: editor.canvasSize.width / 2, y: editor.canvasSize.height / 2 }
  const comment = createComment(
    document,
    {
      selection: editor.selection,
      pageId: editor.activePageId,
      point: screenToWorld(editor.viewport, middle)
    },
    {
      id: createNodeId('comment'),
      text: draft.value,
      author: files.presenceUser().name,
      createdAt: new Date().toISOString()
    }
  )
  if (editor.commit([{ kind: 'setComment', comment }])) draft.value = ''
}

const resolve = (commentId: string): void => {
  const comment = editor.document?.comments?.[commentId]
  if (comment) editor.commit([{ kind: 'setComment', comment: { ...comment, resolved: true } }])
}

const reopen = (commentId: string): void => {
  const comment = editor.document?.comments?.[commentId]
  if (comment) editor.commit([{ kind: 'setComment', comment: { ...comment, resolved: false } }])
}

const remove = (commentId: string): void => {
  editor.commit([{ kind: 'deleteComment', id: commentId }])
}
</script>

<template>
  <SidebarSection
    title="Comments"
    is-closed-by-default
    :count="editor.document ? openComments.length : undefined"
  >
    <template #actions>
      <ul v-if="others.length > 0" class="flex items-center gap-1" aria-label="On this file">
        <li
          v-for="person in others"
          :key="person.clientId"
          class="size-2.5 rounded-full"
          :style="{ backgroundColor: person.user.color }"
          :title="person.user.name"
        />
      </ul>
    </template>
    <div class="flex flex-wrap items-center gap-2 px-2 pb-1">
      <ToggleGroup
        v-model="status"
        type="single"
        size="sm"
        aria-label="Which comments"
        :spacing="0.5"
        :class="SEGMENTED_TRACK_CLASSES"
      >
        <ToggleGroupItem value="open" :class="SEGMENTED_ITEM_CLASSES" class="px-2 text-xs">
          Open
        </ToggleGroupItem>
        <ToggleGroupItem value="resolved" :class="SEGMENTED_ITEM_CLASSES" class="px-2 text-xs">
          Resolved
        </ToggleGroupItem>
      </ToggleGroup>
      <div v-if="listed.length > 0" class="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous comment"
          title="Previous comment"
          @click="stepTo('previous')"
        >
          <ChevronLeft />
        </Button>
        <span class="text-muted-foreground text-xs tabular-nums" aria-live="polite">
          {{ current === undefined ? listed.length : current + 1 }} of {{ listed.length }}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next comment"
          title="Next comment"
          @click="stepTo('next')"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
    <p v-if="listed.length === 0" class="text-muted-foreground px-3 pb-2 text-xs">
      {{ status === 'open' ? 'No open comments.' : 'No resolved comments.' }}
    </p>
    <ol class="flex max-h-56 flex-col gap-1 overflow-y-auto px-2 pb-2">
      <li
        v-for="(pin, index) in listed"
        :key="pin.comment.id"
        class="group hover:bg-accent flex items-start gap-2 rounded-md px-1 py-1"
        :class="index === current && 'bg-accent'"
        :aria-current="index === current ? 'true' : undefined"
      >
        <span
          class="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full rounded-bl-none text-xs font-semibold"
        >
          {{ pin.number }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-xs font-semibold">
            {{ pin.comment.author }}
            <span v-if="nodeName(pin.comment.nodeId)" class="text-muted-foreground font-normal">
              on {{ nodeName(pin.comment.nodeId) }}
            </span>
          </p>
          <p class="text-xs break-words whitespace-pre-wrap">{{ pin.comment.text }}</p>
        </div>
        <Button
          v-if="status === 'open'"
          variant="ghost"
          size="icon-xs"
          :aria-label="`Resolve comment ${pin.number}`"
          title="Resolve"
          @click="resolve(pin.comment.id)"
        >
          <Check />
        </Button>
        <Button
          v-else
          variant="ghost"
          size="icon-xs"
          :aria-label="`Reopen comment ${pin.number}`"
          title="Reopen"
          @click="reopen(pin.comment.id)"
        >
          <RotateCcw />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="`Delete comment ${pin.number}`"
          title="Delete"
          @click="remove(pin.comment.id)"
        >
          <Trash2 />
        </Button>
      </li>
    </ol>
    <form class="flex items-end gap-1 px-2 pb-2" @submit.prevent="addComment">
      <Textarea
        v-model="draft"
        class="min-h-9 flex-1 text-xs"
        rows="1"
        :placeholder="placeholder"
        aria-label="New comment"
        :disabled="!editor.document"
        @keydown.enter.exact.prevent="addComment"
      />
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        aria-label="Add comment"
        title="Add comment"
        :disabled="draft.trim() === ''"
      >
        <MessageSquarePlus />
      </Button>
    </form>
  </SidebarSection>
</template>
