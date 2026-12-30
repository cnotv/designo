<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  Download,
  FileArchive,
  FileInput,
  FileSearch,
  Github,
  Info,
  ScanSearch
} from 'lucide-vue-next'
import type { AcceptableValue } from 'reka-ui'
import { exportNodeToSvg } from '@designo/exporter'
import { resolveMasters } from '@designo/core'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useEditorStore } from '../stores/editor.ts'
import { useExportStore } from '../stores/export.ts'
import { useFilesStore } from '../stores/files.ts'
import {
  clampExportScale,
  EXPORT_SCALES,
  getExportScales,
  getExportTargetIds,
  isCodeFormat
} from '../editing/export.ts'
import { describeExportSize, toSvgDataAddress } from '../editing/exportPreview.ts'
import { createMetadataOperations } from '../editing/pdfMetadata.ts'
import AtsReportList from './AtsReportList.vue'
import CreateAppDialog from './CreateAppDialog.vue'
import SidebarSection from './SidebarSection.vue'
import type { ExportFormat, ExportSettings } from '../editing/types.ts'
import type { DocumentMetadata } from '@designo/core'

const editor = useEditorStore()
const files = useFilesStore()
const isCreateAppOpen = ref(false)
const exporter = useExportStore()
const {
  settings,
  isExporting,
  error,
  frameTargets,
  atsReport,
  isCheckingAts,
  isImportingPdf,
  importReport
} = storeToRefs(exporter)

const pdfFileInput = ref<HTMLInputElement>()
const pdfImportInput = ref<HTMLInputElement>()

const importChosenFile = (event: Event): void => {
  const input = event.target instanceof HTMLInputElement ? event.target : undefined
  const file = input?.files?.[0]
  if (file) void exporter.importPdfFile(file)
  if (input) input.value = ''
}

const checkChosenFile = (event: Event): void => {
  const input = event.target instanceof HTMLInputElement ? event.target : undefined
  const file = input?.files?.[0]
  if (file) void exporter.checkPdfFile(file)
  // The same file chosen again must still count as a change.
  if (input) input.value = ''
}

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'svg', label: 'SVG' },
  { value: 'png', label: 'PNG' },
  { value: 'pdf', label: 'PDF' },
  { value: 'html', label: 'HTML and CSS' },
  { value: 'vue', label: 'Vue' },
  { value: 'react', label: 'React' },
  { value: 'js', label: 'JavaScript' }
]

const COLOR_SPACES: { value: ExportSettings['colorSpace']; label: string }[] = [
  { value: 'rgb', label: 'RGB, for screens' },
  { value: 'cmyk', label: 'CMYK, for print' }
]

const targetCount = computed(() =>
  editor.document ? getExportTargetIds(editor.document, editor.selection).length : 0
)
// Images only: a ZIP of code files would need a folder for each frame to keep their names apart.
const canExportFrames = computed(
  () =>
    editor.selection.length === 0 &&
    frameTargets.value.length > 0 &&
    (settings.value.format === 'svg' || settings.value.format === 'png')
)
const targetLabel = computed(() => {
  if (settings.value.format === 'pdf') return 'Exports every page as one PDF.'
  if (isCodeFormat(settings.value.format))
    return editor.selection.length === 0
      ? 'Exports the whole page as code, with its stylesheet.'
      : 'Exports each selected layer as code, with its stylesheet.'
  if (editor.selection.length === 0) return 'Exports the whole page.'
  return targetCount.value === 1
    ? 'Exports the selected layer.'
    : `Exports ${targetCount.value} layers, one file each.`
})

// Pictures are left out of the small preview: they load asynchronously, and the file keeps them.
const previewSvg = computed(() => {
  const stored = editor.document
  const isPicture = settings.value.format === 'svg' || settings.value.format === 'png'
  if (!stored || !isPicture) return undefined
  const resolved = resolveMasters(stored)
  const [firstId] = getExportTargetIds(resolved, editor.selection)
  return firstId ? exportNodeToSvg(resolved, firstId) : undefined
})
const previewSize = computed(() =>
  previewSvg.value ? describeExportSize(previewSvg.value, settings.value) : ''
)

