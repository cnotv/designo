<script setup lang="ts">
import { MAX_REPEAT_COUNT, canHaveExtraFills, type DesignNodePatch } from '@designo/core'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Italic,
  List,
  ListOrdered,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Trash2
} from 'lucide-vue-next'
import { useLocalStorage } from '@vueuse/core'
import { computed, nextTick, ref, useTemplateRef, watch, type Component } from 'vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SEGMENTED_ITEM_CLASSES, SEGMENTED_TRACK_CLASSES } from '@/lib/segmentedControl.ts'
import AlignmentControls from './AlignmentControls.vue'
import ContrastBadge from './ContrastBadge.vue'
import InstanceStatePicker from './InstanceStatePicker.vue'
import NodeRoleNotice from './NodeRoleNotice.vue'
import { readFillAlpha, withFillAlpha } from '../editing/fillAlpha.ts'
import { useEditorStore } from '../stores/editor.ts'
import { useFilesStore } from '../stores/files.ts'
import { useFontFamilyListStore } from '../stores/fontFamilyList.ts'
import { useImageInsertion } from '../composables/useImageInsertion.ts'
import { findPickedFamily } from '../editing/fontPicker.ts'
import {
  LAYOUT_ALIGN_OPTIONS,
  LAYOUT_CROSS_ALIGN_OPTIONS,
  LAYOUT_MODE_OPTIONS,
  readLayoutAlign,
  readLayoutCrossAlign,
  readLayoutMode,
  readLayoutSizing,
  sizingOptionsFor
} from '../editing/autoLayout.ts'
import {
  NO_STYLE,
  createApplyTextStyleOperations,
  createBindVariableOperations,
  listTextStyles,
  listVariables
} from '../editing/styleLibrary.ts'
import { IMAGE_FIT_OPTIONS, readImageFit } from '../editing/images.ts'
import { canHaveLink, readLinkInput } from '../editing/links.ts'
import { OPACITY_PRESETS } from '../editing/opacityKeys.ts'
import { getMasterChoices, NO_MASTER, readMasterChoice } from '../editing/masters.ts'
import { NO_PDF_TAG, readPdfTag } from '../editing/pdfMetadata.ts'
import { readPdfPageInput } from '../editing/pdfPage.ts'
import {
  getFontWeightOptions,
  isItalicAvailable,
  readFontWeight,
  readLetterSpacingInput,
  readLineHeightInput,
  readListStyle,
  readTextAlign,
  readTextWidthMode,
  LIST_STYLE_OPTIONS,
  TEXT_ALIGN_OPTIONS,
  TEXT_WIDTH_MODE_OPTIONS,
  textWidthModeOf
} from '../editing/textProperties.ts'
import PaddingFields from './PaddingFields.vue'
import ConstraintFields from './ConstraintFields.vue'
import CornerRadiiFields from './CornerRadiiFields.vue'
import { hasConstraints } from '../editing/constraintPins.ts'
import TextDecorationFields from './TextDecorationFields.vue'
import StrokeStyleFields from './StrokeStyleFields.vue'
import EffectsSection from './EffectsSection.vue'
import ExtraFills from './ExtraFills.vue'
import GradientFill from './GradientFill.vue'
import { sizePatchKeepingRatio } from '../editing/ratioLock.ts'
import { useRatioLock } from '../composables/useRatioLock.ts'
import { useRecentColours } from '../composables/useRecentColours.ts'
import ColourSwatches from './ColourSwatches.vue'
import EyedropperButton from './EyedropperButton.vue'
import FramePresetSelect from './FramePresetSelect.vue'
import FillOpacityField from './FillOpacityField.vue'
import SelectionPath from './SelectionPath.vue'
import SharedStyleControls from './SharedStyleControls.vue'
import ExportSection from './ExportSection.vue'
import FontPicker from './FontPicker.vue'
import MissingFontNotice from './MissingFontNotice.vue'
import PageSetupSection from './PageSetupSection.vue'
import SidebarSection from './SidebarSection.vue'

const editor = useEditorStore()
const files = useFilesStore()

const PERCENT = 100
const HEX_COLOR = /^#[\da-f]{6}$/i
const DEFAULT_STROKE = '#000000'
const DEFAULT_FILL = '#d9d9d9'

