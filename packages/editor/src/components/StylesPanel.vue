<script setup lang="ts">
import { Hash, Moon, Palette, Sun, Trash2, Type } from 'lucide-vue-next'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useEditorStore } from '../stores/editor.ts'
import {
  createNewTextStyleOperations,
  createNewVariableOperations,
  createRenameStyleOperations,
  createSetVariableValueOperations,
  listTextStyles,
  listVariables
} from '../editing/styleLibrary.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()

const variables = computed(() => (editor.document ? listVariables(editor.document) : []))
const textStyles = computed(() => (editor.document ? listTextStyles(editor.document) : []))

const hasColours = computed(() => variables.value.some((variable) => variable.kind === 'color'))
const isDark = computed(() => editor.document?.nodes[editor.document.rootId]?.theme === 'dark')
// A colour is shown and edited as the theme on screen draws it.
const shownValue = (variable: (typeof variables.value)[number]): string =>
  String((isDark.value ? variable.darkValue : undefined) ?? variable.value)

const themeSwitchLabel = computed(() => `Switch page to ${isDark.value ? 'light' : 'dark'} theme`)

const switchTheme = (): void => {
  const id = editor.document?.rootId
  if (id) editor.commit([{ kind: 'update', id, patch: { theme: isDark.value ? 'light' : 'dark' } }])
}

const selectedTextId = computed(() => {
  const [nodeId] = editor.selection
  return editor.selection.length === 1 && nodeId && editor.document?.nodes[nodeId]?.type === 'text'
    ? nodeId
    : undefined
})

const inputValue = (event: Event): string => (event.target as HTMLInputElement).value

const addVariable = (kind: 'color' | 'number'): void => {
  const document = editor.document
  if (document) editor.commit(createNewVariableOperations(document, kind, createNodeId('var')))
}

const addTextStyle = (): void => {
  const document = editor.document
  if (document && selectedTextId.value) {
    editor.commit(
      createNewTextStyleOperations(document, selectedTextId.value, createNodeId('style'))
    )
  }
}

const rename = (target: 'variable' | 'textStyle', id: string, event: Event): void => {
  const document = editor.document
  if (document) editor.commit(createRenameStyleOperations(document, target, id, inputValue(event)))
}

const setValue = (id: string, event: Event): void => {
  const document = editor.document
  if (document)
    editor.commit(createSetVariableValueOperations(document, id, inputValue(event), isDark.value))
}

const describeTextStyle = (style: (typeof textStyles.value)[number]): string =>
  `${style.fontFamily} ${style.fontSize}`
</script>

<template>
  <SidebarSection
    title="Styles"
    is-closed-by-default
    :count="editor.document ? variables.length + textStyles.length : undefined"
  >
    <template #actions>
      <div class="flex items-center">
        <Button
          v-if="hasColours"
          variant="ghost"
          size="icon-xs"
          :aria-label="themeSwitchLabel"
          :title="themeSwitchLabel"
          :disabled="editor.isAllPages"
          @click="switchTheme"
        >
          <Sun v-if="isDark" />
          <Moon v-else />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Add colour variable"
          title="Add colour variable"
          @click="addVariable('color')"
        >
          <Palette />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Add number variable"
          title="Add number variable"
          @click="addVariable('number')"
        >
          <Hash />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Add text style from the selected text"
          title="Add text style from the selected text"
          :disabled="!selectedTextId"
          @click="addTextStyle"
        >
          <Type />
        </Button>
      </div>
    </template>
    <p
      v-if="variables.length === 0 && textStyles.length === 0"
      class="text-muted-foreground px-3 pb-2"
    >
      No variables or text styles yet.
    </p>
    <ul class="flex max-h-56 flex-col gap-1 overflow-y-auto px-2 pb-2">
      <li v-for="variable in variables" :key="variable.id" class="flex items-center gap-1">
        <Input
          v-if="variable.kind === 'color'"
          type="color"
          class="size-7 shrink-0"
          :aria-label="`${isDark ? 'Dark colour' : 'Colour'} of ${variable.name}`"
          :model-value="shownValue(variable).slice(0, 7)"
          @change="setValue(variable.id, $event)"
        />
        <Hash v-else class="text-muted-foreground mx-2 size-4 shrink-0" />
        <Input
          class="h-7 min-w-0 flex-1 text-xs"
          :aria-label="`Name of variable ${variable.name}`"
          :model-value="variable.name"
          @change="rename('variable', variable.id, $event)"
        />
        <Input
          class="h-7 w-20 shrink-0 font-mono text-xs"
          :aria-label="`Value of ${variable.name}`"
          :model-value="shownValue(variable)"
          @change="setValue(variable.id, $event)"
        />
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="`Delete variable ${variable.name}`"
          @click="editor.commit([{ kind: 'deleteVariable', id: variable.id }])"
        >
          <Trash2 />
        </Button>
      </li>
      <li v-for="style in textStyles" :key="style.id" class="flex items-center gap-1">
        <Type class="text-muted-foreground mx-2 size-4 shrink-0" />
        <Input
          class="h-7 min-w-0 flex-1 text-xs"
          :aria-label="`Name of text style ${style.name}`"
          :model-value="style.name"
          @change="rename('textStyle', style.id, $event)"
        />
        <span class="text-muted-foreground w-24 shrink-0 truncate text-xs">{{
          describeTextStyle(style)
        }}</span>
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="`Delete text style ${style.name}`"
          @click="editor.commit([{ kind: 'deleteTextStyle', id: style.id }])"
        >
          <Trash2 />
        </Button>
      </li>
    </ul>
  </SidebarSection>
</template>