const METADATA_FIELDS: { field: keyof DocumentMetadata; label: string }[] = [
  { field: 'title', label: 'Title' },
  { field: 'author', label: 'Author' },
  { field: 'subject', label: 'Subject' },
  { field: 'language', label: 'Language' }
]

// Read in the template, so the title's hint follows the open file.
const getPlaceholder = (field: keyof DocumentMetadata): string =>
  ({ title: editor.document?.name ?? '', author: '', subject: '', language: 'en or de-DE' })[field]

const setMetadata = (field: keyof DocumentMetadata, event: Event): void => {
  if (editor.document)
    editor.commit(
      createMetadataOperations(editor.document, field, (event.target as HTMLInputElement).value)
    )
}

const setFormat = (value: AcceptableValue): void => {
  const format = FORMATS.find((option) => option.value === value)?.value
  if (format) settings.value = { ...settings.value, format }
}
const setColorSpace = (value: AcceptableValue): void => {
  if (value === 'rgb' || value === 'cmyk') settings.value = { ...settings.value, colorSpace: value }
}
const setScale = (value: AcceptableValue): void => {
  settings.value = { ...settings.value, scale: clampExportScale(Number(value)) }
}
const setExtraScale = (scale: number, isOn: boolean): void => {
  const others = settings.value.extraScales.filter((extra) => extra !== scale)
  settings.value = { ...settings.value, extraScales: isOn ? [...others, scale] : others }
}
const fileCount = computed(
  () =>
    getExportScales(settings.value).length *
    (editor.document ? getExportTargetIds(editor.document, editor.selection).length : 1)
)
</script>

