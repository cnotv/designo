import type { SkillFiles } from '@designo/mcp/types'

// The MCP server's own skill files, bundled so the chat has them on the static demo too.
const bundled = import.meta.glob<string>('../../../mcp/skills/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})

const SKILLS_FOLDER = '../../../mcp/skills/'

/** The skills the chat designs with, by `<skill name>/<path in the skill>`. */
export const designoSkillFiles: SkillFiles = Object.fromEntries(
  Object.entries(bundled).map(([filePath, text]) => [filePath.slice(SKILLS_FOLDER.length), text])
)
