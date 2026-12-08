import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Joins class names and lets later Tailwind classes override earlier ones, as shadcn-vue expects.
 * @param inputs - Class names, arrays or conditional objects.
 * @returns The merged class string.
 */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs))

/** The look of a toolbar button that is on, the same tint as a selected layer, so it reads at a glance. */
export const TOGGLED_ON =
  'aria-pressed:bg-primary/15 aria-pressed:text-primary data-[state=on]:bg-primary/15 data-[state=on]:text-primary'
