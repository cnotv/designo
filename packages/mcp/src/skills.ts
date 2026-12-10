import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readSkillFile, summarizeSkills } from './skillFiles.ts'
import type { SkillContent, SkillFiles, SkillSummary } from './types.ts'

/** The skills that ship with the server, one folder each with a SKILL.md. */
export const BUNDLED_SKILLS_FOLDER = fileURLToPath(new URL('../skills', import.meta.url))

// A folder that does not exist is a server with no skills, not a failure.
const readSkillFiles = async (folder: string): Promise<SkillFiles> => {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => (error.code === 'ENOENT' ? [] : Promise.reject(error))
  )
  const files = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const absolute = path.join(entry.parentPath, entry.name)
        const relative = path.relative(folder, absolute).split(path.sep).join('/')
        return [relative, await readFile(absolute, 'utf8')] as const
      })
  )
  return Object.fromEntries(files)
}

/**
 * Lists the skills a folder holds, with what each is for and the files it carries.
 * @param folder - The folder of skill folders; the bundled skills by default.
 * @returns One summary per skill, by name.
 */
export const listSkillsTool = async (
  folder: string = BUNDLED_SKILLS_FOLDER
): Promise<SkillSummary[]> => summarizeSkills(await readSkillFiles(folder))

/**
 * Reads one file of a skill. The file must be one the skill lists, so no path can reach outside it.
 * @param folder - The folder of skill folders.
 * @param input - The skill name, and a file of it (SKILL.md when left out).
 * @returns The file's text and the files the skill carries.
 */
export const getSkillTool = async (
  folder: string,
  input: { name: string; file?: string }
): Promise<SkillContent> => readSkillFile(await readSkillFiles(folder), input)
