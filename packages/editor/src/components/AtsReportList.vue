<script setup lang="ts">
import type { AtsReport } from '@designo/ats'
import type { DesignDocument } from '@designo/core'
import { Badge } from '@/components/ui/badge'
import { describeFindingPlace, sortFindingsBySeverity } from '../editing/atsReport.ts'

defineProps<{ report: AtsReport; document?: DesignDocument }>()

const STATUS_VARIANT = { fail: 'destructive', warn: 'secondary', pass: 'outline' } as const
</script>

<template>
  <section class="flex flex-col gap-1.5" aria-label="ATS report">
    <p class="text-muted-foreground">
      {{ report.summary.fail }} failed, {{ report.summary.warn }} warnings,
      {{ report.summary.pass }} passed. Read with pdf.js and Designo's own rules, not a real ATS.
    </p>
    <ul class="flex flex-col gap-1.5">
      <li
        v-for="(finding, index) in sortFindingsBySeverity(report.findings)"
        :key="index"
        class="flex items-start gap-2"
      >
        <Badge :variant="STATUS_VARIANT[finding.status]">{{ finding.status }}</Badge>
        <span>
          <span class="font-medium">{{ finding.rule }}</span><template
            v-if="describeFindingPlace(document, finding)"
          >
            ({{ describeFindingPlace(document, finding) }})</template
          >: {{ finding.message }}
        </span>
      </li>
      <li v-for="entry in report.notChecked" :key="entry.rule" class="flex items-start gap-2">
        <Badge variant="outline">not checked</Badge>
        <span>
          <span class="font-medium">{{ entry.rule }}</span>: {{ entry.reason }}
        </span>
      </li>
    </ul>
  </section>
</template>
