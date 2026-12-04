<script setup lang="ts">
import { CircleAlert, Plus } from 'lucide-vue-next'
import { watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import type { LibrarySource } from '@designo/core'
import { useLibrariesStore } from '../stores/libraries.ts'

const open = defineModel<boolean>('open', { required: true })
const libraries = useLibrariesStore()

// Listed each time the dialog opens, so a component made since is on it.
watch(open, (isOpen) => {
  if (isOpen) void libraries.load()
})

const insert = async (source: LibrarySource): Promise<void> => {
  await libraries.insert(source)
  if (!libraries.error) open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Libraries</DialogTitle>
        <DialogDescription>
          Components of your other files, and of files other accounts share. Inserting one keeps a
          read only copy in this file, which changes only when you accept an update.
        </DialogDescription>
      </DialogHeader>

      <Alert v-if="libraries.error" variant="destructive" role="alert">
        <CircleAlert />
        <AlertDescription>{{ libraries.error }}</AlertDescription>
      </Alert>

      <div class="max-h-[60vh] overflow-y-auto">
        <Table aria-label="Library components">
          <TableHeader>
            <TableRow>
              <TableHead>Component</TableHead>
              <TableHead>File</TableHead>
              <TableHead class="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableEmpty v-if="libraries.files.length === 0" :colspan="3">
              <span class="text-muted-foreground">No other file has a component.</span>
            </TableEmpty>
            <template v-for="file in libraries.files" :key="`${file.accountId}/${file.fileId}`">
              <TableRow v-for="component in file.components" :key="component.componentId">
                <TableCell class="font-medium">{{ component.name }}</TableCell>
                <TableCell class="text-muted-foreground">
                  {{ file.fileName }}{{ file.ownerName ? `, shared by ${file.ownerName}` : '' }}
                </TableCell>
                <TableCell>
                  <div class="flex justify-end">
                    <Button
                      size="sm"
                      :aria-label="`Insert ${component.name} from ${file.fileName}`"
                      @click="
                        insert({
                          accountId: file.accountId,
                          fileId: file.fileId,
                          componentId: component.componentId
                        })
                      "
                    >
                      <Plus />
                      Insert
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            </template>
          </TableBody>
        </Table>
      </div>
    </DialogContent>
  </Dialog>
</template>