<template>
  <SidebarSection is-inset title="Export">
    <div class="flex flex-col gap-2">
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1.5">
          <Label for="export-format">Format</Label>
          <Select :model-value="settings.format" @update:model-value="setFormat">
            <SelectTrigger id="export-format" size="sm" class="w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="format in FORMATS" :key="format.value" :value="format.value">
                {{ format.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="flex flex-col gap-1.5">
          <Label for="export-scale">Scale</Label>
          <Select
            :model-value="String(settings.scale)"
            :disabled="settings.format !== 'png'"
            @update:model-value="setScale"
          >
            <SelectTrigger id="export-scale" size="sm" class="w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="scale in EXPORT_SCALES" :key="scale" :value="String(scale)">
                {{ scale }}x
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div v-if="settings.format === 'png'" class="flex items-center gap-3">
        <span class="text-muted-foreground">Also at</span>
        <div
          v-for="scale in EXPORT_SCALES.filter((option) => option !== settings.scale)"
          :key="scale"
          class="flex min-h-8 items-center gap-1.5"
        >
          <Checkbox
            :id="`export-extra-${scale}`"
            :model-value="settings.extraScales.includes(scale)"
            @update:model-value="setExtraScale(scale, $event === true)"
          />
          <Label :for="`export-extra-${scale}`">{{ scale }}x</Label>
        </div>
      </div>
      <div v-if="settings.format === 'pdf' && editor.document" class="flex flex-col gap-2">
        <div v-for="item in METADATA_FIELDS" :key="item.field" class="flex flex-col gap-1.5">
          <Label :for="`pdf-${item.field}`">{{ item.label }}</Label>
          <Input
            :id="`pdf-${item.field}`"
            :model-value="editor.document.metadata?.[item.field] ?? ''"
            :placeholder="getPlaceholder(item.field)"
            class="h-7 text-xs"
            @change="setMetadata(item.field, $event)"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <Label for="pdf-color-space">Colour</Label>
          <Select :model-value="settings.colorSpace" @update:model-value="setColorSpace">
            <SelectTrigger id="pdf-color-space" size="sm" class="w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="space in COLOR_SPACES" :key="space.value" :value="space.value">
                {{ space.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="flex items-center gap-2">
          <Checkbox
            id="pdf-trim-marks"
            :model-value="settings.trimMarks"
            @update:model-value="settings.trimMarks = $event === true"
          />
          <Label for="pdf-trim-marks">Trim marks</Label>
        </div>
        <p class="text-muted-foreground">
          A page with bleed gets a bleed box and a trim box. Trim marks add room beyond the bleed.
          CMYK converts shapes, gradients and text without a colour profile; images stay as they
          are.
        </p>
        <p class="text-muted-foreground">
          Text set as a heading, paragraph or list item is tagged for screen readers, in the order
          of its frame's layers.
        </p>
      </div>
      <div v-if="settings.format === 'pdf'" class="flex flex-col gap-2">
        <Button
          size="sm"
          variant="outline"
          :disabled="isCheckingAts || !editor.document"
          @click="exporter.checkAts"
        >
          <ScanSearch /> {{ isCheckingAts ? 'Checking...' : 'Check for ATS' }}
        </Button>
        <Button
          size="sm"
          variant="outline"
          :disabled="isCheckingAts"
          @click="pdfFileInput?.click()"
        >
          <FileSearch /> Check a PDF file
        </Button>
        <Button
          size="sm"
          variant="outline"
          :disabled="isImportingPdf || !editor.document"
          @click="pdfImportInput?.click()"
        >
          <FileInput /> {{ isImportingPdf ? 'Importing...' : 'Import a PDF file' }}
        </Button>
        <input
          ref="pdfImportInput"
          type="file"
          accept="application/pdf,.pdf"
          class="hidden"
          aria-label="PDF file to import"
          @change="importChosenFile"
        />
        <p v-if="importReport" class="text-muted-foreground" role="status">
          Imported pages {{ importReport.firstPage }} to {{ importReport.lastPage }} of
          {{ importReport.totalPages }}: {{ importReport.texts }} texts,
          {{ importReport.shapes }} shapes, {{ importReport.pictures }} pictures.
          <template v-if="importReport.notImported.length > 0">
            Left out: {{ importReport.notImported.join('; ') }}.
          </template>
          <template v-if="importReport.fontsNotFound.length > 0">
            Fonts not found, drawn in a fallback: {{ importReport.fontsNotFound.join(', ') }}.
          </template>
        </p>
        <Button
          v-if="importReport?.nextPage"
          size="sm"
          variant="outline"
          :disabled="isImportingPdf"
          @click="exporter.importNextPdfPages"
        >
          <FileInput /> Import the next pages
        </Button>
        <input
          ref="pdfFileInput"
          type="file"
          accept="application/pdf,.pdf"
          class="hidden"
          aria-label="PDF file to check"
          @change="checkChosenFile"
        />
        <AtsReportList v-if="atsReport" :report="atsReport" :document="editor.document" />
      </div>
      <Button size="sm" :disabled="isExporting || !editor.document" @click="exporter.run">
        <Download />
        {{
          settings.format === 'png' && fileCount > 1
            ? `Export ${fileCount} files`
            : `Export ${settings.format.toUpperCase()}`
        }}
      </Button>
      <div v-if="previewSvg" class="flex items-center gap-2 rounded-md border p-2">
        <img
          :src="toSvgDataAddress(previewSvg)"
          alt="Preview of the export"
          class="bg-muted size-14 shrink-0 rounded-sm object-contain"
        />
        <span class="text-muted-foreground">{{ previewSize }}</span>
      </div>
      <p class="text-muted-foreground">{{ targetLabel }}</p>
      <Button
        v-if="canExportFrames"
        size="sm"
        variant="outline"
        :disabled="isExporting"
        @click="exporter.runFrames"
      >
        <FileArchive /> All frames ({{ frameTargets.length }}) as ZIP
      </Button>
      <p v-if="error" role="alert" class="text-destructive">{{ error }}</p>
      <template v-if="!files.isDemo && files.selectedFileId && editor.document">
        <Separator />
        <div class="flex items-center gap-1">
          <Label>App</Label>
          <Tooltip>
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon-sm" aria-label="About creating an app">
                <Info />
              </Button>
            </TooltipTrigger>
            <TooltipContent class="max-w-60">
              Builds a Vue, React or plain JavaScript app from this file, with tests and the
              pipelines that check and deploy it, and pushes it to a new GitHub repository.
            </TooltipContent>
          </Tooltip>
        </div>
        <Button size="sm" variant="outline" @click="isCreateAppOpen = true">
          <Github /> Create app on GitHub
        </Button>
        <CreateAppDialog
          v-model:open="isCreateAppOpen"
          :file-id="files.selectedFileId"
          :file-name="editor.document.name"
        />
      </template>
    </div>
  </SidebarSection>
</template>
