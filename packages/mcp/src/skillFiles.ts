import type { SkillContent, SkillFiles, SkillSummary } from './types.ts'

// Pure, so the MCP server reads skills from disk and the editor's chat from its bundle the same way.

export const SKILL_FILE = 'SKILL.md'

const readDescription = (skillText: string): string => {
  const frontmatter = skillText.split('---')[1] ?? ''
  const folded = frontmatter.match(/^description:\s*>-?\n((?:[\t ]+.*\n?)+)/m)?.[1]
  const inline = frontmatter.match(/^description:[\t ]*([^\n>].*)$/m)?.[1]
  return (folded ?? inline ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
}

const splitSkillPath = (filePath: string): { name: string; file: string } => {
  const [name = '', ...rest] = filePath.split('/')
  return { name, file: rest.join('/') }
}

/**
 * Lists the skills among skill files, with what each is for and the files it carries.
 * @param files - Each file's text by its path, `<skill name>/<path in the skill>`.
 * @returns One summary per folder that holds a SKILL.md, by name.
 */
export const summarizeSkills = (files: SkillFiles): SkillSummary[] => {
  const paths = Object.keys(files).map(splitSkillPath)
  const names = [...new Set(paths.map((entry) => entry.name))].filter(
    (name) => files[`${name}/${SKILL_FILE}`] !== undefined
  )
  return names
    .map((name) => ({
      name,
      description: readDescription(files[`${name}/${SKILL_FILE}`] ?? ''),
      files: paths
        .filter((entry) => entry.name === name)
        .map((entry) => entry.file)
        .toSorted()
    }))
    .toSorted((first, second) => first.name.localeCompare(second.name))
}

/**
 * Reads one file of a skill. The file must be one the skill lists, so no path can reach outside it.
 * @param files - Each file's text by its path, `<skill name>/<path in the skill>`.
 * @param input - The skill name, and a file of it (SKILL.md when left out).
 * @returns The file's text and the files the skill carries.
 */
export const readSkillFile = (
  files: SkillFiles,
  input: { name: string; file?: string }
): SkillContent => {
  const skills = summarizeSkills(files)
  const skill = skills.find((candidate) => candidate.name === input.name)
  if (!skill) {
    const names = skills.map((candidate) => candidate.name).join(', ')
    throw new Error(`No skill named ${input.name}. Skills: ${names}`)
  }
  const file = input.file ?? SKILL_FILE
  if (!skill.files.includes(file)) {
    throw new Error(`Skill ${skill.name} has no file ${file}. Files: ${skill.files.join(', ')}`)
  }
  return {
    name: skill.name,
    file,
    content: files[`${skill.name}/${file}`] ?? '',
    files: skill.files
  }
}
