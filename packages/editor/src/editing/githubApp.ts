const FALLBACK_REPOSITORY_NAME = 'designo-app'
const MAX_REPOSITORY_NAME_LENGTH = 100

/**
 * A file name as a repository name: lowercase words joined by hyphens.
 * @param fileName - The name the file list shows.
 * @returns A name GitHub accepts.
 */
export const suggestRepositoryName = (fileName: string): string =>
  fileName
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll(/[^\da-z]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, MAX_REPOSITORY_NAME_LENGTH) || FALLBACK_REPOSITORY_NAME

/**
 * Whether GitHub takes a name for a repository: letters, digits, hyphens, underscores and dots.
 * @param name - What the person typed.
 * @returns True when the name can be created.
 */
export const isValidRepositoryName = (name: string): boolean =>
  /^[\w.-]+$/.test(name) &&
  name.length <= MAX_REPOSITORY_NAME_LENGTH &&
  name !== '.' &&
  name !== '..'