type NumberKey =
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'rotation'
  | 'strokeWidth'
  | 'fontSize'
  | 'layoutGap'
  | 'layoutPadding'

const geometryFields: { key: NumberKey; label: string }[] = [
  { key: 'x', label: 'X' },
  { key: 'y', label: 'Y' },
  { key: 'width', label: 'W' },
  { key: 'height', label: 'H' },
  { key: 'rotation', label: 'Rotation' }
]

const ALIGN_ICONS: Record<string, Component> = {
  left: AlignLeft,
  center: AlignCenter,
  right: AlignRight,
  justify: AlignJustify
}

const LIST_ICONS: Record<string, Component> = {
  none: Minus,
  bullet: List,
  number: ListOrdered
}

const node = computed(() => {
  const [nodeId] = editor.selection
  return editor.selection.length === 1 && nodeId ? editor.document?.nodes[nodeId] : undefined
})

const { replaceImageFile } = useImageInsertion(editor, files)
const replaceInput = useTemplateRef<HTMLInputElement>('replaceInput')

const onReplacementChosen = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const [file] = input.files ?? []
  input.value = ''
  if (file && node.value) void replaceImageFile(node.value.id, file)
}

const fontFamilyList = useFontFamilyListStore()

// The list says which weights and styles a family has; it loads once, when a text is selected.
watch(
  () => node.value?.type === 'text',
  (isText) => {
    if (isText) void fontFamilyList.load()
  },
  { immediate: true }
)

const pickedFamily = computed(() =>
  node.value ? findPickedFamily(fontFamilyList.families, node.value.fontFamily) : undefined
)

const fontWeightOptions = computed(() =>
  node.value ? getFontWeightOptions(pickedFamily.value?.weights ?? [], node.value.fontWeight) : []
)

const italicAvailable = computed(() =>
  node.value ? isItalicAvailable(pickedFamily.value?.styles ?? [], node.value.fontStyle) : true
)

const parentNode = computed(() =>
  node.value?.parentId ? editor.document?.nodes[node.value.parentId] : undefined
)

const sizingFields = computed(() =>
  node.value
    ? (
        [
          { key: 'widthSizing', label: 'Width', current: node.value.widthSizing },
          { key: 'heightSizing', label: 'Height', current: node.value.heightSizing }
        ] as const
      ).map((field) => ({
        ...field,
        options: sizingOptionsFor(
          node.value as NonNullable<typeof node.value>,
          parentNode.value,
          field.current
        )
      }))
    : []
)

const updateSizing = (key: 'widthSizing' | 'heightSizing', raw: unknown): void => {
  const sizing = readLayoutSizing(raw)
  if (sizing) update({ [key]: sizing })
}

const updateImageFit = (raw: unknown): void => {
  const imageFit = readImageFit(raw)
  if (imageFit) update({ imageFit })
}

const updateLayoutMode = (raw: unknown): void => {
  const layoutMode = readLayoutMode(raw)
  if (layoutMode) update({ layoutMode })
}

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const
const PDF_TAG_OPTIONS: { value: string; label: string }[] = [
  { value: NO_PDF_TAG, label: 'Not tagged' },
  ...HEADING_LEVELS.map((level) => ({ value: `h${level}`, label: `Heading ${level}` })),
  { value: 'p', label: 'Paragraph' },
  { value: 'li', label: 'List item' }
]

const updatePdfTag = (raw: unknown): void => {
  const pdfTag = readPdfTag(raw)
  if (pdfTag !== undefined) update({ pdfTag })
}

const updateLayoutAlign = (raw: unknown): void => {
  const layoutAlign = readLayoutAlign(raw)
  if (layoutAlign) update({ layoutAlign })
}

const updateLayoutCrossAlign = (raw: unknown): void => {
  const layoutCrossAlign = readLayoutCrossAlign(raw)
  if (layoutCrossAlign) update({ layoutCrossAlign })
}

const update = (patch: DesignNodePatch): void => {
  if (node.value) editor.updateNode(node.value.id, patch)
}

