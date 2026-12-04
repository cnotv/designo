import type { MigrationStep } from './types.ts'

/**
 * Version 11 to 12: a file may record components copied from other files, and whether it shares
 * its own. No older file does either, so nothing changes; the version keeps older code, which
 * would drop both on saving, from opening a newer file.
 * @param raw - A raw version 11 document.
 * @returns The document unchanged; the pipeline sets formatVersion.
 */
export const migrateLibraries: MigrationStep = (raw) => raw
