import type { FileVersion } from '@designo/storage'
import { fileVersionsSchema } from '@designo/storage/schemas'
import { ref } from 'vue'

/**
 * The saved points of one file, asked of the server.
 * @returns The versions, newest first, whether they are loading, and `load`.
 */
export const useFileVersions = () => {
  const versions = ref<FileVersion[]>([])
  const isLoading = ref(false)
  const load = async (fileId: string): Promise<void> => {
    isLoading.value = true
    versions.value = []
    const response = await fetch(`/api/files/${encodeURIComponent(fileId)}/versions`).catch(
      () => undefined
    )
    const parsed = fileVersionsSchema.safeParse(response?.ok ? await response.json() : [])
    versions.value = parsed.success ? parsed.data : []
    isLoading.value = false
  }
  return { versions, isLoading, load }
}
