import type { Ref } from 'vue'
import { toast } from 'vue-sonner'
import { layerLink } from '../editing/layerLinks.ts'
import type { Editor } from './types.ts'

/**
 * Copying a link that opens the file on a layer.
 * @param selection - The selected layer ids.
 * @returns The action that copies the link.
 */
export const useLayerLink = (selection: Ref<string[]>): Pick<Editor, 'copyLayerLink'> => ({
  copyLayerLink: async () => {
    const [first] = selection.value
    if (first === undefined) return
    const link = layerLink(window.location.href, first)
    try {
      await navigator.clipboard.writeText(link)
      toast('Link to layer copied')
    } catch {
      // A page served over plain HTTP from another machine has no clipboard, so the link is shown.
      toast(`Copy this link: ${link}`)
    }
  }
})
