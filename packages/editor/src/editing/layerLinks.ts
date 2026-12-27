const LAYER_PARAMETER = 'layer'

/**
 * Reads which layer a page address points at.
 * @param search - The page's query string.
 * @returns The layer's id, or undefined when the address names none.
 */
export const layerFromSearch = (search: string): string | undefined =>
  new URLSearchParams(search).get(LAYER_PARAMETER) || undefined

/**
 * Names a layer in the address, so a copied link opens on it.
 * @param href - The page's current address, which already names the file and its page.
 * @param layerId - The layer to point at.
 * @returns The full link.
 */
export const layerLink = (href: string, layerId: string): string => {
  const url = new URL(href)
  url.searchParams.set(LAYER_PARAMETER, layerId)
  return url.href
}

/**
 * Takes the layer out of an address, once the editor has gone to it.
 * @param href - The page's current address.
 * @returns The address without the layer.
 */
export const withoutLayer = (href: string): string => {
  const url = new URL(href)
  url.searchParams.delete(LAYER_PARAMETER)
  return url.href
}