const colourVariables = computed(() =>
  editor.document
    ? listVariables(editor.document).filter((variable) => variable.kind === 'color')
    : []
)
const textStyles = computed(() => (editor.document ? listTextStyles(editor.document) : []))

const bindColour = (property: 'fill' | 'stroke', choice: unknown): void => {
  const document = editor.document
  if (!document || !node.value) return
  const variableId = choice === NO_STYLE ? undefined : String(choice)
  editor.commit(createBindVariableOperations(document, node.value.id, property, variableId))
}

const applyTextStyle = (choice: unknown): void => {
  if (node.value) {
    editor.commit(
      createApplyTextStyleOperations(
        node.value.id,
        choice === NO_STYLE ? undefined : String(choice)
      )
    )
  }
}

const inputValue = (event: Event): string => (event.target as HTMLInputElement).value

// An empty or half-typed number leaves the property as it was.
const { isRatioLocked, toggleRatioLock } = useRatioLock()

const updateNumber = (key: NumberKey, event: Event, minimum = Number.NEGATIVE_INFINITY): void => {
  const value = Number(inputValue(event))
  if (inputValue(event).trim() === '' || !Number.isFinite(value)) return
  const next = Math.max(minimum, value)
  const isSize = key === 'width' || key === 'height'
  if (node.value && isSize && isRatioLocked(node.value.id))
    update(sizePatchKeepingRatio(node.value, key, next))
  else update({ [key]: next })
}

const updateRepeatNumber = (key: 'repeatCount' | 'repeatColumns', event: Event): void => {
  const value = Math.round(Number(inputValue(event)))
  if (inputValue(event).trim() !== '' && Number.isFinite(value))
    update({ [key]: Math.min(MAX_REPEAT_COUNT, Math.max(1, value)) })
}

// Repeating the selection opens the Layout section, under the key SidebarSection keeps it by, and
// puts the cursor in Copies, so the next thing typed is the count.
const repeatSectionOpen = useLocalStorage('designo.sidebar-section.Layout', true)
watch(
  () => editor.repeatFocusRequest,
  async () => {
    repeatSectionOpen.value = true
    await nextTick()
    const field = window.document.getElementById('property-repeat-count') as HTMLInputElement | null
    field?.focus()
    field?.select()
  }
)

const updateTextAlign = (raw: unknown): void => {
  const textAlign = readTextAlign(raw)
  if (textAlign) update({ textAlign })
}

const updateListStyle = (raw: unknown): void => {
  const listStyle = readListStyle(raw)
  if (listStyle) update({ listStyle })
}

const updateTextWidthMode = (raw: unknown): void => {
  const mode = readTextWidthMode(raw)
  if (mode) update({ textWrap: mode === 'fixed' })
}

const updateFontWeight = (raw: unknown): void => {
  const fontWeight = readFontWeight(raw)
  if (fontWeight !== undefined) update({ fontWeight })
}

const updateLetterSpacing = (event: Event): void => {
  const letterSpacing = readLetterSpacingInput(inputValue(event))
  if (letterSpacing !== undefined) update({ letterSpacing })
}

const updateLineHeight = (event: Event): void => {
  const lineHeight = readLineHeightInput(inputValue(event))
  if (lineHeight !== undefined) update({ lineHeight })
}

const masterChoices = computed(() =>
  editor.document && node.value ? getMasterChoices(editor.document, node.value.id) : []
)

const updateMasterId = (raw: unknown): void => {
  const masterId = readMasterChoice(raw)
  if (masterId !== undefined) update({ masterId })
}

const updatePdfPage = (event: Event): void => {
  const pdfPage = readPdfPageInput(inputValue(event))
  if (pdfPage !== undefined) update({ pdfPage })
}

// What was typed stays in the field until it is a link; this says why it was not kept.
const linkRefused = ref(false)
watch(
  () => node.value?.id,
  () => {
    linkRefused.value = false
  }
)

const updateLink = (event: Event): void => {
  const link = readLinkInput(inputValue(event))
  linkRefused.value = link === undefined
  if (link !== undefined) update({ link })
}

const updateOpacity = (event: Event): void => {
  const percent = Number(inputValue(event))
  if (Number.isFinite(percent)) update({ opacity: Math.min(1, Math.max(0, percent / PERCENT)) })
}

