import { useLocalStorage } from '@vueuse/core'
import type { GridSetting } from '../editing/types.ts'

/** The distances between grid lines the view menu offers, in px on the page. */
export const GRID_SIZES = [8, 16, 24, 48] as const

const DEFAULT_GRID: GridSetting = { visible: false, size: 48 }

/**
 * The canvas grid, remembered between visits. It is a view aid: it is not in the file and never in
 * an export.
 * @returns Whether it shows and how far apart its lines are.
 */
export const useGrid = () => useLocalStorage<GridSetting>('designo.grid', DEFAULT_GRID)