const { remember: rememberColour } = useRecentColours()

const applyColour = (key: 'fill' | 'stroke', colour: string): void => {
  // Choosing a colour is not choosing an opacity, so a see-through fill stays so.
  const kept = key === 'fill' && node.value?.fill ? readFillAlpha(node.value.fill) : undefined
  update({ [key]: kept === undefined ? colour : withFillAlpha(colour, kept) })
  rememberColour(colour)
}

const updateColor = (key: 'fill' | 'stroke', event: Event): void => {
  const value = inputValue(event).trim()
  const color = value.startsWith('#') ? value : `#${value}`
  if (HEX_COLOR.test(color)) applyColour(key, color.toLowerCase())
}

const showsLink = computed(() => (node.value ? canHaveLink(node.value.type) : false))
const showsCornerRadius = computed(
  () => node.value?.type === 'rectangle' || node.value?.type === 'frame'
)
const opacityPercent = computed(() => Math.round((node.value?.opacity ?? 1) * PERCENT))
</script>

<template>
  <section class="flex flex-col gap-2 p-2" aria-label="Properties">
    <template v-if="node">
      <SelectionPath :node-id="node.id" :name="node.name || node.type" />
      <NodeRoleNotice :node-id="node.id" />
      <InstanceStatePicker :node-id="node.id" />
      <SidebarSection is-inset title="Position and size">
        <div class="flex flex-col gap-3 pb-1">
          <AlignmentControls />
          <div class="grid grid-cols-2 gap-2">
            <div v-for="field in geometryFields" :key="field.key" class="flex flex-col gap-1.5">
              <Label :for="`property-${field.key}`">{{ field.label }}</Label>
              <Input
                :id="`property-${field.key}`"
                type="number"
                :model-value="Math.round(node[field.key] * 100) / 100"
                class="h-7 text-xs tabular-nums"
                @change="
                  updateNumber(
                    field.key,
                    $event,
                    field.key === 'width' || field.key === 'height' ? 1 : undefined
                  )
                "
              />
            </div>
            <ConstraintFields
              v-if="hasConstraints(node, parentNode)"
              :node="node"
              @update="update"
            />
            <FramePresetSelect
              v-if="node.type === 'frame'"
              :width="node.width"
              :height="node.height"
              @pick="update($event)"
            />
            <Button
              variant="outline"
              size="sm"
              class="col-span-2 h-8 gap-1.5 text-xs"
              :aria-pressed="isRatioLocked(node.id)"
              @click="toggleRatioLock(node.id)"
            >
              <component :is="isRatioLocked(node.id) ? Lock : LockOpen" class="size-4" />
              {{ isRatioLocked(node.id) ? 'Proportions locked' : 'Lock proportions' }}
            </Button>
          </div>
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection is-inset title="Fill and stroke">
        <div class="flex flex-col gap-3 pb-1">
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <Label :for="node.fill ? 'property-fill' : undefined">Fill</Label>
              <Button
                v-if="node.fill"
                variant="ghost"
                size="icon-xs"
                aria-label="Remove fill"
                @click="update({ fill: null })"
                ><Minus
              /></Button>
              <Button
                v-else
                variant="ghost"
                size="icon-xs"
                aria-label="Add fill"
                @click="update({ fill: DEFAULT_FILL })"
                ><Plus
              /></Button>
            </div>
            <div v-if="node.fill" class="flex gap-2">
              <Input
                type="color"
                aria-label="Fill colour"
                :model-value="node.fill.slice(0, 7)"
                class="size-7 shrink-0"
                @change="updateColor('fill', $event)"
              />
              <Input
                id="property-fill"
                :model-value="node.fill.slice(0, 7)"
                class="h-7 min-w-0 font-mono text-xs"
                @change="updateColor('fill', $event)"
              />
              <FillOpacityField :fill="node.fill" @change="update({ fill: $event })" />
              <EyedropperButton
                label="Pick fill colour from the screen"
                @pick="applyColour('fill', $event)"
              />
            </div>
            <GradientFill :node="node" @update="update" />
            <ExtraFills v-if="canHaveExtraFills(node)" :node="node" @update="update" />
            <ColourSwatches v-if="node.fill" @pick="applyColour('fill', $event)" />
            <ContrastBadge v-if="node.type === 'text'" :node-id="node.id" />
            <Button
              v-if="node.fill && !node.gradient"
              variant="outline"
              size="sm"
              class="h-8 text-xs"
              @click="editor.selectSameFill()"
            >
              Select same fill
            </Button>
            <Select
              v-if="node.fill && colourVariables.length > 0"
              :model-value="node.bindings?.fill ?? NO_STYLE"
              @update:model-value="bindColour('fill', $event)"
            >
              <SelectTrigger class="h-7 text-xs" aria-label="Fill variable">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="NO_STYLE">No variable</SelectItem>
                <SelectItem
                  v-for="variable in colourVariables"
                  :key="variable.id"
                  :value="variable.id"
                >
                  {{ variable.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <Label :for="node.stroke ? 'property-stroke' : undefined">Stroke</Label>
              <Button
                v-if="node.stroke"
                variant="ghost"
                size="icon-xs"
                aria-label="Remove stroke"
                @click="update({ stroke: null })"
                ><Minus
              /></Button>
              <Button
                v-else
                variant="ghost"
                size="icon-xs"
                aria-label="Add stroke"
                @click="update({ stroke: DEFAULT_STROKE })"
                ><Plus
              /></Button>
            </div>
            <div v-if="node.stroke" class="flex gap-2">
              <Input
                type="color"
                aria-label="Stroke colour"
                :model-value="node.stroke.slice(0, 7)"
                class="size-7 shrink-0"
                @change="updateColor('stroke', $event)"
              />
              <Input
                id="property-stroke"
                :model-value="node.stroke"
                class="h-7 font-mono text-xs"
                @change="updateColor('stroke', $event)"
              />
              <EyedropperButton
                label="Pick stroke colour from the screen"
                @pick="applyColour('stroke', $event)"
              />
              <Input
                type="number"
                min="0"
                aria-label="Stroke width"
                :model-value="node.strokeWidth"
                class="h-7 w-14 shrink-0 text-xs tabular-nums"
                @change="updateNumber('strokeWidth', $event, 0)"
              />
            </div>
            <StrokeStyleFields v-if="node.stroke" :node="node" @update="update" />
            <ColourSwatches v-if="node.stroke" @pick="applyColour('stroke', $event)" />
            <Select
              v-if="node.stroke && colourVariables.length > 0"
              :model-value="node.bindings?.stroke ?? NO_STYLE"
              @update:model-value="bindColour('stroke', $event)"
            >
              <SelectTrigger class="h-7 text-xs" aria-label="Stroke variable">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="NO_STYLE">No variable</SelectItem>
                <SelectItem
                  v-for="variable in colourVariables"
                  :key="variable.id"
                  :value="variable.id"
                >
                  {{ variable.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection is-inset title="Appearance">
        <div class="grid grid-cols-2 gap-2 pb-1">
          <div class="flex flex-col gap-1.5">
            <Label for="property-opacity">Opacity %</Label>
            <Input
              id="property-opacity"
              type="number"
              min="0"
              max="100"
              :model-value="opacityPercent"
              class="h-7 text-xs tabular-nums"
              @change="updateOpacity"
            />
          </div>
          <CornerRadiiFields v-if="showsCornerRadius" :node="node" @update="update" />
          <div class="col-span-2 flex gap-1.5" role="group" aria-label="Opacity presets">
            <Button
              v-for="preset in OPACITY_PRESETS"
              :key="preset"
              :variant="opacityPercent === preset ? 'default' : 'outline'"
              size="sm"
              class="h-8 min-w-8 flex-1 px-2 text-xs tabular-nums"
              @click="editor.setSelectionOpacity(preset)"
            >
              {{ preset }}
            </Button>
          </div>
        </div>
      </SidebarSection>
      <template v-if="node.type === 'frame' || (parentNode && parentNode.layoutMode !== 'none')">
        <Separator />
        <SidebarSection is-inset title="Layout">
          <div class="flex flex-col gap-3 pb-1">
            <div v-if="node.repeatOf !== undefined" class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1.5">
                <Label for="property-repeat-count">Copies</Label>
                <Input
                  id="property-repeat-count"
                  type="number"
                  min="1"
                  :max="MAX_REPEAT_COUNT"
                  :model-value="node.repeatCount ?? 1"
                  class="h-7 text-xs tabular-nums"
                  @change="updateRepeatNumber('repeatCount', $event)"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <Label for="property-repeat-columns">Columns</Label>
                <Input
                  id="property-repeat-columns"
                  type="number"
                  min="1"
                  :max="MAX_REPEAT_COUNT"
                  :model-value="node.repeatColumns ?? 1"
                  class="h-7 text-xs tabular-nums"
                  @change="updateRepeatNumber('repeatColumns', $event)"
                />
              </div>
            </div>
            <template v-if="node.type === 'frame'">
              <div class="flex min-h-8 items-center gap-2">
                <Checkbox
                  id="frame-clip-content"
                  :model-value="node.clipContent !== false"
                  @update:model-value="update({ clipContent: $event === true })"
                />
                <Label for="frame-clip-content">Clip content</Label>
              </div>
              <div v-if="node.repeatOf === undefined" class="flex flex-col gap-1.5">
                <ToggleGroup
                  type="single"
                  size="sm"
                  aria-label="Layout direction"
                  :spacing="0.5"
                  :class="SEGMENTED_TRACK_CLASSES"
                  :model-value="node.layoutMode"
                  @update:model-value="updateLayoutMode"
                >
                  <ToggleGroupItem
                    :class="SEGMENTED_ITEM_CLASSES"
                    v-for="option in LAYOUT_MODE_OPTIONS"
                    :key="option.value"
                    :value="option.value"
                    :aria-label="option.label"
                    class="px-2 text-xs"
                  >
                    {{ option.label }}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div
                v-if="node.layoutMode !== 'none' || node.repeatOf !== undefined"
                class="grid grid-cols-2 gap-2"
              >
                <div class="flex flex-col gap-1.5">
                  <Label for="property-layout-gap">Gap</Label>
                  <Input
                    id="property-layout-gap"
                    type="number"
                    min="0"
                    :model-value="node.layoutGap"
                    class="h-7 text-xs tabular-nums"
                    @change="updateNumber('layoutGap', $event, 0)"
                  />
                </div>
                <div v-if="node.repeatOf === undefined" class="flex items-end gap-2 pb-1">
                  <Checkbox
                    id="frame-layout-wrap"
                    :model-value="node.layoutWrap === true"
                    @update:model-value="update({ layoutWrap: $event === true })"
                  />
                  <Label for="frame-layout-wrap">Wrap</Label>
                </div>
                <PaddingFields :node="node" @update="update" />
                <Select
                  v-if="node.repeatOf === undefined"
                  :model-value="node.layoutAlign"
                  @update:model-value="updateLayoutAlign"
                >
                  <SelectTrigger class="h-7 text-xs" aria-label="Align along the layout">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="option in LAYOUT_ALIGN_OPTIONS"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  v-if="node.repeatOf === undefined"
                  :model-value="node.layoutCrossAlign"
                  @update:model-value="updateLayoutCrossAlign"
                >
                  <SelectTrigger class="h-7 text-xs" aria-label="Align across the layout">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="option in LAYOUT_CROSS_ALIGN_OPTIONS"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </template>

            <template
              v-if="node.type === 'frame' || (parentNode && parentNode.layoutMode !== 'none')"
            >
              <div class="grid grid-cols-2 gap-2">
                <Select
                  v-for="field in sizingFields"
                  :key="field.key"
                  :model-value="field.current"
                  @update:model-value="updateSizing(field.key, $event)"
                >
                  <SelectTrigger class="h-7 text-xs" :aria-label="`${field.label} sizing`">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="option in field.options"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </template>
          </div>
        </SidebarSection>
      </template>

      <template v-if="node.type === 'image'">
        <Separator /><SidebarSection is-inset title="Image">
          <div class="flex flex-col gap-3 pb-1">
            <div class="flex flex-col gap-1.5">
              <Button
                variant="outline"
                size="sm"
                :disabled="files.isDemo"
                @click="replaceInput?.click()"
              >
                Replace image
              </Button>
              <input
                ref="replaceInput"
                type="file"
                class="hidden"
                accept="image/png,image/jpeg,image/webp,image/gif"
                aria-label="Replacement image file"
                @change="onReplacementChosen"
              />
              <Label for="property-image-fit">Fit</Label>
              <Select :model-value="node.imageFit" @update:model-value="updateImageFit">
                <SelectTrigger id="property-image-fit" class="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in IMAGE_FIT_OPTIONS"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </SidebarSection>
      </template>

      <template v-if="node.type === 'text'">
        <Separator /><SidebarSection is-inset title="Text">
          <div class="flex flex-col gap-3 pb-1">
            <div class="flex flex-col gap-1.5">
              <Label for="property-text" class="sr-only">Text</Label>
              <Textarea
                id="property-text"
                :model-value="node.text"
                class="min-h-14 text-xs"
                @change="update({ text: inputValue($event) })"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <Label for="property-pdf-tag">PDF tag</Label>
              <Select :model-value="node.pdfTag ?? NO_PDF_TAG" @update:model-value="updatePdfTag">
                <SelectTrigger id="property-pdf-tag" class="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in PDF_TAG_OPTIONS"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div v-if="textStyles.length > 0" class="flex flex-col gap-1.5">
              <Label for="property-text-style">Text style</Label>
              <Select
                :model-value="node.textStyleId ?? NO_STYLE"
                @update:model-value="applyTextStyle"
              >
                <SelectTrigger id="property-text-style" class="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem :value="NO_STYLE">No text style</SelectItem>
                  <SelectItem v-for="style in textStyles" :key="style.id" :value="style.id">
                    {{ style.name }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <TextDecorationFields :node="node" @update="update" />
            <div class="flex flex-col gap-1.5">
              <Label for="property-font-family">Font</Label>
              <FontPicker
                id="property-font-family"
                :font-family="node.fontFamily"
                @pick="update({ fontFamily: $event })"
              />
              <MissingFontNotice :node-id="node.id" />
            </div>
            <div class="flex gap-2">
              <Select :model-value="String(node.fontWeight)" @update:model-value="updateFontWeight">
                <SelectTrigger class="h-7 flex-1 text-xs" aria-label="Font weight">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in fontWeightOptions"
                    :key="option.value"
                    :value="String(option.value)"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <Toggle
                size="sm"
                aria-label="Italic"
                title="Italic"
                :disabled="!italicAvailable"
                :model-value="node.fontStyle === 'italic'"
                @update:model-value="update({ fontStyle: $event ? 'italic' : 'normal' })"
              >
                <Italic />
              </Toggle>
            </div>
            <div class="flex flex-col gap-1.5">
              <Label for="property-font-size">Font size</Label>
              <Input
                id="property-font-size"
                type="number"
                min="1"
                :model-value="node.fontSize"
                class="h-7 text-xs tabular-nums"
                @change="updateNumber('fontSize', $event, 1)"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <Label for="property-line-height">Line height</Label>
              <Input
                id="property-line-height"
                type="number"
                min="0.5"
                max="10"
                step="0.1"
                :model-value="node.lineHeight"
                class="h-7 text-xs tabular-nums"
                @change="updateLineHeight"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <Label for="property-letter-spacing">Letter spacing (%)</Label>
              <Input
                id="property-letter-spacing"
                type="number"
                min="-50"
                max="200"
                step="1"
                :model-value="Math.round(node.letterSpacing * 100)"
                class="h-7 text-xs tabular-nums"
                @change="updateLetterSpacing"
              />
            </div>
            <div class="flex flex-wrap gap-2">
              <ToggleGroup
                type="single"
                size="sm"
                aria-label="Text alignment"
                :spacing="0.5"
                :class="SEGMENTED_TRACK_CLASSES"
                :model-value="node.textAlign"
                @update:model-value="updateTextAlign"
              >
                <!-- No Tooltip around an item: its trigger would overwrite the item's pressed state. -->
                <ToggleGroupItem
                  :class="SEGMENTED_ITEM_CLASSES"
                  v-for="option in TEXT_ALIGN_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                  :aria-label="option.label"
                  :title="option.label"
                >
                  <component :is="ALIGN_ICONS[option.value]" />
                </ToggleGroupItem>
              </ToggleGroup>
              <ToggleGroup
                type="single"
                size="sm"
                aria-label="Text width"
                :spacing="0.5"
                :class="SEGMENTED_TRACK_CLASSES"
                :model-value="textWidthModeOf(node)"
                @update:model-value="updateTextWidthMode"
              >
                <ToggleGroupItem
                  :class="SEGMENTED_ITEM_CLASSES"
                  v-for="option in TEXT_WIDTH_MODE_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                  :aria-label="option.label"
                  class="px-2 text-xs"
                >
                  {{ option.label }}
                </ToggleGroupItem>
              </ToggleGroup>
              <ToggleGroup
                type="single"
                size="sm"
                aria-label="List style"
                :spacing="0.5"
                :class="SEGMENTED_TRACK_CLASSES"
                :model-value="node.listStyle"
                @update:model-value="updateListStyle"
              >
                <ToggleGroupItem
                  :class="SEGMENTED_ITEM_CLASSES"
                  v-for="option in LIST_STYLE_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                  :aria-label="option.label"
                  :title="option.label"
                  class="px-2 text-xs"
                >
                  <component :is="LIST_ICONS[option.value]" />
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
        </SidebarSection>
      </template>

      <Separator />
      <SidebarSection is-inset title="Effects">
        <div class="flex flex-col gap-3 pb-1">
          <EffectsSection :node="node" @update="update" />
        </div>
      </SidebarSection>

      <template v-if="node.type === 'frame'">
        <Separator />
        <PageSetupSection :node="node" @update="update">
          <div class="grid grid-cols-2 gap-2">
            <div class="flex flex-col gap-1.5">
              <Label for="property-pdf-page">PDF page</Label>
              <Input
                id="property-pdf-page"
                type="number"
                min="1"
                placeholder="None"
                :model-value="node.pdfPage ?? ''"
                class="h-7 text-xs tabular-nums"
                @change="updatePdfPage"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <Label for="property-master">Master page</Label>
              <Select
                :model-value="node.masterId ?? NO_MASTER"
                @update:model-value="updateMasterId"
              >
                <SelectTrigger id="property-master" class="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="choice in masterChoices"
                    :key="choice.value"
                    :value="choice.value"
                  >
                    {{ choice.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <Toggle
                size="sm"
                variant="outline"
                aria-label="Use as a master page"
                :model-value="node.isMaster === true"
                @update:model-value="update({ isMaster: Boolean($event) })"
              >
                Use as a master
              </Toggle>
            </div>
          </div>
        </PageSetupSection>
      </template>
      <Separator />
      <SidebarSection is-inset is-closed-by-default title="Layer">
        <div class="flex flex-col gap-3 pb-1">
          <div class="flex flex-col gap-1.5">
            <Label for="property-name">Name</Label>
            <Input
              id="property-name"
              :model-value="node.name"
              class="h-7 text-xs"
              @change="update({ name: inputValue($event) })"
            />
          </div>
          <div v-if="showsLink" class="flex flex-col gap-1.5">
            <Label for="property-link">Link</Label>
            <Input
              id="property-link"
              type="url"
              placeholder="Web, email or phone address"
              :model-value="node.link ?? ''"
              :aria-invalid="linkRefused"
              :aria-describedby="linkRefused ? 'property-link-error' : undefined"
              class="h-7 text-xs"
              @change="updateLink"
            />
            <p v-if="linkRefused" id="property-link-error" class="text-destructive text-xs">
              Use an https:, mailto: or tel: address.
            </p>
          </div>
        </div>
      </SidebarSection>
    </template>

    <div v-else-if="editor.selection.length > 1" class="flex flex-col gap-2">
      <SharedStyleControls />
      <AlignmentControls />
      <Button variant="outline" size="sm" @click="editor.deleteSelection"><Trash2 /> Delete</Button>
    </div>
    <p v-else class="text-muted-foreground">Select a layer to edit its properties.</p>

    <Separator />
    <ExportSection />
  </section>
</template>
